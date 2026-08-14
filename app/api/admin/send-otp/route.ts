import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  // OTP service is currently disabled as per user request.
  // Original Twilio implementation has been removed.
  return NextResponse.json(
    { success: false, error: 'OTP service is disabled.' },
    { status: 503 } // Service Unavailable
  );
}
