import { NextResponse } from "next/server";
import { getUnifiedMeta } from "@/lib/turso-unified";
import { BUILD_VERSION, DEFAULT_SERVER_CODE } from "@/lib/build-info";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const meta = await getUnifiedMeta();
    return NextResponse.json(meta, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { ok: true, rev: 0, buildId: BUILD_VERSION, buildVersion: BUILD_VERSION, serverCode: DEFAULT_SERVER_CODE },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
}
