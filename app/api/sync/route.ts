import { NextRequest, NextResponse } from "next/server";
import { ensureTable, ensureAppStateSchema, STATE_ROW_ID } from "@/lib/db";

export const runtime = "edge";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
  };
}

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: corsHeaders() });
}

async function readState(db: any) {
  await ensureAppStateSchema(db);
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
  await ensureAppStateSchema(db);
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
    const db = await ensureTable();
    const { state, updatedAt } = await readState(db);
    return json({ ok: true, state, updatedAt, serverTime: Date.now() });
  } catch (err: any) {
    return json(
      { ok: false, error: String(err?.message || err || "Gagal membaca state dari Turso") },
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
    const db = await ensureTable();
    const updatedAt = await writeState(db, body.state);
    const { state } = await readState(db);
    return json({ ok: true, state, updatedAt, serverTime: Date.now() });
  } catch (err: any) {
    return json(
      { ok: false, error: String(err?.message || err || "Gagal menulis state ke Turso") },
      500
    );
  }
}
