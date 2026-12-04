import { NextResponse } from "next/server";

export const runtime = "edge";

let memoryVaultState: any = null;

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

async function readFromNeonIfConfigured() {
  const dbUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!dbUrl) return memoryVaultState;
  try {
    const parsed = new URL(dbUrl);
    const sqlEndpoint = `https://${parsed.hostname}/sql`;
    const res = await fetch(sqlEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Neon-Connection-String": dbUrl
      },
      body: JSON.stringify({
        query: "SELECT state_json FROM fast_absensi_vault WHERE id = 'primary' LIMIT 1;"
      })
    });
    if (res.ok) {
      const data = await res.json();
      const raw = data?.rows?.[0]?.state_json;
      if (raw) {
        memoryVaultState = typeof raw === "string" ? JSON.parse(raw) : raw;
      }
    }
  } catch (e) {}
  return memoryVaultState;
}

async function writeToNeonIfConfigured(stateObj: any) {
  memoryVaultState = stateObj;
  const dbUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!dbUrl) return;
  try {
    const parsed = new URL(dbUrl);
    const sqlEndpoint = `https://${parsed.hostname}/sql`;
    await fetch(sqlEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Neon-Connection-String": dbUrl
      },
      body: JSON.stringify({
        query: `
          CREATE TABLE IF NOT EXISTS fast_absensi_vault (
            id TEXT PRIMARY KEY,
            state_json JSONB NOT NULL,
            updated_at TIMESTAMPTZ DEFAULT NOW()
          );
        `
      })
    });
    await fetch(sqlEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Neon-Connection-String": dbUrl
      },
      body: JSON.stringify({
        query: `
          INSERT INTO fast_absensi_vault (id, state_json, updated_at)
          VALUES ('primary', $1::jsonb, NOW())
          ON CONFLICT (id) DO UPDATE SET state_json = EXCLUDED.state_json, updated_at = NOW();
        `,
        params: [JSON.stringify(stateObj)]
      })
    });
  } catch (e) {}
}

export async function GET() {
  const current = await readFromNeonIfConfigured();
  return NextResponse.json(
    { ok: true, state: current, serverTime: Date.now() },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const incomingState = body?.state;
    const forceReplace = Boolean(body?.forceReplace);
    const existing = await readFromNeonIfConfigured();
    const merged = smartMergeStates(existing, incomingState, forceReplace);
    await writeToNeonIfConfigured(merged);
    return NextResponse.json(
      { ok: true, state: merged, serverTime: Date.now() },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "Sync error" }, { status: 500 });
  }
}
