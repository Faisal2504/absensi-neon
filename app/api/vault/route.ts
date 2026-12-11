import { NextRequest, NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { AuthEnv, getSessionFromRequest } from "@/lib/auth-session";
import { readUnifiedState, tursoPipeline, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "no-store, no-cache, must-revalidate" };

async function isAdmin(req: NextRequest) {
  const env = getRequestContext().env as unknown as AuthEnv;
  const secret = env.AUTH_SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) return false;
  const session = await getSessionFromRequest(req, secret);
  return session?.role === "admin";
}

export async function GET(req: NextRequest) {
  try {
    if (!await isAdmin(req)) {
      return NextResponse.json({ ok: false, error: "Akses Admin diperlukan." }, { status: 401, headers: NO_CACHE });
    }
    const { state, updatedAt } = await readUnifiedState();
    const photoRes = await tursoPipeline([
      { sql: "SELECT COUNT(*) FROM photo_registry" },
    ]).catch(() => []);
    const photoCount = Number(photoRes?.[0]?.response?.result?.rows?.[0]?.[0]?.value || 0);

    return NextResponse.json(
      {
        ok: true,
        vault: "eternal_vault",
        recordCount: state.records.length,
        employeeCount: state.employees.length,
        registeredPhotos: photoCount,
        updatedAt,
      },
      { headers: NO_CACHE }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Vault status gagal" },
      { status: 500, headers: NO_CACHE }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!await isAdmin(req)) {
      return NextResponse.json({ ok: false, error: "Akses Admin diperlukan." }, { status: 401, headers: NO_CACHE });
    }
    const body = await req.json().catch(() => ({}));
    const incoming = body?.state ?? body;
    const { state, updatedAt } = await writeUnifiedState({
      state: incoming || {},
      role: "admin",
    });
    return NextResponse.json(
      {
        ok: true,
        backedUp: true,
        recordCount: state.records.length,
        employeeCount: state.employees.length,
        updatedAt,
      },
      { headers: NO_CACHE }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Vault backup gagal" },
      { status: 500, headers: NO_CACHE }
    );
  }
}
