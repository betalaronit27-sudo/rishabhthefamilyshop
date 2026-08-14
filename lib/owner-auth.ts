import type { NextRequest, NextResponse } from "next/server";

export const OWNER_SESSION_COOKIE = "rishabh_owner_session";
export const OWNER_PENDING_COOKIE = "rishabh_owner_pending";
export const OWNER_ENTRY_COOKIE = "rishabh_owner_entry";
export const OWNER_ENTRY_TOKEN = "shortcut";

export type OwnerRole = "owner" | "admin";

export interface OwnerSessionClaims {
  sub: string;
  role: OwnerRole;
  twoFactorVerified: boolean;
  exp: number;
  iat: number;
}

const SESSION_SECONDS = 30 * 60;
const PENDING_SECONDS = 5 * 60;

function authSecret() {
  return process.env.OWNER_SESSION_TOKEN || process.env.AUTH_SECRET || "";
}

export function ownerPassword(role: OwnerRole = "owner") {
  if (role === "admin") {
    return process.env.ADMIN_PASSWORD || process.env.OWNER_PASSWORD || "";
  }

  return process.env.OWNER_PASSWORD || "";
}

export function ownerContact(role: OwnerRole) {
  if (role === "admin") {
    return process.env.ADMIN_EMAIL || process.env.OWNER_EMAIL || "rishabhthefamilyshop2010@gmail.com";
  }

  return process.env.OWNER_EMAIL || process.env.ADMIN_EMAIL || "rishabhthefamilyshop2010@gmail.com";
}

export function normalizeRole(value: unknown): OwnerRole {
  return value === "admin" ? "admin" : "owner";
}

export function hasOwnerEntry(request: NextRequest) {
  return request.cookies.get(OWNER_ENTRY_COOKIE)?.value === OWNER_ENTRY_TOKEN;
}

function base64UrlEncode(value: string | Uint8Array) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return new TextDecoder().decode(bytes);
}

async function signPayload(payload: string) {
  const secret = authSecret();

  if (!secret) {
    throw new Error("Owner auth secret is not configured.");
  }

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));

  return base64UrlEncode(new Uint8Array(signature));
}

async function timingSafeStringEqual(left: string, right: string) {
  if (left.length !== right.length) {
    return false;
  }

  let diff = 0;
  for (let index = 0; index < left.length; index += 1) {
    diff |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }

  return diff === 0;
}

export async function createSignedToken(claims: OwnerSessionClaims) {
  const payload = base64UrlEncode(JSON.stringify(claims));
  const signature = await signPayload(payload);
  return `${payload}.${signature}`;
}

export async function verifySignedToken(token: string | undefined) {
  if (!token || !token.includes(".")) {
    return null;
  }

  const [payload, signature] = token.split(".");
  if (!payload || !signature) {
    return null;
  }

  const expectedSignature = await signPayload(payload);
  if (!await timingSafeStringEqual(signature, expectedSignature)) {
    return null;
  }

  try {
    const claims = JSON.parse(base64UrlDecode(payload)) as OwnerSessionClaims;
    const role = normalizeRole(claims.role);

    if (!claims.sub || claims.role !== role || typeof claims.exp !== "number" || claims.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }

    return {
      ...claims,
      role,
      twoFactorVerified: claims.twoFactorVerified === true,
    };
  } catch {
    return null;
  }
}

export async function createPendingToken(role: OwnerRole, challengeId: string) {
  const now = Math.floor(Date.now() / 1000);
  return createSignedToken({
    sub: challengeId,
    role,
    twoFactorVerified: false,
    iat: now,
    exp: now + PENDING_SECONDS,
  });
}

export async function createAuthorizedToken(role: OwnerRole) {
  const now = Math.floor(Date.now() / 1000);
  return createSignedToken({
    sub: `${role}:${now}`,
    role,
    twoFactorVerified: true,
    iat: now,
    exp: now + SESSION_SECONDS,
  });
}

export async function getOwnerSession(request: NextRequest) {
  return verifySignedToken(request.cookies.get(OWNER_SESSION_COOKIE)?.value);
}

export async function getPendingOwnerSession(request: NextRequest) {
  return verifySignedToken(request.cookies.get(OWNER_PENDING_COOKIE)?.value);
}

export async function isOwnerRequest(request: NextRequest, allowedRoles: OwnerRole[] = ["owner", "admin"]) {
  const session = await getOwnerSession(request);
  return Boolean(session?.twoFactorVerified && allowedRoles.includes(session.role));
}

export function setAuthCookie(
  response: NextResponse,
  name: string,
  value: string,
  maxAge: number
) {
  response.cookies.set(name, value, {
    httpOnly: true,
    secure: process.env.AUTH_COOKIE_SECURE === "true" || process.env.VERCEL === "1",
    sameSite: "strict",
    maxAge,
    path: "/",
  });
}

export function clearOwnerAuthCookies(response: NextResponse) {
  response.cookies.delete(OWNER_SESSION_COOKIE);
  response.cookies.delete(OWNER_PENDING_COOKIE);
  response.cookies.delete(OWNER_ENTRY_COOKIE);
}

export function ownerSessionMaxAge() {
  return SESSION_SECONDS;
}

export function ownerPendingMaxAge() {
  return PENDING_SECONDS;
}

export function isSameOriginRequest(request: Request) {
  const method = request.method.toUpperCase();

  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const origin = request.headers.get("origin");

  if (!origin) {
    return true;
  }

  const requestOrigin = new URL(request.url).origin;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const protocol = request.headers.get("x-forwarded-proto") || "https";

  return origin === requestOrigin || Boolean(host && origin === `${protocol}://${host}`);
}
