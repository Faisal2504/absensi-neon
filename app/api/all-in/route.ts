import { NextRequest, NextResponse } from "next/server";
import { readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
  "Pragma": "no-cache",
  "Expires": "0",
};

export async function GET() {
  try {
    const result = await readUnifiedState();
    return NextResponse.json(result, { headers: NO_CACHE_HEADERS });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Gagal memuat state terpadu" },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await writeUnifiedState({
      state: body?.state || body,
      role: body?.role === "admin" ? "admin" : "karyawan",
      replaceAll: Boolean(body?.replaceAll),
      serverCode: body?.serverCode,
      canonicalUrl: body?.canonicalUrl,
    });
    return NextResponse.json(result, { headers: NO_CACHE_HEADERS });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Gagal menyimpan state terpadu" },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
