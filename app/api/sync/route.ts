import { NextResponse } from "next/server";

export const runtime = "edge";

let memoryVaultState: any = null;
let lastKnownVersion: number = Date.now();

function mergeById(existingList: any[], incomingList: any[]) {
  const map = new Map<string, any>();
  (Array.isArray(existingList) ? existingList : []).forEach((item) => {
    if (item && item.id) map.set(String(item.id), item);
  });
  (Array.isArray(incomingList) ? incomingList : []).forEach((item) => {
    if (item && item.id) {
      const prev = map.get(String(item.id));
      map.set(String(item.id), prev ? { ...prev, ...item } : item);
    }
  });
  return Array.from(map.values());
}

function smartMergeStates(serverState: any, clientState: any, forceAdminReplace = false) {
  if (!serverState) return clientState;
  if (!clientState) return serverState;
  if (forceAdminReplace) return clientState;

  return {
    employees: Array.isArray(clientState.employees) && clientState.employees.length > 0
      ? clientState.employees
      : (serverState.employees || []),
    settings: {
      ...(serverState.settings || {}),
      ...(clientState.settings || {})
    },
    records: mergeById(serverState.records, clientState.records),
    lateAlerts: mergeById(serverState.lateAlerts, clientState.lateAlerts),
    departureBoards: mergeById(serverState.departureBoards, clientState.departureBoards),
    bugLogs: mergeById(serverState.bugLogs, clientState.bugLogs)
  };
}

function getD1Binding() {
  const g = globalThis as any;
  return g?.DB || g?.process?.env?.DB || (process.env as any)?.DB || null;
}

async function runNeonSql(query: string, params: any[] = []) {
  const dbUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!dbUrl) return null;
  const parsed = new URL(dbUrl);
  const res = await fetch(`https://${parsed.hostname}/sql`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Neon-Connection-String": dbUrl
    },
    body: JSON.stringify({ query, params })
  });
  if (!res.ok) return null;
  return await res.json();
}

async function readVaultState() {
  if (memoryVaultState && Date.now() - lastKnownVersion < 800) {
    return memoryVaultState;
  }

  const d1 = getD1Binding();
  if (d1 && typeof d1.prepare === "function") {
    try {
      const row = await d1
        .prepare("SELECT state_json, updated_at FROM fast_absensi_vault WHERE id = 'primary' LIMIT 1;")
        .first();
      if (row && row.state_json) {
        memoryVaultState = typeof row.state_json === "string" ? JSON.parse(row.state_json) : row.state_json;
        if (row.updated_at) lastKnownVersion = Number(row.updated_at);
        return memoryVaultState;
      }
    } catch (e) {}
  }

  const dbUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (dbUrl) {
    try {
      const data = await runNeonSql(
        "SELECT state_json, EXTRACT(EPOCH FROM updated_at) * 1000 AS ts FROM fast_absensi_vault WHERE id = 'primary' LIMIT 1;"
      );
      const raw = data?.rows?.[0]?.state_json;
      if (raw) {
        memoryVaultState = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (data?.rows?.[0]?.ts) lastKnownVersion = Math.floor(Number(data.rows[0].ts));
        return memoryVaultState;
      }
    } catch (e) {}
  }

  return memoryVaultState;
}

async function writeVaultState(stateObj: any) {
  const now = Date.now();
  memoryVaultState = stateObj;
  lastKnownVersion = now;
  const serialized = JSON.stringify(stateObj);

  const writes: Promise<any>[] = [];

  const d1 = getD1Binding();
  if (d1 && typeof d1.prepare === "function") {
    writes.push(
      d1
        .prepare(
          "INSERT INTO fast_absensi_vault (id, state_json, updated_at) VALUES ('primary', ?, ?) ON CONFLICT(id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at;"
        )
        .bind(serialized, now)
        .run()
        .catch(() => null)
    );
  }

  const dbUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (dbUrl) {
    writes.push(
      runNeonSql(
        `CREATE TABLE IF NOT EXISTS fast_absensi_vault (id TEXT PRIMARY KEY, state_json JSONB NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW());`
      )
        .then(() =>
          runNeonSql(
            `INSERT INTO fast_absensi_vault (id, state_json, updated_at)
             VALUES ('primary', $1::jsonb, NOW())
             ON CONFLICT (id) DO UPDATE SET state_json = EXCLUDED.state_json, updated_at = NOW();`,
            [serialized]
          )
        )
        .catch(() => null)
    );
  }

  await Promise.all(writes);
}

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
  "Pragma": "no-cache",
  "Expires": "0",
  "CDN-Cache-Control": "no-store",
  "Cloudflare-CDN-Cache-Control": "no-store"
};

export async function GET(req: Request) {
  const url = new URL(req.url);
  const clientVersion = Number(url.searchParams.get("v") || 0);
  const current = await readVaultState();

  // Jika tidak ada perubahan baru sejak pengecekan terakhir karyawan, balas super ringan (hemat kuota & instan)
  if (clientVersion > 0 && clientVersion === lastKnownVersion && current) {
    return NextResponse.json(
      { ok: true, unchanged: true, version: lastKnownVersion, serverTime: Date.now() },
      { headers: NO_CACHE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      unchanged: false,
      version: lastKnownVersion,
      d1Connected: Boolean(getD1Binding()),
      neonConnected: Boolean(process.env.DATABASE_URL || process.env.NEON_DATABASE_URL),
      state: current,
      serverTime: Date.now()
    },
    { headers: NO_CACHE_HEADERS }
  );
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const incomingState = body?.state;
    const forceReplace = Boolean(body?.forceReplace);
    const existing = await readVaultState();
    const merged = smartMergeStates(existing, incomingState, forceReplace);
    await writeVaultState(merged);
    return NextResponse.json(
      {
        ok: true,
        version: lastKnownVersion,
        d1Connected: Boolean(getD1Binding()),
        neonConnected: Boolean(process.env.DATABASE_URL || process.env.NEON_DATABASE_URL),
        state: merged,
        serverTime: Date.now()
      },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Sync error" },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
