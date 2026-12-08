import { NextRequest, NextResponse } from "next/server";
import { getUnifiedUpdatedAt, readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const since = Number(req.nextUrl.searchParams.get("since") || "0");
    if (since > 0) {
      const dbUpdatedAt = await getUnifiedUpdatedAt();
      if (dbUpdatedAt > 0 && dbUpdatedAt <= since) {
        return NextResponse.json({ ok: true, unchanged: true, updatedAt: dbUpdatedAt });
      }
    }
    const { state, updatedAt } = await readUnifiedState();
    return NextResponse.json({ ok: true, state, updatedAt });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso sync GET gagal" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const incoming = body?.state ?? body;
    if (!incoming || typeof incoming !== "object") {
      return NextResponse.json({ ok: false, error: "Payload state tidak valid" }, { status: 400 });
    }
    const { state, updatedAt } = await writeUnifiedState(incoming, {
      forceReplace: Boolean(body?.forceReplace),
    });
    return NextResponse.json({ ok: true, state, updatedAt });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso sync POST gagal" },
      { status: 500 }
    );
  }
}
