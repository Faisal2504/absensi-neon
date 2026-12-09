import { NextRequest, NextResponse } from "next/server";
import { readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
  "Pragma": "no-cache",
  "Expires": "0",
};

export async function GET() {
  try {
    const res = await readUnifiedState();
    const state = res.state || {};
    return NextResponse.json(
      {
        ok: true,
        rev: res.rev,
        schedules: state.schedules || state.jadwal || {},
        shifts: state.shifts || [],
        qrConfig: state.qrConfig || {},
        updatedAt: res.updatedAt,
      },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Gagal memuat jadwal" },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const patch: Record<string, any> = {};
    if (body?.schedules !== undefined) patch.schedules = body.schedules;
    if (body?.jadwal !== undefined) patch.jadwal = body.jadwal;
    if (body?.shifts !== undefined) patch.shifts = body.shifts;
    if (body?.qrConfig !== undefined) patch.qrConfig = body.qrConfig;

    const res = await writeUnifiedState({
      state: patch,
      role: "admin",
    });

    return NextResponse.json(
      {
        ok: true,
        rev: res.rev,
        schedules: res.state?.schedules || res.state?.jadwal || {},
        shifts: res.state?.shifts || [],
        updatedAt: res.updatedAt,
      },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Gagal menyimpan jadwal" },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
