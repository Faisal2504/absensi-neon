import { NextRequest, NextResponse } from "next/server";
import { readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { state, updatedAt } = await readUnifiedState();
    const records = state?.records || [];
    return NextResponse.json({ ok: true, records, data: records, updatedAt });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso absen GET gagal" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const incomingRecords = Array.isArray(body?.records)
      ? body.records
      : body?.record
      ? [body.record]
      : body?.id
      ? [body]
      : [];

    const { state, updatedAt } = await writeUnifiedState({
      records: incomingRecords,
      deletedRecordIds: Array.isArray(body?.deletedRecordIds) ? body.deletedRecordIds : [],
      deletedPhotoKeys: Array.isArray(body?.deletedPhotoKeys) ? body.deletedPhotoKeys : [],
    });

    return NextResponse.json({
      ok: true,
      record: incomingRecords[0] || null,
      records: state.records,
      updatedAt,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso absen POST gagal" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const queryId = req.nextUrl.searchParams.get("id");
    const body = await req.json().catch(() => ({}));
    const targetId = String(queryId || body?.id || "").trim();
    if (!targetId) {
      return NextResponse.json({ ok: false, error: "ID absensi wajib diisi" }, { status: 400 });
    }
    const { state, updatedAt } = await writeUnifiedState({
      deletedRecordIds: [targetId],
    });
    return NextResponse.json({ ok: true, records: state.records, updatedAt });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso absen DELETE gagal" },
      { status: 500 }
    );
  }
}
