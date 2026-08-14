import { NextResponse } from "next/server";
import { clearOwnerAuthCookies, isSameOriginRequest } from "@/lib/owner-auth";
import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const response = NextResponse.json({ ok: true });
  clearOwnerAuthCookies(response);
  return response;
}
