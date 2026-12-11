import { NextRequest, NextResponse } from "next/server";
import { checkTursoHealth } from "@/lib/turso-unified";
import { getRequestSession } from "@/lib/request-auth";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { session } = await getRequestSession(request);
  if (session?.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Akses Admin diperlukan." }, { status: 401 });
  }
  const health = await checkTursoHealth();
  return NextResponse.json(
    {
      ...health,
      provider: "turso-unified-1pintu",
    },
    { status: health.ok ? 200 : 500 }
  );
}
