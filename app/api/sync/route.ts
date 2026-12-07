import { NextRequest, NextResponse } from "next/server";
import { ensureTable } from "@/lib/db";

export const runtime = "edge";

/** ID baris state utama di tabel app_state */
const STATE_ROW_ID = "primary";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, Cache-Control",
    "Cache-Control": "no-store, no-cache, must-revalidate",
  };
}

function json(body: any, status = 200) {
  return NextResponse.json(body, { status, headers: corsHeaders() });
}

function resolveEnv(): Record<string, any> | undefined {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require("@cloudflare/next-on-pages");
    const ctx = mod?.getRequestContext?.();
    if (ctx?.env) return ctx.env as Record<string, any>;
  } catch (_) {}
  return undefined;
}

async function getReadyDb() {
  const env = resolveEnv();
  if (env) {
    try {
      return await ensureTable(env as any);
    } catch (_) {}
  }
  return await ensureTable();
}

async function ensureAppStateTable(db: any) {
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS app_state (
        id TEXT PRIMARY KEY NOT NULL,
        data TEXT NOT NULL DEFAULT '{}',
        updated_at INTEGER NOT NULL DEFAULT 0
      )
    `);
  } catch (_) {}
}

async function readState(db: any) {
  await ensureAppStateTable(db);
  const res = await db.execute({
    sql: `SELECT data, updated_at FROM app_state WHERE id = ? LIMIT 1`,
    args: [STATE_ROW_ID],
  });
  if (!res.rows || res.rows.length === 0) {
    return { state: null, updatedAt: 0 };
  }
  const row: any = res.rows[0];
  const raw = row.data ?? row[0] ?? null;
  const updatedAt = Number(row.updated_at ?? row[1] ?? 0) || 0;
  if (raw == null || raw === "") return { state: null, updatedAt };
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return { state: parsed && typeof parsed === "object" ? parsed : null, updatedAt };
  } catch {
    return { state: null, updatedAt };
  }
}

async function writeState(db: any, state: any) {
  await ensureAppStateTable(db);
  const now = Date.now();
  const payload = JSON.stringify(state ?? {});
  await db.execute({
    sql: `
      INSERT INTO app_state (id, data, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        data = excluded.data,
        updated_at = excluded.updated_at
    `,
    args: [STATE_ROW_ID, payload, now],
  });
  return now;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders() });
}

export async function GET() {
  try {
    const db = await getReadyDb();
    const { state, updatedAt } = await readState(db);
    return json({
      ok: true,
      state,
      updatedAt,
      serverTime: Date.now(),
      engine: "turso-primary",
    });
  } catch (err: any) {
    return json(
      {
        ok: false,
        error: String(err?.message || err || "Gagal membaca state dari Turso"),
        hint: "Cek TURSO_DATABASE_URL dan TURSO_AUTH_TOKEN di Cloudflare Pages → Settings → Environment variables (Production).",
      },
      500
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    let body: any = null;
    try {
      body = await req.json();
    } catch {
      return json({ ok: false, error: "Body JSON tidak valid." }, 400);
    }
    if (!body || typeof body.state !== "object" || body.state === null) {
      return json(
        { ok: false, error: "body.state wajib berupa object state aplikasi." },
        400
      );
    }
    const db = await getReadyDb();
    const updatedAt = await writeState(db, body.state);
    let state = body.state;
    try {
      const read = await readState(db);
      if (read.state) state = read.state;
    } catch (_) {}
    return json({
      ok: true,
      state,
      updatedAt,
      serverTime: Date.now(),
      engine: "turso-primary",
    });
  } catch (err: any) {
    return json(
      {
        ok: false,
        error: String(err?.message || err || "Gagal menulis state ke Turso"),
        hint: "Cek TURSO_DATABASE_URL dan TURSO_AUTH_TOKEN di Cloudflare Pages env Production.",
      },
      500
    );
  }
}
