import { NextResponse } from "next/server";
import {
  OWNER_PENDING_COOKIE,
  OWNER_SESSION_COOKIE,
  clearOwnerAuthCookies,
  createAuthorizedToken,
  getPendingOwnerSession,
  isSameOriginRequest,
  ownerSessionMaxAge,
  setAuthCookie,
} from "@/lib/owner-auth";
import { verifyOtpChallenge } from "@/lib/owner-otp";
import { clientIp, rateLimit, sanitizedJson } from "@/lib/request-security";
import type { NextRequest } from "next/server";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 5 * 60 * 1000;

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const pending = await getPendingOwnerSession(request);
  if (!pending || pending.twoFactorVerified) {
    console.warn("[SECURITY][OTP_WITHOUT_PENDING_SESSION]", { ip: clientIp(request) });
    const response = NextResponse.json({ error: "Verification session expired. Please log in again." }, { status: 403 });
    clearOwnerAuthCookies(response);
    return response;
  }

  const key = `owner-otp:${pending.role}:${clientIp(request)}:${pending.sub}`;
  const limit = rateLimit(key, MAX_ATTEMPTS, WINDOW_MS);
  if (limit.limited) {
    console.warn("[SECURITY][OTP_RATE_LIMITED]", { ip: clientIp(request), role: pending.role });
    const response = NextResponse.json({ error: "Too many verification attempts. Please log in again." }, { status: 429 });
    clearOwnerAuthCookies(response);
    return response;
  }

  const body = await sanitizedJson(request);
  const otp = typeof body.otp === "string" ? body.otp.replace(/\D/g, "").slice(0, 6) : "";
  const result = verifyOtpChallenge(pending.sub, pending.role, otp);

  if (!result.ok) {
    console.warn("[SECURITY][OTP_FAILED]", { ip: clientIp(request), role: pending.role });
    return NextResponse.json({ error: result.reason }, { status: 401 });
  }

  const token = await createAuthorizedToken(pending.role);
  const response = NextResponse.json({
    ok: true,
    role: pending.role,
    redirectTo: pending.role === "admin" ? "/admin/dashboard" : "/owners/workspace",
  });

  setAuthCookie(response, OWNER_SESSION_COOKIE, token, ownerSessionMaxAge());
  response.cookies.delete(OWNER_PENDING_COOKIE);

  return response;
}
