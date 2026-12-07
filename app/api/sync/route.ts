import { NextRequest, NextResponse } from "next/server";
import { ensureTable, ensureAppStateSchema } from "@/lib/db";
import { readTidbBackup, writeTidbBackup } from "@/lib/tidb-backup";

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
  return NextResponse.json(body, { status, headers: corsHeaders() });
}

async function initSyncDb() {
  const db: any = await ensureTable();
  await ensureAppStateSchema(db);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS app_state (
      id TEXT PRIMARY KEY NOT NULL,
      data TEXT NOT NULL DEFAULT '{}',
      updated_at INTEGER NOT NULL DEFAULT 0
    )
  `);
  return db;
}

async function readState(db: any) {
  const res = await db.execute({
    sql: "SELECT data, updated_at FROM app_state WHERE id = ? LIMIT 1",
    args: [STATE_ROW_ID],
  });
  if (!res?.rows || res.rows.length === 0) return { state: null, updatedAt: 0 };

  const row: any = res.rows[0];
  const raw = row?.data ?? row?.[0] ?? null;
  const updatedAt = Number(row?.updated_at ?? row?.[1] ?? 0) || 0;
  if (raw === null || raw === "") return { state: null, updatedAt };

  let parsed: unknown;
  try {
    parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    throw new Error("Data app_state di Turso tidak valid; pemulihan otomatis dihentikan demi keamanan data.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Format app_state di Turso bukan object; pemulihan otomatis dihentikan.");
  }
  return { state: parsed as Record<string, unknown>, updatedAt };
}

async function writeState(db: any, state: Record<string, unknown>, updatedAt = Date.now()) {
  await db.execute({
    sql: `INSERT INTO app_state (id, data, updated_at)
          VALUES (?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            data = excluded.data,
            updated_at = excluded.updated_at`,
    args: [STATE_ROW_ID, JSON.stringify(state), updatedAt],
  });
  return updatedAt;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders() });
}

export async function GET() {
  let db: any = null;
  let primaryError: unknown = null;
  try {
    db = await initSyncDb();
    const primary = await readState(db);

    // Seed TiDB from the existing Turso state on the first successful read.
    try {
      const backup = await readTidbBackup();
      if (backup.state && backup.updatedAt > primary.updatedAt) {
        const restoredAt = await writeState(db, backup.state, backup.updatedAt);
        try { await writeTidbBackup(backup.state, restoredAt, "turso"); } catch {}
        return jsonResponse({
          ok: true,
          state: backup.state,
          updatedAt: restoredAt,
          serverTime: Date.now(),
          source: "tidb-recovered",
          backupStatus: "reconciled",
        });
      }
      if (primary.state && primary.updatedAt >= backup.updatedAt) {
        await writeTidbBackup(primary.state, primary.updatedAt, "turso");
      }
    } catch {
      // Keep a healthy Turso response available even when the optional mirror is down.
    }

    return jsonResponse({
      ok: true,
      state: primary.state,
      updatedAt: primary.updatedAt,
      serverTime: Date.now(),
      source: "turso",
    });
  } catch (err: unknown) {
    primaryError = err;
  } finally {
    try { db?.close(); } catch {}
  }

  try {
    const backup = await readTidbBackup();
    if (!backup.state) throw new Error("Snapshot cadangan TiDB belum tersedia.");
    return jsonResponse({
      ok: true,
      state: backup.state,
      updatedAt: backup.updatedAt,
      serverTime: Date.now(),
      source: "tidb-failover",
      primaryUnavailable: true,
    });
  } catch (backupError: unknown) {
    const message = backupError instanceof Error
      ? backupError.message
      : "Cadangan TiDB tidak dapat dibaca.";
    return jsonResponse({
      ok: false,
      error: "Turso tidak dapat dibaca dan TiDB belum menyediakan snapshot yang dapat dipulihkan.",
      primaryError: primaryError instanceof Error ? primaryError.message : "Turso unavailable",
      backupError: message,
    }, 503);
  }
}

export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ ok: false, error: "Body JSON tidak valid." }, 400);
  }

  const nextState = body && typeof body === "object" && "state" in body
    ? body.state
    : body;
  if (!nextState || typeof nextState !== "object" || Array.isArray(nextState)) {
    return jsonResponse({ ok: false, error: "State harus berupa object JSON." }, 400);
  }

  const updatedAt = Date.now();
  let db: any = null;
  let primaryError: unknown = null;

  try {
    db = await initSyncDb();
    await writeState(db, nextState as Record<string, unknown>, updatedAt);
    try {
      await writeTidbBackup(nextState as Record<string, unknown>, updatedAt, "turso");
      return jsonResponse({
        ok: true,
        state: nextState,
        updatedAt,
        serverTime: Date.now(),
        source: "turso",
        backupStatus: "synced",
      });
    } catch (backupError: unknown) {
      // Turso has committed. Do not report a failed save and cause clients to duplicate it.
      return jsonResponse({
        ok: true,
        state: nextState,
        updatedAt,
        serverTime: Date.now(),
        source: "turso",
        backupStatus: "pending",
        backupError: backupError instanceof Error ? backupError.message : "TiDB mirror unavailable",
      });
    }
  } catch (err: unknown) {
    primaryError = err;
  } finally {
    try { db?.close(); } catch {}
  }

  try {
    await writeTidbBackup(nextState as Record<string, unknown>, updatedAt, "tidb-failover");
    return jsonResponse({
      ok: true,
      state: nextState,
      updatedAt,
      serverTime: Date.now(),
      source: "tidb-failover",
      primaryUnavailable: true,
      backupStatus: "saved",
    });
  } catch (backupError: unknown) {
    return jsonResponse({
      ok: false,
      error: "Penyimpanan gagal di Turso dan TiDB. Data belum dikonfirmasi tersimpan.",
      primaryError: primaryError instanceof Error ? primaryError.message : "Turso unavailable",
      backupError: backupError instanceof Error ? backupError.message : "TiDB unavailable",
    }, 503);
  }
}
