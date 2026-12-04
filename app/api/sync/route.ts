import { NextResponse } from "next/server";

export const runtime = "edge";

// Ubah versi & nama paket ini setiap kali Anda memperbarui kodingan di GitHub
export const SERVER_APP_PACKAGE = {
  version: "V.1.0.2.25.04.98",
  packageName: "Fast Absensi Pro - Turbo Real-Time & Auto-Patch",
  releaseNotes: "Sinkronisasi kilat sub-detik Turso+Neon+D1, hapus banner instan, & pembersih cache otomatis."
};

let memoryVaultState: any = null;
let lastKnownVersion: number = 0;
let lastChangeMeta: {
  title: string;
  updatedBy: string;
  timestamp: number;
} = {
  title: "Server Real-Time Aktif",
  updatedBy: "Server",
  timestamp: Date.now()
};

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

  // JIKA ADMIN MERUBAH / MENGHAPUS DATA (BANNER, GAMBAR, JADWAL, DATA KARYAWAN):
  // Timpa langsung 100% agar penghapusan gambar/banner langsung hilang seketika di semua HP
  if (forceAdminReplace) {
    return {
      ...clientState,
      settings: {
        ...(clientState.settings || {}),
        bannerImage: clientState.settings?.bannerImage ?? "",
        customAppLogo: clientState.settings?.customAppLogo ?? "",
        customCompanyLogo: clientState.settings?.customCompanyLogo ?? ""
      },
      records: Array.isArray(clientState.records) ? clientState.records : (serverState.records || []),
      lateAlerts: Array.isArray(clientState.lateAlerts) ? clientState.lateAlerts : (serverState.lateAlerts || []),
      departureBoards: Array.isArray(clientState.departureBoards) ? clientState.departureBoards : (serverState.departureBoards || []),
      bugLogs: Array.isArray(clientState.bugLogs) ? clientState.bugLogs : (serverState.bugLogs || [])
    };
  }

  // JIKA KARYAWAN MENGIRIM ABSEN / FOTO / STATUS:
  // Master data (settings, banner, jadwal, daftar karyawan) tetap mengikuti server Admin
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

async function runTursoPipeline(statements: { sql: string; args?: any[] }[]) {
  const rawUrl = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!rawUrl || !authToken) return null;

  const httpUrl = rawUrl.replace(/^libsql:\/\//, "https://") + "/v2/pipeline";
  const requests = statements.map((st) => ({
    type: "execute",
    stmt: {
      sql: st.sql,
      args: (st.args || []).map((val) =>
        typeof val === "number"
          ? { type: "integer", value: String(Math.floor(val)) }
          : { type: "text", value: String(val) }
      )
    }
  }));
  requests.push({ type: "close" } as any);

  const res = await fetch(httpUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${authToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ requests })
  });
  if (!res.ok) return null;
  return await res.json();
}

async function readFromTurso() {
  const data = await runTursoPipeline([
    { sql: "SELECT state_json, updated_at FROM fast_absensi_vault WHERE id = 'primary' LIMIT 1;" }
  ]);
  const row = data?.results?.[0]?.response?.result?.rows?.[0];
  if (!row || !row[0]?.value) throw new Error("Empty Turso");
  const parsed = JSON.parse(row[0].value);
  const ts = Number(row[1]?.value || Date.now());
  return { state: parsed, version: ts, source: "turso" };
}

async function readFromD1() {
  const d1 = getD1Binding();
  if (!d1 || typeof d1.prepare !== "function") throw new Error("No D1");
  const row = await d1
    .prepare("SELECT state_json, updated_at FROM fast_absensi_vault WHERE id = 'primary' LIMIT 1;")
    .first();
  if (!row || !row.state_json) throw new Error("Empty D1");
  const parsed = typeof row.state_json === "string" ? JSON.parse(row.state_json) : row.state_json;
  return { state: parsed, version: Number(row.updated_at || Date.now()), source: "d1" };
}

async function readFromNeon() {
  const dbUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!dbUrl) throw new Error("No Neon");
  const parsedUrl = new URL(dbUrl);
  const res = await fetch(`https://${parsedUrl.hostname}/sql`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Neon-Connection-String": dbUrl },
    body: JSON.stringify({
      query: "SELECT state_json, FLOOR(EXTRACT(EPOCH FROM updated_at) * 1000) AS ts FROM fast_absensi_vault WHERE id = 'primary' LIMIT 1;"
    })
  });
  if (!res.ok) throw new Error("Neon fail");
  const data = await res.json();
  const raw = data?.rows?.[0]?.state_json;
  if (!raw) throw new Error("Empty Neon");
  const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  return { state: parsed, version: Number(data?.rows?.[0]?.ts || Date.now()), source: "neon" };
}

async function readVaultFastest() {
  const readers: Promise<{ state: any; version: number; source: string }>[] = [];
  if (process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN) readers.push(readFromTurso());
  if (getD1Binding()) readers.push(readFromD1());
  if (process.env.DATABASE_URL || process.env.NEON_DATABASE_URL) readers.push(readFromNeon());

  if (readers.length > 0) {
    try {
      const winner = await Promise.any(readers);
      memoryVaultState = winner.state;
      lastKnownVersion = winner.version;
      return winner;
    } catch (e) {}
  }

  return memoryVaultState
    ? { state: memoryVaultState, version: lastKnownVersion, source: "memory" }
    : null;
}

async function writeVaultAll(stateObj: any) {
  const now = Date.now();
  memoryVaultState = stateObj;
  lastKnownVersion = now;
  const serialized = JSON.stringify(stateObj);

  const writers: Promise<any>[] = [];

  if (process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN) {
    writers.push(
      runTursoPipeline([
        {
          sql: "CREATE TABLE IF NOT EXISTS fast_absensi_vault (id TEXT PRIMARY KEY, state_json TEXT NOT NULL, updated_at INTEGER);"
        },
        {
          sql: "INSERT INTO fast_absensi_vault (id, state_json, updated_at) VALUES ('primary', ?, ?) ON CONFLICT(id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at;",
          args: [serialized, now]
        }
      ]).catch(() => null)
    );
  }

  const d1 = getD1Binding();
  if (d1 && typeof d1.prepare === "function") {
    writers.push(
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
    const parsedUrl = new URL(dbUrl);
    writers.push(
      fetch(`https://${parsedUrl.hostname}/sql`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Neon-Connection-String": dbUrl },
        body: JSON.stringify({
          query: `
            INSERT INTO fast_absensi_vault (id, state_json, updated_at)
            VALUES ('primary', $1::jsonb, NOW())
            ON CONFLICT (id) DO UPDATE SET state_json = EXCLUDED.state_json, updated_at = NOW();
          `,
          params: [serialized]
        })
      }).catch(() => null)
    );
  }

  await Promise.all(writers);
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
  const result = await readVaultFastest();

  if (result && clientVersion > 0 && clientVersion === result.version) {
    return NextResponse.json(
      {
        ok: true,
        unchanged: true,
        version: result.version,
        source: result.source,
        appPackage: SERVER_APP_PACKAGE,
        changeMeta: result.state?._changeMeta || lastChangeMeta,
        serverTime: Date.now()
      },
      { headers: NO_CACHE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      unchanged: false,
      version: result?.version || lastKnownVersion,
      source: result?.source || "none",
      appPackage: SERVER_APP_PACKAGE,
      changeMeta: result?.state?._changeMeta || lastChangeMeta,
      tursoConnected: Boolean(process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN),
      d1Connected: Boolean(getD1Binding()),
      neonConnected: Boolean(process.env.DATABASE_URL || process.env.NEON_DATABASE_URL),
      state: result?.state || null,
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
    const changeTitle = String(
      body?.changeTitle || (forceReplace ? "Pembaruan Data Server Admin" : "Data Absensi Karyawan")
    );
    const updatedBy = String(body?.updatedBy || (forceReplace ? "Admin" : "Karyawan"));

    const existingResult = await readVaultFastest();
    const merged = smartMergeStates(existingResult?.state || null, incomingState, forceReplace);

    lastChangeMeta = {
      title: changeTitle,
      updatedBy,
      timestamp: Date.now()
    };
    merged._changeMeta = lastChangeMeta;

    await writeVaultAll(merged);

    return NextResponse.json(
      {
        ok: true,
        version: lastKnownVersion,
        appPackage: SERVER_APP_PACKAGE,
        changeMeta: lastChangeMeta,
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
