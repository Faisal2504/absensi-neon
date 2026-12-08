import { NextRequest, NextResponse } from "next/server";
import { readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "no-store, no-cache, must-revalidate" };

export async function GET(req: NextRequest) {
  try {
    const lightMode = req.nextUrl.searchParams.get("mode") === "light";
    const { state, updatedAt } = await readUnifiedState({ lightMode });
    return NextResponse.json(
      { ok: true, records: state.records, data: state.records, updatedAt },
      { headers: NO_CACHE }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso absen GET gagal" },
      { status: 500, headers: NO_CACHE }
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

    const actorRole =
      String(body?.role || "karyawan").toLowerCase() === "admin" ? "admin" : "karyawan";

    const { state, updatedAt } = await writeUnifiedState(
      {
        records: incomingRecords,
        deletedRecordIds:
          actorRole === "admin" && Array.isArray(body?.deletedRecordIds)
            ? body.deletedRecordIds
            : [],
        deletedPhotoKeys:
          actorRole === "admin" && Array.isArray(body?.deletedPhotoKeys)
            ? body.deletedPhotoKeys
            : [],
      },
      { actorRole }
    );

    return NextResponse.json(
      {
        ok: true,
        record: incomingRecords[0] || null,
        records: state.records,
        updatedAt,
      },
      { headers: NO_CACHE }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso absen POST gagal" },
      { status: 500, headers: NO_CACHE }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const queryId = req.nextUrl.searchParams.get("id");
    const body = await req.json().catch(() => ({}));
    const targetId = String(queryId || body?.id || "").trim();
    if (!targetId) {
      return NextResponse.json(
        { ok: false, error: "ID absensi wajib diisi" },
        { status: 400, headers: NO_CACHE }
      );
    }
    const { state, updatedAt } = await writeUnifiedState(
      { deletedRecordIds: [targetId] },
      { actorRole: "admin" }
    );
    return NextResponse.json({ ok: true, records: state.records, updatedAt }, { headers: NO_CACHE });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso absen DELETE gagal" },
      { status: 500, headers: NO_CACHE }
    );
  }
}
