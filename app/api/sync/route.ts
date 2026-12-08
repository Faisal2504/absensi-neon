import { NextRequest, NextResponse } from "next/server";
import { getUnifiedUpdatedAt, readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "no-store, no-cache, must-revalidate" };

export async function GET(req: NextRequest) {
  try {
    const since = Number(req.nextUrl.searchParams.get("since") || 0);
    const lightMode = req.nextUrl.searchParams.get("mode") === "light";
    const latest = await getUnifiedUpdatedAt();
    if (since > 0 && latest > 0 && latest <= since) {
      return NextResponse.json({ ok: true, unchanged: true, updatedAt: latest }, { headers: NO_CACHE });
    }
    const { state, updatedAt, serverCode } = await readUnifiedState({ lightMode });
    return NextResponse.json({ ok: true, serverCode, state, updatedAt }, { headers: NO_CACHE });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "GET sync gagal" }, { status: 500, headers: NO_CACHE });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const payload = body?.state && typeof body.state === "object" ? body.state : body;
    const actorRole = String(body?.role || "karyawan").toLowerCase() === "admin" ? "admin" : "karyawan";
    const { state, updatedAt, serverCode } = await writeUnifiedState(payload, { actorRole });
    return NextResponse.json({ ok: true, serverCode, state, updatedAt }, { headers: NO_CACHE });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "POST sync gagal" }, { status: 500, headers: NO_CACHE });
  }
}
