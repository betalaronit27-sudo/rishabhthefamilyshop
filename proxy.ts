import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  clearOwnerAuthCookies,
  getOwnerSession,
  getPendingOwnerSession,
  hasOwnerEntry,
  type OwnerRole,
} from "./lib/owner-auth";
import { clientIp, sanitizeValue } from "./lib/request-security";

const OWNER_ROUTES = ["/owners/workspace"];
const ADMIN_ROUTES = ["/admin/dashboard", "/dashboard"];
const LOGIN_ROUTES = ["/login", "/owners/login", "/admin"];
const RATE_LIMITED_ROUTES = [
  "/api/owners/login",
  "/api/owners/verify-security",
  "/api/checkout-verification/send",
  "/api/checkout-verification/verify",
  "/api/create-order",
  "/api/verify-payment",
  "/api/order",
  "/api/customer-orders/action",
  "/api/contact",
  "/api/messages",
];

const RATE_LIMIT_WINDOW_SECONDS = 60;
const RATE_LIMIT_MAX_REQUESTS = 30;
const PAYMENT_RATE_LIMIT_MAX_REQUESTS = 12;

function createNonce() {
  return btoa(crypto.randomUUID()).replace(/=+$/g, "");
}

function compactHeader(value: string) {
  return value.replace(/\s{2,}/g, " ").trim();
}

function cspHeader(nonce: string) {
  const isDev = process.env.NODE_ENV === "development";

  return compactHeader(`
    default-src 'self';
    script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://www.googletagmanager.com https://www.google-analytics.com https://checkout.razorpay.com https://va.vercel-scripts.com${isDev ? " 'unsafe-eval'" : ""};
    style-src 'self' 'nonce-${nonce}'${isDev ? " 'unsafe-inline'" : ""};
    img-src 'self' data: blob: https:;
    font-src 'self' data:;
    connect-src 'self' https://www.google-analytics.com https://analytics.google.com https://region1.google-analytics.com https://*.google-analytics.com https://checkout.razorpay.com https://api.razorpay.com https://lumberjack.razorpay.com https://vitals.vercel-insights.com https://*.vercel-insights.com;
    frame-src https://api.razorpay.com https://checkout.razorpay.com;
    object-src 'none';
    base-uri 'self';
    form-action 'self';
    frame-ancestors 'none';
    manifest-src 'self';
    media-src 'self' blob:;
    worker-src 'self' blob:;
    upgrade-insecure-requests;
  `);
}

function applySecurityHeaders(response: NextResponse, nonce: string) {
  response.headers.set("Content-Security-Policy", cspHeader(nonce));
  response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    [
      "accelerometer=()",
      "autoplay=()",
      "camera=()",
      "clipboard-read=()",
      "clipboard-write=(self)",
      "display-capture=()",
      "encrypted-media=()",
      "fullscreen=(self)",
      "geolocation=()",
      "gyroscope=()",
      "magnetometer=()",
      "microphone=()",
      "payment=(self)",
      "picture-in-picture=()",
      "publickey-credentials-get=()",
      "screen-wake-lock=()",
      "sync-xhr=()",
      "usb=()",
      "web-share=(self)",
      "xr-spatial-tracking=()",
    ].join(", ")
  );

  return response;
}

function matches(pathname: string, routes: string[]) {
  return routes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

function rateLimitSettings(pathname: string) {
  const maxRequests = pathname.includes("payment") || pathname.includes("order")
    ? PAYMENT_RATE_LIMIT_MAX_REQUESTS
    : RATE_LIMIT_MAX_REQUESTS;

  return { maxRequests, windowSeconds: RATE_LIMIT_WINDOW_SECONDS };
}

async function edgeRateLimit(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (!matches(pathname, RATE_LIMITED_ROUTES)) {
    return null;
  }

  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!redisUrl || !redisToken) {
    return null;
  }

  const ip = clientIp(request);
  const { maxRequests, windowSeconds } = rateLimitSettings(pathname);
  const key = `rl:${pathname}:${ip}:${Math.floor(Date.now() / (windowSeconds * 1000))}`;

  try {
    const response = await fetch(`${redisUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redisToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, windowSeconds],
      ]),
      cache: "no-store",
    });

    if (!response.ok) {
      console.error("[SECURITY][RATE_LIMIT_BACKEND_ERROR]", { path: pathname, status: response.status });
      return null;
    }

    const data = await response.json() as Array<{ result?: unknown }>;
    const count = Number(data[0]?.result || 0);

    if (count > maxRequests) {
      const retryAfter = String(windowSeconds);
      const limited = NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
      limited.headers.set("Retry-After", retryAfter);
      limited.headers.set("X-RateLimit-Limit", String(maxRequests));
      limited.headers.set("X-RateLimit-Remaining", "0");
      limited.headers.set("X-RateLimit-Reset", String(Math.ceil(Date.now() / 1000) + windowSeconds));
      return limited;
    }
  } catch (error) {
    console.error("[SECURITY][RATE_LIMIT_FAILED]", { path: pathname, error });
  }

  return null;
}

function nextWithHeaders(request: NextRequest, nonce: string) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", cspHeader(nonce));

  return applySecurityHeaders(NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  }), nonce);
}

function alertAndRedirect(request: NextRequest, reason: string, nonce: string) {
  console.warn("[SECURITY][FORBIDDEN_ROUTE_ACCESS]", {
    severity: "high",
    ip: clientIp(request),
    path: request.nextUrl.pathname,
    reason,
  });

  const response = NextResponse.redirect(new URL("/login", request.url), 307);
  response.headers.set("X-Security-Decision", "forbidden");
  clearOwnerAuthCookies(response);
  return applySecurityHeaders(response, nonce);
}

function sanitizedUrl(request: NextRequest) {
  const nextUrl = request.nextUrl.clone();
  let changed = false;

  for (const [key, value] of nextUrl.searchParams.entries()) {
    const clean = sanitizeValue(value);
    if (typeof clean === "string" && clean !== value) {
      nextUrl.searchParams.set(key, clean);
      changed = true;
    }
  }

  return changed ? nextUrl : null;
}

async function requireRole(request: NextRequest, allowedRoles: OwnerRole[], nonce: string) {
  const session = await getOwnerSession(request);

  if (!session) {
    return alertAndRedirect(request, "missing-or-invalid-session", nonce);
  }

  if (!session.twoFactorVerified) {
    return alertAndRedirect(request, "2fa-not-verified", nonce);
  }

  if (!allowedRoles.includes(session.role)) {
    return alertAndRedirect(request, `role-${session.role}-not-allowed`, nonce);
  }

  return null;
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const nonce = createNonce();
  const sanitized = sanitizedUrl(request);

  if (sanitized) {
    return applySecurityHeaders(NextResponse.redirect(sanitized, 307), nonce);
  }

  const limited = await edgeRateLimit(request);
  if (limited) {
    return applySecurityHeaders(limited, nonce);
  }

  if (pathname === "/verify-security") {
    const pending = await getPendingOwnerSession(request);
    if (!pending || pending.twoFactorVerified) {
      return alertAndRedirect(request, "missing-pending-2fa-session", nonce);
    }

    return nextWithHeaders(request, nonce);
  }

  if (matches(pathname, OWNER_ROUTES)) {
    const blocked = await requireRole(request, ["owner", "admin"], nonce);
    if (blocked) return blocked;
    return nextWithHeaders(request, nonce);
  }

  if (matches(pathname, ADMIN_ROUTES)) {
    const blocked = await requireRole(request, ["admin"], nonce);
    if (blocked) return blocked;
    return nextWithHeaders(request, nonce);
  }

  if (pathname === "/owners/login" && !hasOwnerEntry(request)) {
    return alertAndRedirect(request, "owner-login-without-entry-cookie", nonce);
  }

  if (LOGIN_ROUTES.includes(pathname)) {
    const session = await getOwnerSession(request);
    if (session?.twoFactorVerified) {
      const target = session.role === "admin" ? "/admin/dashboard" : "/owners/workspace";
      return applySecurityHeaders(NextResponse.redirect(new URL(target, request.url), 307), nonce);
    }
  }

  if (pathname === "/admin") {
    return applySecurityHeaders(NextResponse.redirect(new URL("/login", request.url), 307), nonce);
  }

  return nextWithHeaders(request, nonce);
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|xml)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
