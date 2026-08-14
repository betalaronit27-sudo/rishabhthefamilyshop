import { NextResponse } from "next/server";
import { OWNER_ENTRY_COOKIE, OWNER_ENTRY_TOKEN, isSameOriginRequest, setAuthCookie } from "@/lib/owner-auth";
import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const response = NextResponse.json({ ok: true });
  setAuthCookie(response, OWNER_ENTRY_COOKIE, OWNER_ENTRY_TOKEN, 60);

  return response;
}
