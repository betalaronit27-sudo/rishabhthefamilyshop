import crypto from 'crypto';
import 'server-only';
import nodemailer from 'nodemailer';

const CHALLENGE_SECONDS = 5 * 60;
const VERIFIED_SECONDS = 30 * 60;

interface CheckoutChallengeClaims {
  kind: 'checkout_challenge';
  email: string;
  phone: string;
  otpMac: string;
  exp: number;
  iat: number;
}

interface CheckoutVerifiedClaims {
  kind: 'checkout_verified';
  email: string;
  phone: string;
  exp: number;
  iat: number;
}

function verificationSecret() {
  return process.env.OWNER_SESSION_TOKEN || process.env.AUTH_SECRET || process.env.RAZORPAY_KEY_SECRET || '';
}

function base64UrlEncode(value: string) {
  return Buffer.from(value, 'utf8').toString('base64url');
}

function base64UrlDecode(value: string) {
  return Buffer.from(value, 'base64url').toString('utf8');
}

function hmac(value: string) {
  const secret = verificationSecret();
  if (!secret) {
    throw new Error('Checkout verification secret is not configured.');
  }

  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

function sign(payload: string) {
  return hmac(payload);
}

function timingSafeEqualHex(left: string, right: string) {
  const leftBuffer = Buffer.from(left, 'hex');
  const rightBuffer = Buffer.from(right, 'hex');
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function createToken(claims: CheckoutChallengeClaims | CheckoutVerifiedClaims) {
  const payload = base64UrlEncode(JSON.stringify(claims));
  return `${payload}.${sign(payload)}`;
}

function verifyToken<T extends CheckoutChallengeClaims | CheckoutVerifiedClaims>(token: string, kind: T['kind']) {
  const [payload, signature] = token.split('.');

  if (!payload || !signature || !timingSafeEqualHex(signature, sign(payload))) {
    return null;
  }

  try {
    const claims = JSON.parse(base64UrlDecode(payload)) as T;
    if (claims.kind !== kind || claims.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }

    return claims;
  } catch {
    return null;
  }
}

function otpMac(email: string, phone: string, otp: string) {
  return hmac(`checkout-otp:${email}:${phone}:${otp}`);
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function normalizePhone(phone: string) {
  return phone.replace(/\D/g, '').trim();
}

async function sendCheckoutOtpEmail(email: string, otp: string) {
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = parseInt(process.env.SMTP_PORT || '587', 10);
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASSWORD;

  if (!smtpHost || !smtpUser || !smtpPass) {
    console.warn(`[CHECKOUT][OTP_DEV_FALLBACK] checkout OTP for ${email}: ${otp}`);
    return;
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
    to: email,
    subject: 'Rishabh Shop checkout verification code',
    text: `Your Rishabh Shop checkout verification code is ${otp}. It expires in 5 minutes.`,
  });
}

export async function createCheckoutChallenge(email: string, phone: string) {
  const normalizedEmail = normalizeEmail(email);
  const normalizedPhone = normalizePhone(phone);
  const otp = crypto.randomInt(100000, 1000000).toString();
  const now = Math.floor(Date.now() / 1000);
  const challengeToken = createToken({
    kind: 'checkout_challenge',
    email: normalizedEmail,
    phone: normalizedPhone,
    otpMac: otpMac(normalizedEmail, normalizedPhone, otp),
    iat: now,
    exp: now + CHALLENGE_SECONDS,
  });

  try {
    await sendCheckoutOtpEmail(normalizedEmail, otp);
  } catch (error) {
    console.error('[CHECKOUT][OTP_EMAIL_FAILED]', error);
    console.warn(`[CHECKOUT][OTP_DEV_FALLBACK] checkout OTP for ${normalizedEmail}: ${otp}`);
  }

  return {
    challengeToken,
    expiresAt: new Date((now + CHALLENGE_SECONDS) * 1000).toISOString(),
  };
}

export function verifyCheckoutChallenge(challengeToken: string, otp: string) {
  const claims = verifyToken<CheckoutChallengeClaims>(challengeToken, 'checkout_challenge');
  const cleanOtp = otp.replace(/\D/g, '').slice(0, 6);

  if (!claims || !/^\d{6}$/.test(cleanOtp)) {
    return { ok: false as const, message: 'Verification code expired. Please send a new code.' };
  }

  if (!timingSafeEqualHex(claims.otpMac, otpMac(claims.email, claims.phone, cleanOtp))) {
    return { ok: false as const, message: 'Invalid verification code.' };
  }

  const now = Math.floor(Date.now() / 1000);
  return {
    ok: true as const,
    verificationToken: createToken({
      kind: 'checkout_verified',
      email: claims.email,
      phone: claims.phone,
      iat: now,
      exp: now + VERIFIED_SECONDS,
    }),
  };
}

export function verifyCheckoutToken(token: unknown, email: string, phone: string) {
  if (typeof token !== 'string') {
    return false;
  }

  const claims = verifyToken<CheckoutVerifiedClaims>(token, 'checkout_verified');
  return Boolean(
    claims &&
    claims.email === normalizeEmail(email) &&
    claims.phone === normalizePhone(phone)
  );
}
