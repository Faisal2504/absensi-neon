import { NextRequest, NextResponse } from "next/server";
import { ensureTable, ensureAppStateSchema } from "@/lib/db";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const STATE_ROW_ID = "default";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
  };
}

function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: corsHeaders(),
  });
}

async function initSyncDb() {
  const db: any = await ensureTable();
  if (typeof ensureAppStateSchema === "function") {
    await ensureAppStateSchema(db);
  }
  await db.execute(
    `CREATE TABLE IF NOT EXISTS app_state (
      id TEXT PRIMARY KEY NOT NULL,
      data TEXT NOT NULL DEFAULT '{}',
      updated_at INTEGER NOT NULL DEFAULT 0
    )`
  );
  return db;
}

async function readState(db: any) {
  const res = await db.execute({
    sql: "SELECT data, updated_at FROM app_state WHERE id = ? LIMIT 1",
    args: [STATE_ROW_ID],
  });

  if (!res?.rows || res.rows.length === 0) {
    return { state: null, updatedAt: 0 };
  }

  const row: any = res.rows[0];
  const raw = row?.data ?? row?.[0] ?? null;
  const updatedAt = Number(row?.updated_at ?? row?.[1] ?? 0) || 0;

  if (raw === null || raw === "") {
    return { state: null, updatedAt };
  }

  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return {
      state: parsed && typeof parsed === "object" ? parsed : null,
      updatedAt,
    };
  } catch {
    return { state: null, updatedAt };
  }
}

async function writeState(db: any, state: any) {
  const now = Date.now();
  const payload = JSON.stringify(state ?? {});
  await db.execute({
    sql: `INSERT INTO app_state (id, data, updated_at)
          VALUES (?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            data = excluded.data,
            updated_at = excluded.updated_at`,
    args: [STATE_ROW_ID, payload, now],
  });
  return now;
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(),
  });
}

export async function GET() {
  try {
    const db = await initSyncDb();
    const { state, updatedAt } = await readState(db);
    return jsonResponse({
      ok: true,
      state,
      updatedAt,
      serverTime: Date.now(),
    });
  } catch (err: any) {
    return jsonResponse(
      {
        ok: false,
        error: err?.message ? String(err.message) : "Gagal membaca state sinkronisasi.",
      },
      500
    );
  }
}

export async function POST(req: NextRequest) {
  let body: any = null;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ ok: false, error: "Body JSON tidak valid." }, 400);
  }

  try {
    const db = await initSyncDb();
    const nextState =
      body && typeof body === "object" && "state" in body ? body.state : body;
    const updatedAt = await writeState(db, nextState);
    return jsonResponse({
      ok: true,
      state: nextState ?? {},
      updatedAt,
      serverTime: Date.now(),
    });
  } catch (err: any) {
    return jsonResponse(
      {
        ok: false,
        error: err?.message ? String(err.message) : "Gagal menyimpan state sinkronisasi.",
      },
      500
    );
  }
}
