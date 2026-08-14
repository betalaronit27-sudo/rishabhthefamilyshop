import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import {
  OWNER_ENTRY_COOKIE,
  OWNER_PENDING_COOKIE,
  createPendingToken,
  hasOwnerEntry,
  isSameOriginRequest,
  normalizeRole,
  ownerContact,
  ownerPassword,
  ownerPendingMaxAge,
  setAuthCookie,
} from "@/lib/owner-auth";
import { createOtpChallenge } from "@/lib/owner-otp";
import { clearRateLimit, clientIp, rateLimit, sanitizedJson } from "@/lib/request-security";
import type { NextRequest } from "next/server";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

function passwordsMatch(input: string, configuredPassword: string) {
  const inputBuffer = Buffer.from(input);
  const passwordBuffer = Buffer.from(configuredPassword);

  return inputBuffer.length === passwordBuffer.length && timingSafeEqual(inputBuffer, passwordBuffer);
}

function isFormPost(request: NextRequest) {
  return request.headers.get("content-type")?.includes("application/x-www-form-urlencoded") ||
    request.headers.get("content-type")?.includes("multipart/form-data");
}

function loginPageRedirect(request: NextRequest, reason?: string) {
  const url = new URL("/login", request.url);
  if (reason) {
    url.searchParams.set("error", reason);
  }

  return NextResponse.redirect(url, 303);
}

function cameFromLoginPage(request: NextRequest) {
  const referer = request.headers.get("referer");
  if (!referer) {
    return false;
  }

  try {
    const refererUrl = new URL(referer);
    return refererUrl.origin === new URL(request.url).origin &&
      (refererUrl.pathname === "/login" || refererUrl.pathname === "/owners/login");
  } catch {
    return false;
  }
}

async function readLoginBody(request: NextRequest) {
  if (isFormPost(request)) {
    const form = await request.formData();
    return {
      password: form.get("password"),
      role: form.get("role"),
    };
  }

  return sanitizedJson(request);
}

export async function POST(request: NextRequest) {
  const formPost = isFormPost(request);

  if (!isSameOriginRequest(request)) {
    if (formPost) return loginPageRedirect(request, "origin");
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  if (!hasOwnerEntry(request) && !cameFromLoginPage(request)) {
    console.warn("[SECURITY][OWNER_LOGIN_ENTRY_BLOCKED]", {
      ip: clientIp(request),
      path: request.nextUrl.pathname,
    });
    if (formPost) return loginPageRedirect(request, "entry");
    return NextResponse.json({ error: "Owner login is not available from this URL." }, { status: 404 });
  }

  const body = await readLoginBody(request);
  const password = typeof body.password === "string" ? body.password : "";
  const role = normalizeRole(body.role);
  const configuredPassword = ownerPassword(role);
  const key = `owner-login:${role}:${clientIp(request)}`;
  const limit = rateLimit(key, MAX_ATTEMPTS, WINDOW_MS);

  if (!configuredPassword) {
    if (formPost) return loginPageRedirect(request, "config");
    return NextResponse.json({ error: "Owner access is not configured." }, { status: 503 });
  }

  if (limit.limited) {
    console.warn("[SECURITY][OWNER_LOGIN_RATE_LIMITED]", { ip: clientIp(request), role });
    if (formPost) return loginPageRedirect(request, "rate");
    return NextResponse.json({ error: "Too many login attempts. Please try again later." }, { status: 429 });
  }

  if (!password || !passwordsMatch(password, configuredPassword)) {
    console.warn("[SECURITY][OWNER_LOGIN_FAILED]", { ip: clientIp(request), role });
    if (formPost) return loginPageRedirect(request, "password");
    return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  }

  clearRateLimit(key);

  let challenge: Awaited<ReturnType<typeof createOtpChallenge>>;
  try {
    challenge = await createOtpChallenge(role, ownerContact(role));
  } catch (error) {
    console.error("[SECURITY][OWNER_OTP_SETUP_FAILED]", error);
    if (formPost) return loginPageRedirect(request, "config");
    return NextResponse.json({ error: "Owner verification is not configured." }, { status: 503 });
  }

  const pendingToken = await createPendingToken(role, challenge.challengeId);
  const response = formPost
    ? NextResponse.redirect(new URL("/verify-security", request.url), 303)
    : NextResponse.json({
        ok: true,
        needsTwoFactor: true,
        redirectTo: "/verify-security",
        expiresAt: challenge.expiresAt,
      });

  setAuthCookie(response, OWNER_PENDING_COOKIE, pendingToken, ownerPendingMaxAge());
  response.cookies.delete(OWNER_ENTRY_COOKIE);

  return response;
}
