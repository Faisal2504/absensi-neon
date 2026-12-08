import { NextRequest, NextResponse } from "next/server";
import { readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { state, updatedAt } = await readUnifiedState();
    return NextResponse.json({
      ok: true,
      state,
      employees: state?.employees || [],
      records: state?.records || [],
      lateAlerts: state?.lateAlerts || [],
      departureBoards: state?.departureBoards || [],
      settings: state?.settings || { adminPin: "252325", cooldownHours: 0 },
      updatedAt,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso all-in GET gagal" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const incoming = body?.state ?? body;
    const { state, updatedAt } = await writeUnifiedState(incoming, {
      forceReplace: Boolean(body?.forceReplace),
    });
    return NextResponse.json({
      ok: true,
      state,
      employees: state.employees,
      records: state.records,
      updatedAt,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso all-in POST gagal" },
      { status: 500 }
    );
  }
}
