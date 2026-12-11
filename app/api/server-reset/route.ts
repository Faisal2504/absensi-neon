import { NextRequest, NextResponse } from "next/server";
import { getRequestSession, isSameOriginRequest } from "@/lib/request-auth";
import { readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { session } = await getRequestSession(req);
    if (session?.role !== "admin") {
      return NextResponse.json({ ok: false, error: "Akses Admin diperlukan." }, { status: 401 });
    }
    if (!isSameOriginRequest(req)) {
      return NextResponse.json({ ok: false, error: "Permintaan lintas situs ditolak." }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const newCode = String(
      body?.serverCode ||
      `MFR-BUILD-\( {Date.now()}- \){Math.random().toString(36).slice(2, 6).toUpperCase()}`
    ).trim();

    // SELALU pertahankan data & foto lama. Hanya update kode server jika diminta admin.
    const current = await readUnifiedState();
    const result = await writeUnifiedState({
      state: current.state,
      role: "admin",
      replaceAll: false,
      serverCode: newCode,
    });

    return NextResponse.json(
      {
        ok: true,
        purgedOldServer: false,
        preserved: true,
        serverCode: result.serverCode,
        buildVersion: result.buildVersion,
        state: result.state,
        updatedAt: result.updatedAtIso,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Reset server gagal (data tetap aman)" },
      { status: 500 }
    );
  }
}
