import { NextResponse } from "next/server";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const SERVER_APP_PACKAGE = {
  version: "V.1.0.2.0",
  packageName: "Fast Absensi Pro - Turbo Real-Time & Auto-Patch",
  releaseNotes: "Sinkronisasi kilat sub-detik murni Turso Edge & pembersih cache otomatis."
};

let memoryVaultState: any = null;
let lastKnownVersion: number = 0;
let lastVerifiedAt: number = 0;
let lastChangeMeta: {
  title: string;
  updatedBy: string;
  timestamp: number;
} = {
  title: "Server Real-Time Aktif",
  updatedBy: "Server",
  timestamp: Date.now()
};

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
  "Pragma": "no-cache",
  "Expires": "0",
  "CDN-Cache-Control": "no-store",
  "Cloudflare-CDN-Cache-Control": "no-store"
};

function getTursoConfig() {
  const rawUrl = (process.env.TURSO_DATABASE_URL || "").trim();
  const authToken = (process.env.TURSO_AUTH_TOKEN || "").trim();
  if (!rawUrl || !authToken) return null;

  const httpUrl =
    rawUrl.replace(/^libsql:\/\//i, "https://").replace(/\/+$/, "") + "/v2/pipeline";
  return { httpUrl, authToken };
}

async function runTursoPipeline(statements: { sql: string; args?: any[] }[]) {
  const cfg = getTursoConfig();
  if (!cfg) throw new Error("TURSO_DATABASE_URL atau TURSO_AUTH_TOKEN belum dikonfigurasi");

  const requests: any[] = statements.map((st) => ({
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
  requests.push({ type: "close" });

  const res = await fetch(cfg.httpUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.authToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ requests }),
    cache: "no-store"
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Turso HTTP ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const firstError = data?.results?.find((r: any) => r?.type === "error");
  if (firstError) {
    throw new Error(firstError?.error?.message || "Turso SQL error");
  }
  return data;
}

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

  if (forceAdminReplace) {
    return {
      ...clientState,
      settings: {
        ...(clientState.settings || {}),
        bannerImage: clientState.settings?.bannerImage ?? "",
        customAppLogo: clientState.settings?.customAppLogo ?? "",
        customCompanyLogo: clientState.settings?.customCompanyLogo ?? ""
      },
      records: Array.isArray(clientState.records) ? clientState.records : serverState.records || [],
      lateAlerts: Array.isArray(clientState.lateAlerts) ? clientState.lateAlerts : serverState.lateAlerts || [],
      departureBoards: Array.isArray(clientState.departureBoards)
        ? clientState.departureBoards
        : serverState.departureBoards || [],
      bugLogs: Array.isArray(clientState.bugLogs) ? clientState.bugLogs : serverState.bugLogs || []
    };
  }

  return {
    employees:
      Array.isArray(serverState.employees) && serverState.employees.length > 0
        ? serverState.employees
        : clientState.employees || [],
    settings:
      serverState.settings && Object.keys(serverState.settings).length > 0
        ? { ...serverState.settings }
        : clientState.settings || {},
    records: mergeById(serverState.records, clientState.records),
    lateAlerts: mergeById(serverState.lateAlerts, clientState.lateAlerts),
    departureBoards:
      Array.isArray(serverState.departureBoards) && serverState.departureBoards.length > 0
        ? serverState.departureBoards
        : clientState.departureBoards || [],
    bugLogs: mergeById(serverState.bugLogs, clientState.bugLogs)
  };
}

async function readTursoVersionOnly(): Promise<number> {
  const data = await runTursoPipeline([
    { sql: "SELECT updated_at FROM fast_absensi_vault WHERE id = 'primary' LIMIT 1;" }
  ]);
  const row = data?.results?.[0]?.response?.result?.rows?.[0];
  return row?.[0]?.value ? Number(row[0].value) : 0;
}

async function readFromTursoFull() {
  const data = await runTursoPipeline([
    { sql: "SELECT state_json, updated_at FROM fast_absensi_vault WHERE id = 'primary' LIMIT 1;" }
  ]);
  const row = data?.results?.[0]?.response?.result?.rows?.[0];
  if (!row || !row[0]?.value) return null;

  const parsed = JSON.parse(row[0].value);
  const ts = Number(row[1]?.value || Date.now());
  memoryVaultState = parsed;
  lastKnownVersion = ts;
  lastVerifiedAt = Date.now();
  return { state: parsed, version: ts, source: "turso" };
}

async function writeToTurso(stateObj: any) {
  const now = Date.now();
  const serialized = JSON.stringify(stateObj);
  const upsertSql =
    "INSERT INTO fast_absensi_vault (id, state_json, updated_at) VALUES ('primary', ?, ?) ON CONFLICT(id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at;";

  try {
    await runTursoPipeline([{ sql: upsertSql, args: [serialized, now] }]);
  } catch (err: any) {
    // Buat tabel otomatis hanya jika belum ada
    if (String(err?.message || "").toLowerCase().includes("no such table")) {
      await runTursoPipeline([
        {
          sql: "CREATE TABLE IF NOT EXISTS fast_absensi_vault (id TEXT PRIMARY KEY, state_json TEXT NOT NULL, updated_at INTEGER);"
        },
        { sql: upsertSql, args: [serialized, now] }
      ]);
    } else {
      throw err;
    }
  }

  memoryVaultState = stateObj;
  lastKnownVersion = now;
  lastVerifiedAt = now;
  return now;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const clientVersion = Number(url.searchParams.get("v") || 0);
  const tursoReady = Boolean(getTursoConfig());

  try {
    // 1. Jalur super-cepat: jika client sudah punya versi & cocok di edge/Turso, jangan kirim JSON besar
    if (clientVersion > 0) {
      if (
        memoryVaultState &&
        lastKnownVersion === clientVersion &&
        Date.now() - lastVerifiedAt < 1000
      ) {
        return NextResponse.json(
          {
            ok: true,
            unchanged: true,
            version: lastKnownVersion,
            source: "turso-edge",
            appPackage: SERVER_APP_PACKAGE,
            changeMeta: memoryVaultState?._changeMeta || lastChangeMeta,
            tursoConnected: tursoReady,
            serverTime: Date.now()
          },
          { headers: NO_CACHE_HEADERS }
        );
      }

      const dbVersion = await readTursoVersionOnly();
      if (dbVersion > 0 && dbVersion === clientVersion) {
        lastKnownVersion = dbVersion;
        lastVerifiedAt = Date.now();
        return NextResponse.json(
          {
            ok: true,
            unchanged: true,
            version: dbVersion,
            source: "turso",
            appPackage: SERVER_APP_PACKAGE,
            changeMeta: memoryVaultState?._changeMeta || lastChangeMeta,
            tursoConnected: tursoReady,
            serverTime: Date.now()
          },
          { headers: NO_CACHE_HEADERS }
        );
      }
    }

    // 2. Ambil state lengkap hanya jika versi berbeda atau pemuatan pertama
    const result = await readFromTursoFull();

    return NextResponse.json(
      {
        ok: true,
        unchanged: false,
        version: result?.version || lastKnownVersion,
        source: result?.source || "turso-empty",
        appPackage: SERVER_APP_PACKAGE,
        changeMeta: result?.state?._changeMeta || lastChangeMeta,
        tursoConnected: tursoReady,
        d1Connected: false,
        neonConnected: false,
        state: result?.state || null,
        serverTime: Date.now()
      },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      {
        ok: false,
        unchanged: false,
        version: lastKnownVersion,
        source: "turso-error",
        tursoConnected: false,
        error: err?.message || "Gagal terhubung ke Turso",
        serverTime: Date.now()
      },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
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

    // Jika Admin melakukan forceReplace, langsung tulis tanpa perlu baca data lama (2x lebih cepat)
    const existingResult = forceReplace ? null : await readFromTursoFull();
    const merged = smartMergeStates(existingResult?.state || null, incomingState, forceReplace);

    lastChangeMeta = {
      title: changeTitle,
      updatedBy,
      timestamp: Date.now()
    };
    merged._changeMeta = lastChangeMeta;

    const newVersion = await writeToTurso(merged);

    return NextResponse.json(
      {
        ok: true,
        version: newVersion,
        source: "turso",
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
