import { NextRequest, NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { AuthEnv, getSessionFromRequest } from "@/lib/auth-session";
import { executeTursoSql, readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "no-store, no-cache, must-revalidate" };

async function isAdmin(req: NextRequest) {
  let cf: Record<string, unknown> = {};
  try {
    cf = getRequestContext().env as Record<string, unknown>;
  } catch {
    cf = {};
  }
  const env = { ...process.env, ...cf } as unknown as AuthEnv;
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
    const photoRes = await executeTursoSql("SELECT COUNT(*) AS total FROM photo_registry").catch(() => null);
    const photoCount = Number(photoRes?.rows?.[0]?.total || 0);

    return NextResponse.json(
      {
        ok: true,
        vault: "eternal_vault",
        recordCount: Array.isArray(state.records) ? state.records.length : 0,
        employeeCount: Array.isArray(state.employees) ? state.employees.length : 0,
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
    const origin = req.headers.get("origin");
    if (origin && origin !== req.nextUrl.origin) {
      return NextResponse.json({ ok: false, error: "Permintaan lintas situs ditolak." }, { status: 403, headers: NO_CACHE });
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
        recordCount: Array.isArray(state.records) ? state.records.length : 0,
        employeeCount: Array.isArray(state.employees) ? state.employees.length : 0,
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
