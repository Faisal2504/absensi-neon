import { NextRequest, NextResponse } from "next/server";
import { readUnifiedState, tursoPipeline, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "no-store, no-cache, must-revalidate" };

export async function GET() {
  try {
    const { state, updatedAt } = await readUnifiedState();
    const photoRes = await tursoPipeline([
      { sql: "SELECT COUNT(*) FROM photo_registry" },
    ]).catch(() => []);
    const photoCount = Number(photoRes?.[0]?.response?.result?.rows?.[0]?.[0]?.value || 0);

    return NextResponse.json(
      {
        ok: true,
        vault: "eternal_vault",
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
    const body = await req.json().catch(() => ({}));
    const incoming = body?.state ?? body;
    const { state, updatedAt } = await writeUnifiedState({ state: incoming || {}, role: "admin", replaceAll: body?.forceReplace === true });
    return NextResponse.json(
      {
        ok: true,
        backedUp: true,
        recordCount: Array.isArray(state.records) ? state.records.length : 0,
        employeeCount: Array.isArray(state.employees) ? state.employees.length : 0,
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
