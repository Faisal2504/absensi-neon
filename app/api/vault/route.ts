import { NextRequest, NextResponse } from "next/server";
import { getRequestSession, isSameOriginRequest } from "@/lib/request-auth";
import {
  executeTursoSql,
  readUnifiedState,
  sanitizeForAdmin,
  writeUnifiedState,
} from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "no-store, no-cache, must-revalidate" };

export async function GET(req: NextRequest) {
  try {
    const { session } = await getRequestSession(req);
    if (session?.role !== "admin") {
      return NextResponse.json(
        { ok: false, error: "Akses Admin diperlukan." },
        { status: 401, headers: NO_CACHE }
      );
    }

    const { state, rev, updatedAt } = await readUnifiedState();
    const photoRes = await executeTursoSql(
      "SELECT COUNT(*) AS total FROM photo_registry"
    ).catch(() => null);
    const photoCount = Number(photoRes?.rows?.[0]?.total || 0);

    return NextResponse.json(
      {
        ok: true,
        vault: "eternal_vault",
        rev,
        recordCount: Array.isArray(state.records) ? state.records.length : 0,
        employeeCount: Array.isArray(state.employees) ? state.employees.length : 0,
        registeredPhotos: photoCount,
        updatedAt,
      },
      { headers: NO_CACHE }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Vault status gagal" },
      { status: 500, headers: NO_CACHE }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { session } = await getRequestSession(req);
    if (session?.role !== "admin") {
      return NextResponse.json(
        { ok: false, error: "Akses Admin diperlukan." },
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
    const incoming = body?.state ?? body;
    const { state, rev, updatedAt } = await writeUnifiedState({
      state: incoming || {},
      role: "admin",
    });

    return NextResponse.json(
      {
        ok: true,
        backedUp: true,
        rev,
        recordCount: Array.isArray(state.records) ? state.records.length : 0,
        employeeCount: Array.isArray(state.employees) ? state.employees.length : 0,
        state: sanitizeForAdmin(state),
        updatedAt,
      },
      { headers: NO_CACHE }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Vault backup gagal" },
      { status: 500, headers: NO_CACHE }
    );
  }
}
