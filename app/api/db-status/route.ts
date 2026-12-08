import { NextResponse } from "next/server";
import { checkTursoHealth } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET() {
  const health = await checkTursoHealth();
  return NextResponse.json(
    {
      ...health,
      provider: "turso-unified-1pintu",
    },
    { status: health.ok ? 200 : 500 }
  );
}
