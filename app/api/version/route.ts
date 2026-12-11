import { NextResponse } from "next/server";
export const runtime = "edge";
export const dynamic = "force-dynamic";
export async function GET() {
  return NextResponse.json({
    ok: true,
    buildId: process.env.NEXT_PUBLIC_BUILD_VERSION || "V.1.0.7.1-SYNC-FIX",
  });
}
