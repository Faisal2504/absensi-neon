import { NextRequest, NextResponse } from "next/server";
import { getUnifiedUpdatedAt, readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

export async function GET(req: NextRequest) {
  try {
    const since = Number(req.nextUrl.searchParams.get("since") || "0");
    const mode = req.nextUrl.searchParams.get("mode") || "";
    const role = req.nextUrl.searchParams.get("role") || "";
    const lightMode = mode === "light" || role === "karyawan";

    if (since > 0) {
      const dbUpdatedAt = await getUnifiedUpdatedAt();
      if (dbUpdatedAt > 0 && dbUpdatedAt <= since) {
        return NextResponse.json(
          { ok: true, unchanged: true, updatedAt: dbUpdatedAt },
          { headers: NO_CACHE_HEADERS }
        );
      }
    }
    const { state, updatedAt } = await readUnifiedState({ lightMode });
    return NextResponse.json({ ok: true, state, updatedAt }, { headers: NO_CACHE_HEADERS });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso sync GET gagal" },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const incoming = body?.state ?? body;
    if (!incoming || typeof incoming !== "object") {
      return NextResponse.json(
        { ok: false, error: "Payload state tidak valid" },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }
    const actorRole =
      String(body?.role || req.nextUrl.searchParams.get("role") || "admin").toLowerCase() ===
      "karyawan"
        ? "karyawan"
        : "admin";

    const { state, updatedAt } = await writeUnifiedState(incoming, {
      forceReplace: Boolean(body?.forceReplace) && actorRole === "admin",
      actorRole,
    });
    return NextResponse.json({ ok: true, state, updatedAt }, { headers: NO_CACHE_HEADERS });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso sync POST gagal" },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
