import type { NextRequest } from "next/server";

interface RateLimitRecord {
  count: number;
  firstAttempt: number;
}

const SCRIPT_TAG_RE = /<\s*\/?\s*script\b[^>]*>/gi;
const HTML_TAG_RE = /<[^>]*>/g;
const DANGEROUS_KEY_RE = /^(__proto__|prototype|constructor)$/i;

const rateLimits = new Map<string, RateLimitRecord>();

export function clientIp(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

export function rateLimit(key: string, maxAttempts: number, windowMs: number) {
  const now = Date.now();
  const record = rateLimits.get(key);

  if (!record || now - record.firstAttempt > windowMs) {
    rateLimits.set(key, { count: 1, firstAttempt: now });
    return { limited: false, remaining: maxAttempts - 1 };
  }

  if (record.count >= maxAttempts) {
    return { limited: true, remaining: 0 };
  }

  record.count += 1;
  return { limited: false, remaining: Math.max(0, maxAttempts - record.count) };
}

export function clearRateLimit(key: string) {
  rateLimits.delete(key);
}

export function sanitizeValue(value: unknown): unknown {
  if (typeof value === "string") {
    return value
      .replace(SCRIPT_TAG_RE, "")
      .replace(HTML_TAG_RE, "")
      .replace(/javascript:/gi, "")
      .replace(/\son\w+\s*=/gi, "")
      .trim();
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => !DANGEROUS_KEY_RE.test(key))
        .map(([key, entryValue]) => [key, sanitizeValue(entryValue)])
    );
  }

  return value;
}

export async function sanitizedJson(request: Request) {
  const body = await request.json().catch(() => ({}));
  return sanitizeValue(body) as Record<string, unknown>;
}

export function sanitizedSearchParams(request: NextRequest) {
  return Object.fromEntries(
    Array.from(request.nextUrl.searchParams.entries()).map(([key, value]) => [
      key,
      sanitizeValue(value),
    ])
  );
}
