import { NextRequest, NextResponse } from "next/server";
import { writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const newCode = String(body?.serverCode || `MFR-V2-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`).trim();
    const { state, updatedAt, serverCode } = await writeUnifiedState(
      { employees: body?.employees, settings: body?.settings },
      { actorRole: "admin", forceNewServerCode: newCode }
    );
    return NextResponse.json(
      { ok: true, purgedOldServer: true, serverCode, state, updatedAt },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "Reset server gagal" }, { status: 500 });
  }
}
