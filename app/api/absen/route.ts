import { NextRequest, NextResponse } from "next/server";
import { getRequestSession, isSameOriginRequest } from "@/lib/request-auth";
import {
  ensureRecordIdentity,
  readUnifiedState,
  writeUnifiedState,
} from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "no-store, no-cache, must-revalidate" };

export async function GET(req: NextRequest) {
  try {
    const { session } = await getRequestSession(req);
    if (!session) {
      return NextResponse.json(
        { ok: false, error: "Sesi login diperlukan." },
        { status: 401, headers: NO_CACHE }
      );
    }

    const { state, rev, updatedAt, serverCode } = await readUnifiedState();
    const records = Array.isArray(state.records) ? state.records : [];
    const visibleRecords =
      session.role === "admin"
        ? records
        : records.filter(
            (record: any) =>
              String(record?.empId ?? record?.id_karyawan ?? "") === session.empId
          );

    return NextResponse.json(
      { ok: true, rev, serverCode, records: visibleRecords, data: visibleRecords, updatedAt },
      { headers: NO_CACHE }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "GET absen gagal" },
      { status: 500, headers: NO_CACHE }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { session } = await getRequestSession(req);
    if (!session) {
      return NextResponse.json(
        { ok: false, error: "Sesi login diperlukan." },
        { status: 401, headers: NO_CACHE }
      );
    }
    if (!isSameOriginRequest(req)) {
      return NextResponse.json(
        { ok: false, error: "Permintaan lintas situs ditolak." },
        { status: 403, headers: NO_CACHE }
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawList = Array.isArray(body?.records)
      ? body.records
      : body?.record
        ? [body.record]
        : body?.data && typeof body.data === "object"
          ? [body.data]
          : [body];

    const normalizedList = rawList.map(ensureRecordIdentity).filter(Boolean);
    if (
      session.role === "employee" &&
      normalizedList.some(
        (record: any) =>
          String(record?.empId ?? record?.id_karyawan ?? "") !== session.empId
      )
    ) {
      return NextResponse.json(
        { ok: false, error: "Karyawan hanya dapat mengirim catatannya sendiri." },
        { status: 403, headers: NO_CACHE }
      );
    }

    const actorRole = session.role === "admin" ? "admin" : "karyawan";
    const { state, rev, updatedAt, serverCode } = await writeUnifiedState({
      state: { records: normalizedList },
      role: actorRole,
      empId: session.empId,
    });

    const visibleRecords =
      session.role === "admin"
        ? state.records
        : (state.records || []).filter(
            (r: any) => String(r?.empId ?? r?.id_karyawan ?? "") === session.empId
          );

    return NextResponse.json(
      {
        ok: true,
        rev,
        serverCode,
        record: normalizedList[0] || null,
        records: visibleRecords,
        updatedAt,
      },
      { headers: NO_CACHE }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "POST absen gagal" },
      { status: 500, headers: NO_CACHE }
    );
  }
}
