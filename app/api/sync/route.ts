import { NextRequest, NextResponse } from "next/server";
export const runtime = "edge";
export const dynamic = "force-dynamic";

const cleanUrl = (v: any) => {
  if (!v || typeof v !== "object") return v;
  const s = JSON.stringify(v)
    .replace(/https?:\\\/\\\/[a-zA-Z0-9-]+\.(app\.github\.dev|trycloudflare\.com)\\\/?/g, "https://absensi-neon.pages.dev")
    .replace(/https?:\/\/[a-zA-Z0-9-]+\.(app\.github\.dev|trycloudflare\.com)\/?/g, "https://absensi-neon.pages.dev");
  try { return JSON.parse(s); } catch { return v; }
};

async function turso(stmts: Array<{ sql: string; args?: any[] }>) {
  const url = String(process.env.TURSO_DATABASE_URL || "").trim().replace(/^libsql:\/\//i, "https://").replace(/\/+$/, "");
  const tok = String(process.env.TURSO_AUTH_TOKEN || "").trim();
  if (!url || !tok) throw new Error("TURSO_DATABASE_URL / TURSO_AUTH_TOKEN kosong");
  const requests: any[] = stmts.map((st) => ({
    type: "execute",
    stmt: {
      sql: st.sql,
      args: (st.args || []).map((a) => typeof a === "number" ? { type: "integer", value: String(Math.trunc(a)) } : { type: "text", value: String(a ?? "") }),
    },
  }));
  requests.push({ type: "close" });
  const r = await fetch(url + "/v2/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" },
    body: JSON.stringify({ requests }),
    cache: "no-store",
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.results) throw new Error(j?.message || "Turso HTTP " + r.status);
  for (const x of j.results) if (x?.type === "error") throw new Error(x?.error?.message || "Turso SQL error");
  return j.results;
}

const merge = (a: any[] = [], b: any[] = [], del: string[] = []) => {
  const d = new Set((del || []).map(String));
  const m = new Map<string, any>();
  for (const x of Array.isArray(a) ? a : []) if (x?.id && !d.has(String(x.id))) m.set(String(x.id), x);
  for (const x of Array.isArray(b) ? b : []) if (x?.id && !d.has(String(x.id))) m.set(String(x.id), { ...(m.get(String(x.id)) || {}), ...x });
  return Array.from(m.values());
};

export async function GET(req: NextRequest) {
  try {
    const since = Number(req.nextUrl.searchParams.get("since") || 0);
    const res = await turso([
      { sql: "CREATE TABLE IF NOT EXISTS app_state (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL)" },
      { sql: "SELECT data, updated_at FROM app_state WHERE id = 'primary' LIMIT 1" },
    ]);
    const rows = res[1]?.response?.result?.rows || [];
    if (!rows.length) return NextResponse.json({ ok: true, state: null, updatedAt: 0 });
    const raw = rows[0][0]?.value ?? rows[0][0] ?? "{}";
    const updatedAt = Number(rows[0][1]?.value ?? rows[0][1] ?? Date.now());
    if (since > 0 && updatedAt > 0 && updatedAt <= since) return NextResponse.json({ ok: true, unchanged: true, updatedAt });
    return NextResponse.json({ ok: true, state: cleanUrl(typeof raw === "string" ? JSON.parse(raw) : raw), updatedAt });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const inc = cleanUrl(body?.state);
    if (!inc || typeof inc !== "object") return NextResponse.json({ ok: false, error: "Invalid state" }, { status: 400 });
    const res = await turso([
      { sql: "CREATE TABLE IF NOT EXISTS app_state (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL)" },
      { sql: "SELECT data FROM app_state WHERE id = 'primary' LIMIT 1" },
    ]);
    const rows = res[1]?.response?.result?.rows || [];
    let cur: any = null;
    if (rows.length) {
      const raw = rows[0][0]?.value ?? rows[0][0] ?? "{}";
      try { cur = cleanUrl(typeof raw === "string" ? JSON.parse(raw) : raw); } catch {}
    }
    let out = inc;
    if (cur && !body?.forceReplace) {
      const delR = Array.from(new Set([...(cur.deletedRecordIds || []), ...(inc.deletedRecordIds || [])].map(String)));
      const delL = Array.from(new Set([...(cur.deletedLateAlertIds || []), ...(inc.deletedLateAlertIds || [])].map(String)));
      const useIncB = Number(inc.departureBoardsUpdatedAt || 0) >= Number(cur.departureBoardsUpdatedAt || 0);
      out = cleanUrl({
        ...cur, ...inc,
        employees: Array.isArray(inc.employees) && inc.employees.length ? inc.employees : cur.employees || [],
        settings: { ...(cur.settings || {}), ...(inc.settings || {}), cooldownHours: 0 },
        records: merge(cur.records, inc.records, delR),
        lateAlerts: merge(cur.lateAlerts, inc.lateAlerts, delL),
        departureBoards: useIncB ? inc.departureBoards || [] : cur.departureBoards || [],
        departureBoardsUpdatedAt: Math.max(Number(cur.departureBoardsUpdatedAt || 0), Number(inc.departureBoardsUpdatedAt || 0)),
        bugLogs: merge(cur.bugLogs, inc.bugLogs, []),
        deletedRecordIds: delR.slice(-1000),
        deletedLateAlertIds: delL.slice(-500),
      });
    }
    const now = Date.now();
    await turso([{
      sql: "INSERT INTO app_state (id, data, updated_at) VALUES ('primary', ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
      args: [JSON.stringify(out), now],
    }]);
    return NextResponse.json({ ok: true, state: out, updatedAt: now });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}
