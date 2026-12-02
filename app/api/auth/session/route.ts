import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-auth";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    const response = NextResponse.json({
      ok: true,
      authenticated: Boolean(session),
      role: session?.role ?? null,
      expiresAt: session?.expiresAt ?? null,
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return NextResponse.json(
      { ok: false, authenticated: false, error: "Sesi belum dapat diverifikasi." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
