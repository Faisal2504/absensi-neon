import { NextResponse } from "next/server";
import { getUnifiedMeta } from "@/lib/turso-unified";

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
    const meta = await getUnifiedMeta();
    return NextResponse.json(meta, { headers: NO_CACHE_HEADERS });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Gagal membaca versi server" },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
