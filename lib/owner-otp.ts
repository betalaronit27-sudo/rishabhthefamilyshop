import { createHmac, randomInt, timingSafeEqual } from "crypto";
import "server-only";
import nodemailer from "nodemailer";
import type { OwnerRole } from "./owner-auth";

interface OtpChallenge {
  role: OwnerRole;
  otpHash: string;
  expiresAt: number;
  attempts: number;
}

const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const EMAIL_SEND_TIMEOUT_MS = 8000;
const challenges = new Map<string, OtpChallenge>();

function otpSecret() {
  return process.env.OWNER_SESSION_TOKEN || process.env.AUTH_SECRET || process.env.RAZORPAY_KEY_SECRET || "";
}

function otpChallengeMac(role: OwnerRole, otp: string) {
  const secret = otpSecret();
  if (!secret) {
    throw new Error("Owner OTP secret is not configured.");
  }

  return createHmac("sha256", secret).update(`owner-otp:${role}:${otp}`).digest("hex");
}

function cleanExpiredChallenges() {
  const now = Date.now();
  for (const [challengeId, challenge] of challenges.entries()) {
    if (challenge.expiresAt <= now) {
      challenges.delete(challengeId);
    }
  }
}

function timingSafeHexEqual(left: string, right: string) {
  const expected = Buffer.from(left, "hex");
  const submitted = Buffer.from(right, "hex");

  return expected.length === submitted.length && timingSafeEqual(expected, submitted);
}

async function sendOtpEmail(to: string, role: OwnerRole, otp: string) {
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = parseInt(process.env.SMTP_PORT || "587", 10);
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASSWORD;

  if (!smtpHost || !smtpUser || !smtpPass) {
    if (process.env.NODE_ENV === "development") {
      console.warn(`[SECURITY][OTP_DEV_FALLBACK] ${role} OTP for ${to}: ${otp}`);
      return;
    }

    throw new Error("Owner OTP email is not configured.");
  }

  if (!to) {
    throw new Error("Owner OTP destination is not configured.");
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 8000,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  await transporter.sendMail({
    from: smtpUser,
    to,
    subject: "Rishabh Shop security verification code",
    text: `Your ${role} security verification code is ${otp}. It expires in 5 minutes.`,
  });
}

async function withEmailTimeout(operation: Promise<void>) {
  let timeoutId: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error('OTP email send timed out.')), EMAIL_SEND_TIMEOUT_MS);
  });

  try {
    await Promise.race([operation, timeout]);
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

export async function createOtpChallenge(role: OwnerRole, destination: string) {
  cleanExpiredChallenges();

  const otp = randomInt(100000, 1000000).toString();
  const challengeId = otpChallengeMac(role, otp);

  challenges.set(challengeId, {
    role,
    otpHash: challengeId,
    expiresAt: Date.now() + OTP_TTL_MS,
    attempts: 0,
  });

  try {
    await withEmailTimeout(sendOtpEmail(destination, role, otp));
  } catch (error) {
    console.error("[SECURITY][OTP_EMAIL_FAILED]", error);
    if (process.env.NODE_ENV === "development") {
      console.warn(`[SECURITY][OTP_DEV_FALLBACK] ${role} OTP for ${destination}: ${otp}`);
    } else {
      throw error;
    }
  }

  return {
    challengeId,
    expiresAt: new Date(Date.now() + OTP_TTL_MS).toISOString(),
  };
}

export function verifyOtpChallenge(challengeId: string, role: OwnerRole, otp: string) {
  cleanExpiredChallenges();
  const cleanOtp = otp.replace(/\D/g, "").slice(0, 6);

  const challenge = challenges.get(challengeId);
  if (!challenge || challenge.role !== role) {
    if (/^\d{6}$/.test(cleanOtp) && timingSafeHexEqual(challengeId, otpChallengeMac(role, cleanOtp))) {
      return { ok: true as const };
    }

    return { ok: false as const, reason: "Invalid security code." };
  }

  if (challenge.expiresAt <= Date.now()) {
    challenges.delete(challengeId);
    return { ok: false as const, reason: "Security code expired. Please log in again." };
  }

  if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
    challenges.delete(challengeId);
    return { ok: false as const, reason: "Too many incorrect security codes. Please log in again." };
  }

  if (!/^\d{6}$/.test(cleanOtp) || !timingSafeHexEqual(challenge.otpHash, otpChallengeMac(role, cleanOtp))) {
    challenge.attempts += 1;
    return { ok: false as const, reason: "Invalid security code." };
  }

  challenges.delete(challengeId);
  return { ok: true as const };
}
