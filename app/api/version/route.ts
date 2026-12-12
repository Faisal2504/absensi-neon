import { NextResponse } from "next/server";
import { BUILD_VERSION } from "@/lib/build-info";
export const runtime = "edge";
export const dynamic = "force-dynamic";
export async function GET() {
  return NextResponse.json({
    ok: true,
    buildId: BUILD_VERSION,
  });
}
