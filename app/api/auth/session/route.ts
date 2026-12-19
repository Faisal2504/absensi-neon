import { NextRequest, NextResponse } from "next/server";
import { getRuntimeAuthEnv } from "@/lib/request-auth";
import { getSessionFromRequest } from "@/lib/auth-session";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const env = getRuntimeAuthEnv();
  const secret = env.AUTH_SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
  const session = await getSessionFromRequest(request, secret);
  if (!session) {
    return NextResponse.json(
      { ok: false, authenticated: false },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  const { iat, exp, ...user } = session;
  return NextResponse.json(
    { ok: true, authenticated: true, user },
    { headers: { "Cache-Control": "no-store" } }
  );
}
