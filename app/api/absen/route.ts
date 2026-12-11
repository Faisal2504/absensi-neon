import { NextRequest, NextResponse } from "next/server";
import { ensureRecordIdentity, readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "no-store, no-cache, must-revalidate" };

export async function GET(req: NextRequest) {
  try {
    const lightMode = req.nextUrl.searchParams.get("mode") === "light";
    const { state, updatedAt, serverCode } = await readUnifiedState({ lightMode });
    return NextResponse.json({ ok: true, serverCode, records: Array.isArray(state.records) ? state.records : (state.absensi || []), data: Array.isArray(state.records) ? state.records : (state.absensi || []), updatedAt }, { headers: NO_CACHE });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "GET absen gagal" }, { status: 500, headers: NO_CACHE });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawList = Array.isArray(body?.records)
      ? body.records
      : body?.record
      ? [body.record]
      : body?.data && typeof body.data === "object"
      ? [body.data]
      : [body];

    const normalizedList = rawList.map(ensureRecordIdentity).filter(Boolean);
    const actorRole = String(body?.role || "karyawan").toLowerCase() === "admin" ? "admin" : "karyawan";
    const { state, updatedAt, serverCode } = await writeUnifiedState({ state: { records: normalizedList }, role: actorRole });

    return NextResponse.json(
      { ok: true, serverCode, record: normalizedList[0] || null, records: state.records, updatedAt },
      { headers: NO_CACHE }
    );
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "POST absen gagal" }, { status: 500, headers: NO_CACHE });
  }
}
