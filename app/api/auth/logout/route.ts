import { NextRequest, NextResponse } from "next/server";
import {
  clearSessionCookie,
  requireSameOrigin,
  revokeSession,
} from "@/lib/server-auth";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  try {
    await revokeSession(request);
    const response = NextResponse.json({ ok: true, authenticated: false });
    response.headers.set("Cache-Control", "no-store");
    clearSessionCookie(response);
    return response;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Logout gagal diproses." },
      { status: 500 }
    );
  }
}
