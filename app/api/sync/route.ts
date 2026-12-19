import { NextRequest, NextResponse } from "next/server";
import { getRequestSession, isSameOriginRequest } from "@/lib/request-auth";
import {
  ensureRecordIdentity,
  mergeById,
  readUnifiedStateIfChanged,
  sanitizeForAdmin,
  sanitizeForEmployee,
  writeUnifiedState,
  writeUnifiedStateAtomic,
} from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const NO_CACHE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

export async function GET(req: NextRequest) {
  const { session } = await getRequestSession(req);
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sesi login diperlukan." }, { status: 401, headers: NO_CACHE });
  }

  try {
    const clientRev = Number(req.nextUrl.searchParams.get("rev") || 0);
    const result = await readUnifiedStateIfChanged(Number.isFinite(clientRev) ? clientRev : 0);

    if (result.unchanged || !result.state) {
      return NextResponse.json(
        {
          ok: true,
          unchanged: true,
          rev: result.rev,
          buildId: result.buildId,
          updatedAt: result.updatedAt,
          serverTime: result.serverTime,
        },
        { headers: NO_CACHE }
      );
    }

    const visibleState =
      session.role === "admin"
        ? sanitizeForAdmin(result.state)
        : sanitizeForEmployee(result.state, session.empId || "");

    return NextResponse.json(
      { ...result, state: visibleState },
      { headers: NO_CACHE }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Gagal membaca sinkronisasi." },
      { status: 500, headers: NO_CACHE }
    );
  }
}

export async function POST(req: NextRequest) {
  const { session } = await getRequestSession(req);
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sesi login diperlukan." }, { status: 401, headers: NO_CACHE });
  }
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ ok: false, error: "Permintaan lintas situs ditolak." }, { status: 403, headers: NO_CACHE });
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ ok: false, error: "Body JSON tidak valid." }, { status: 400, headers: NO_CACHE });
    }

    // Jalur ringan khusus 1 record absen (kecil & cepat)
    if (body.action === "upsert_record" && body.record && typeof body.record === "object") {
      const rec = ensureRecordIdentity(body.record);
      if (session.role === "employee" && rec.empId !== session.empId) {
        return NextResponse.json({ ok: false, error: "Akses ditolak." }, { status: 403, headers: NO_CACHE });
      }
      const res = await writeUnifiedStateAtomic((cur) => ({
        ...cur,
        records: mergeById(cur.records, [rec], cur.deletedRecordIds),
      }));
      return NextResponse.json(
        {
          ok: true,
          rev: res.rev,
          buildId: res.buildId,
          updatedAt: res.updatedAt,
          record: rec,
          state:
            session.role === "admin"
              ? sanitizeForAdmin(res.state)
              : sanitizeForEmployee(res.state, session.empId || ""),
        },
        { headers: NO_CACHE }
      );
    }

    const incoming = body.state;
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
      return NextResponse.json({ ok: false, error: "body.state tidak valid." }, { status: 400, headers: NO_CACHE });
    }

    const res = await writeUnifiedState({
      state: incoming,
      role: session.role === "admin" ? "admin" : "karyawan",
      empId: session.empId,
      replaceAll: session.role === "admin" && body.forceReplace === true,
    });

    return NextResponse.json(
      {
        ...res,
        state:
          session.role === "admin"
            ? sanitizeForAdmin(res.state)
            : sanitizeForEmployee(res.state, session.empId || ""),
      },
      { headers: NO_CACHE }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Gagal menyimpan sinkronisasi." },
      { status: 500, headers: NO_CACHE }
    );
  }
}
