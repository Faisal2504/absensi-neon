import { NextResponse } from "next/server";
import { getUnifiedUpdatedAt } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export const BUILD_STAMP = "BUILD_1796732408";

export async function GET() {
  let dbUpdatedAt = 0;
  try {
    dbUpdatedAt = await getUnifiedUpdatedAt();
  } catch (_) {}
  return NextResponse.json(
    { ok: true, buildId: BUILD_STAMP, updatedAt: dbUpdatedAt, serverTime: Date.now() },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}
