
function scrubDeadUrls(obj: any): any {
  if (!obj || typeof obj !== "object") return obj;
  const raw = JSON.stringify(obj)
    .replace(/https?:\\\/\\\/[a-zA-Z0-9-]+\.app\.github\.dev\\\/?/g, "https://absensi-neon.pages.dev")
    .replace(/https?:\/\/[a-zA-Z0-9-]+\.app\.github\.dev\/?/g, "https://absensi-neon.pages.dev")
    .replace(/https?:\\\/\\\/[a-zA-Z0-9-]+\.trycloudflare\.com\\\/?/g, "https://absensi-neon.pages.dev")
    .replace(/https?:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com\/?/g, "https://absensi-neon.pages.dev");
  try { return JSON.parse(raw); } catch (_) { return obj; }
}

import { NextRequest, NextResponse } from "next/server";
export const runtime = "edge";
export const dynamic = "force-dynamic";

function getTursoConfig(envObj?: any) {
  const rawUrl = String(envObj?.TURSO_DATABASE_URL || process.env.TURSO_DATABASE_URL || "").trim();
  const token = String(envObj?.TURSO_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN || "").trim();
  const httpUrl = rawUrl.replace(/^libsql:\/\//i, "https://").replace(/\/+$/, "");
  return { httpUrl, token };
}

async function tursoPipeline(statements: Array<{ sql: string; args?: any[] }>, envObj?: any) {
  const { httpUrl, token } = getTursoConfig(envObj);
  if (!httpUrl || !token) {
    throw new Error("TURSO_DATABASE_URL / TURSO_AUTH_TOKEN kosong di Cloudflare Pages Environment.");
  }

  const requests: any[] = statements.map((st) => ({
    type: "execute",
    stmt: {
      sql: st.sql,
      args: (st.args || []).map((v) =>
        typeof v === "number"
          ? { type: "integer", value: String(Math.trunc(v)) }
          : { type: "text", value: String(v ?? "") }
      ),
    },
  }));
  requests.push({ type: "close" });

  const res = await fetch(`${httpUrl}/v2/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ requests }),
    cache: "no-store",
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || !json || !Array.isArray(json.results)) {
    throw new Error(json?.message || json?.error || `Turso HTTP ${res.status}`);
  }
  for (const r of json.results) {
    if (r?.type === "error") throw new Error(r?.error?.message || "Turso SQL error");
  }
  return json.results;
}

function mergeById(localArr: any[] = [], remoteArr: any[] = [], deletedIds: string[] = []) {
  const del = new Set((deletedIds || []).map(String));
  const map = new Map<string, any>();
  for (const item of Array.isArray(localArr) ? localArr : []) {
    if (item?.id && !del.has(String(item.id))) map.set(String(item.id), item);
  }
  for (const item of Array.isArray(remoteArr) ? remoteArr : []) {
    if (item?.id && !del.has(String(item.id))) {
      const prev = map.get(String(item.id));
      map.set(String(item.id), prev ? { ...prev, ...item } : item);
    }
  }
  return Array.from(map.values());
}


export async function GET(req: NextRequest) {
  try {
    const since = Number(req.nextUrl.searchParams.get("since") || 0);
    const results = await tursoPipeline([
      { sql: "CREATE TABLE IF NOT EXISTS app_state (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL)" },
      { sql: "SELECT data, updated_at FROM app_state WHERE id = 'primary' LIMIT 1" },
    ]);
    const rows = results[1]?.response?.result?.rows || [];
    if (!rows.length) return NextResponse.json({ ok: true, state: null, updatedAt: 0 });
    const rawData = rows[0][0]?.value ?? rows[0][0] ?? "{}";
    const updatedAt = Number(rows[0][1]?.value ?? rows[0][1] ?? Date.now());
    if (since > 0 && updatedAt > 0 && updatedAt <= since) {
      return NextResponse.json({ ok: true, unchanged: true, updatedAt });
    }
    return NextResponse.json({ ok: true, state: scrubDeadUrls(typeof rawData === "string" ? JSON.parse(rawData) : rawData), updatedAt });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: String(err?.message || err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const incoming = scrubDeadUrls(body?.state);
    const forceReplace = Boolean(body?.forceReplace);
    if (!incoming || typeof incoming !== "object") {
      return NextResponse.json({ ok: false, error: "Payload state tidak valid" }, { status: 400 });
    }
    const readRes = await tursoPipeline([
      { sql: "CREATE TABLE IF NOT EXISTS app_state (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL)" },
      { sql: "SELECT data FROM app_state WHERE id = 'primary' LIMIT 1" },
    ]);
    const rows = readRes[1]?.response?.result?.rows || [];
    let current: any = null;
    if (rows.length > 0) {
      const raw = rows[0][0]?.value ?? rows[0][0] ?? "{}";
      try { current = typeof raw === "string" ? JSON.parse(raw) : raw; } catch (_) {}
    }
    let finalState = incoming;
    if (current && !forceReplace) {
      const delRecs = Array.from(new Set([...(current.deletedRecordIds || []), ...(incoming.deletedRecordIds || [])].map(String)));
      const delLate = Array.from(new Set([...(current.deletedLateAlertIds || []), ...(incoming.deletedLateAlertIds || [])].map(String)));
      const useIncomingBoards = Number(incoming.departureBoardsUpdatedAt || 0) >= Number(current.departureBoardsUpdatedAt || 0);
      finalState = {
        ...current,
        ...incoming,
        employees: Array.isArray(incoming.employees) && incoming.employees.length > 0 ? incoming.employees : current.employees || [],
        settings: { ...(current.settings || {}), ...(incoming.settings || {}), cooldownHours: 0 },
        records: mergeById(current.records, incoming.records, delRecs),
        lateAlerts: mergeById(current.lateAlerts, incoming.lateAlerts, delLate),
        departureBoards: useIncomingBoards ? incoming.departureBoards || [] : current.departureBoards || [],
        departureBoardsUpdatedAt: Math.max(Number(current.departureBoardsUpdatedAt || 0), Number(incoming.departureBoardsUpdatedAt || 0)),
        bugLogs: mergeById(current.bugLogs, incoming.bugLogs, []),
        deletedRecordIds: delRecs.slice(-1000),
        deletedLateAlertIds: delLate.slice(-500),
      };
    }
    const nowTs = Date.now();
    await tursoPipeline([
      {
        sql: "INSERT INTO app_state (id, data, updated_at) VALUES ('primary', ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
        args: [JSON.stringify(finalState), nowTs],
      },
    ]);
    return NextResponse.json({ ok: true, state: finalState, updatedAt: nowTs });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: String(err?.message || err) }, { status: 500 });
  }
}
