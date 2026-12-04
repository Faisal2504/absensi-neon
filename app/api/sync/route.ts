import { NextResponse } from "next/server";

export const runtime = "edge";

let memoryVaultState: any = null;
let lastKnownVersion: number = 0;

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

  // JIKA ADMIN MERUBAH / MENGHAPUS APAPUN (BANNER, GAMBAR, JADWAL, DATA KARYAWAN):
  // Timpa langsung seluruh konfigurasi & master data agar penghapusan gambar/banner langsung bersih 100%
  if (forceAdminReplace) {
    return {
      ...clientState,
      // Tetap pertahankan rekaman absensi masuk terbaru jika ada yang masuk di milidetik bersamaan
      records: Array.isArray(clientState.records) ? clientState.records : (serverState.records || []),
      lateAlerts: Array.isArray(clientState.lateAlerts) ? clientState.lateAlerts : (serverState.lateAlerts || []),
      departureBoards: Array.isArray(clientState.departureBoards) ? clientState.departureBoards : (serverState.departureBoards || []),
      bugLogs: Array.isArray(clientState.bugLogs) ? clientState.bugLogs : (serverState.bugLogs || [])
    };
  }

  // JIKA KARYAWAN MENGIRIM ABSEN / FOTO / STATUS:
  // Master data (settings, banner, jadwal, daftar karyawan) WAJIB mengikuti server (Admin) agar tidak menimpa editan Admin
  return {
    employees: Array.isArray(serverState.employees) && serverState.employees.length > 0
      ? serverState.employees
      : (clientState.employees || []),
    settings: serverState.settings ? { ...serverState.settings } : (clientState.settings || {}),
    records: mergeById(serverState.records, clientState.records),
    lateAlerts: mergeById(serverState.lateAlerts, clientState.lateAlerts),
    departureBoards: Array.isArray(serverState.departureBoards) && serverState.departureBoards.length > 0
      ? serverState.departureBoards
      : (clientState.departureBoards || []),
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
  // Baca langsung dari database utama agar semua edge node Cloudflare selalu 100% identik tanpa delay
  const d1 = getD1Binding();
  if (d1 && typeof d1.prepare === "function") {
    try {
      const row = await d1
        .prepare("SELECT state_json, updated_at FROM fast_absensi_vault WHERE id = 'primary' LIMIT 1;")
        .first();
      if (row && row.state_json) {
        memoryVaultState = typeof row.state_json === "string" ? JSON.parse(row.state_json) : row.state_json;
        lastKnownVersion = Number(row.updated_at || Date.now());
        return memoryVaultState;
      }
    } catch (e) {}
  }

  const dbUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (dbUrl) {
    try {
      const data = await runNeonSql(
        "SELECT state_json, FLOOR(EXTRACT(EPOCH FROM updated_at) * 1000) AS ts FROM fast_absensi_vault WHERE id = 'primary' LIMIT 1;"
      );
      const raw = data?.rows?.[0]?.state_json;
      if (raw) {
        memoryVaultState = typeof raw === "string" ? JSON.parse(raw) : raw;
        lastKnownVersion = Number(data?.rows?.[0]?.ts || Date.now());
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
        `INSERT INTO fast_absensi_vault (id, state_json, updated_at)
         VALUES ('primary', $1::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET state_json = EXCLUDED.state_json, updated_at = NOW();`,
        [serialized]
      ).catch(() => null)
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

  if (clientVersion > 0 && lastKnownVersion > 0 && clientVersion === lastKnownVersion && current) {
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
