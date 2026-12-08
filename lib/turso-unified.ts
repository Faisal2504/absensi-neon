export interface UnifiedState {
  employees: any[];
  records: any[];
  lateAlerts: any[];
  departureBoards: any[];
  departureBoardsUpdatedAt: number;
  settings: Record<string, any>;
  deletedRecordIds: string[];
  deletedLateAlertIds: string[];
  deletedPhotoKeys: string[];
  [key: string]: any;
}

export function getTursoConfig() {
  const rawUrl = (process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  const token = (process.env.TURSO_AUTH_TOKEN || process.env.TURSO_TOKEN || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  const httpUrl = rawUrl.replace(/^libsql:\/\//i, "https://").replace(/\/+$/, "");
  return {
    rawUrl,
    httpUrl,
    token,
    configured: Boolean(httpUrl && token),
  };
}

export async function tursoPipeline(
  statements: Array<{ sql: string; args?: unknown[] }>
): Promise<any[]> {
  const { httpUrl, token, configured } = getTursoConfig();
  if (!configured) {
    throw new Error("TURSO_DATABASE_URL atau TURSO_AUTH_TOKEN belum diisi di Cloudflare Pages.");
  }

  const requests: any[] = statements.map((st) => ({
    type: "execute",
    stmt: {
      sql: st.sql,
      args: (st.args || []).map((v: unknown) => {
        if (v === null || v === undefined) return { type: "null" };
        if (typeof v === "number") {
          return Number.isInteger(v)
            ? { type: "integer", value: String(v) }
            : { type: "float", value: v };
        }
        return { type: "text", value: String(v) };
      }),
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

  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch (_) {}

  if (!res.ok || !json) {
    throw new Error(`Turso HTTP ${res.status}: ${text.slice(0, 180)}`);
  }

  const errItem = (json.results || []).find((r: any) => r.type === "error");
  if (errItem) {
    throw new Error(`Turso SQL: ${errItem.error?.message || "Unknown SQL error"}`);
  }

  return json.results || [];
}

let _schemaReady = false;
let _extraNotNullCols: Array<{ name: string; isInt: boolean }> = [];

export async function ensureUnifiedTursoSchema(): Promise<void> {
  if (_schemaReady) return;

  await tursoPipeline([
    {
      sql: `CREATE TABLE IF NOT EXISTS app_state (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL DEFAULT '{}',
        updated_at INTEGER NOT NULL DEFAULT 0
      )`,
    },
  ]);

  const infoRes = await tursoPipeline([{ sql: "PRAGMA table_info(app_state)" }]);
  const rows = infoRes[0]?.response?.result?.rows || [];
  const meta = rows.map((r: any) => ({
    rawName: String(r[1]?.value || ""),
    lowerName: String(r[1]?.value || "").toLowerCase(),
    type: String(r[2]?.value || "").toUpperCase(),
    notNull: Number(r[3]?.value || 0) === 1,
    hasDefault: r[4]?.type !== "null" && r[4]?.value !== null && r[4]?.value !== undefined,
  }));

  const lowerNames = meta.map((m: any) => m.lowerName);

  if (!lowerNames.includes("data")) {
    await tursoPipeline([
      { sql: "ALTER TABLE app_state ADD COLUMN data TEXT NOT NULL DEFAULT '{}'" },
    ]);
    const oldCol = ["state_json", "payload", "state", "json", "value", "content"].find((c) =>
      lowerNames.includes(c)
    );
    if (oldCol) {
      await tursoPipeline([
        {
          sql: `UPDATE app_state SET data = ${oldCol} WHERE ${oldCol} IS NOT NULL AND ${oldCol} != ''`,
        },
      ]);
    }
  }

  if (!lowerNames.includes("updated_at")) {
    await tursoPipeline([
      { sql: "ALTER TABLE app_state ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0" },
    ]);
  }

  _extraNotNullCols = meta
    .filter(
      (m: any) =>
        m.notNull &&
        !m.hasDefault &&
        !["id", "data", "updated_at"].includes(m.lowerName) &&
        /^[a-zA-Z0-9_]+$/.test(m.rawName)
    )
    .map((m: any) => ({
      name: m.rawName,
      isInt: m.type.includes("INT") || m.type.includes("NUM") || m.type.includes("REAL"),
    }));

  _schemaReady = true;
}

function normalizeBaseState(raw: any): UnifiedState {
  const obj = raw && typeof raw === "object" ? raw : {};
  return {
    ...obj,
    employees: Array.isArray(obj.employees) ? obj.employees : [],
    records: Array.isArray(obj.records) ? obj.records : [],
    lateAlerts: Array.isArray(obj.lateAlerts) ? obj.lateAlerts : [],
    departureBoards: Array.isArray(obj.departureBoards) ? obj.departureBoards : [],
    departureBoardsUpdatedAt: Number(obj.departureBoardsUpdatedAt) || 0,
    settings: {
      ...(obj.settings && typeof obj.settings === "object" ? obj.settings : {}),
      adminPin: "252325",
      cooldownHours: 0,
      systemMasterLock: false,
    },
    deletedRecordIds: Array.isArray(obj.deletedRecordIds) ? obj.deletedRecordIds.map(String) : [],
    deletedLateAlertIds: Array.isArray(obj.deletedLateAlertIds)
      ? obj.deletedLateAlertIds.map(String)
      : [],
    deletedPhotoKeys: Array.isArray(obj.deletedPhotoKeys) ? obj.deletedPhotoKeys.map(String) : [],
  };
}

function mergeArrayItems(
  baseArr: any[],
  inArr: any[],
  deletedIds: Set<string>,
  deletedPhotoKeys: Set<string>
): any[] {
  const map = new Map<string, any>();
  for (const item of Array.isArray(baseArr) ? baseArr : []) {
    if (item?.id && !deletedIds.has(String(item.id))) {
      map.set(String(item.id), item);
    }
  }
  for (const item of Array.isArray(inArr) ? inArr : []) {
    if (!item?.id || deletedIds.has(String(item.id))) continue;
    const prev = map.get(String(item.id));
    if (!prev) {
      map.set(String(item.id), item);
    } else {
      const merged = { ...prev, ...item };
      for (const [field, side] of [
        ["photoIn", "in"],
        ["photoOut", "out"],
        ["izinPhoto", "izin"],
      ] as const) {
        const key = `${item.id}:${side}`;
        if (
          deletedPhotoKeys.has(key) ||
          item[`_photo${side[0].toUpperCase()}${side.slice(1)}Deleted`]
        ) {
          merged[field] = "";
        } else {
          const pStr = typeof prev[field] === "string" ? prev[field] : "";
          const nStr = typeof item[field] === "string" ? item[field] : "";
          merged[field] = nStr.length >= pStr.length ? nStr || pStr : pStr;
        }
      }
      map.set(String(item.id), merged);
    }
  }
  return Array.from(map.values());
}

export async function getUnifiedUpdatedAt(): Promise<number> {
  await ensureUnifiedTursoSchema();
  const res = await tursoPipeline([
    { sql: "SELECT updated_at FROM app_state WHERE id = ?", args: ["main"] },
  ]);
  const row = res[0]?.response?.result?.rows?.[0];
  return row ? Number(row[0]?.value || 0) : 0;
}

export async function readUnifiedState(): Promise<{ state: UnifiedState | null; updatedAt: number }> {
  await ensureUnifiedTursoSchema();
  const res = await tursoPipeline([
    { sql: "SELECT data, updated_at FROM app_state WHERE id = ?", args: ["main"] },
  ]);
  const row = res[0]?.response?.result?.rows?.[0];
  if (!row) {
    return { state: null, updatedAt: 0 };
  }
  const rawData = String(row[0]?.value || "{}");
  const updatedAt = Number(row[1]?.value || Date.now());
  let parsed: any = {};
  try {
    parsed = JSON.parse(rawData);
  } catch (_) {}
  if (!parsed || typeof parsed !== "object" || Object.keys(parsed).length === 0) {
    return { state: null, updatedAt };
  }
  return { state: normalizeBaseState(parsed), updatedAt };
}

export async function writeUnifiedState(
  incomingRaw: any,
  options?: { forceReplace?: boolean }
): Promise<{ state: UnifiedState; updatedAt: number }> {
  await ensureUnifiedTursoSchema();
  const existing = await readUnifiedState();
  const current = existing.state || normalizeBaseState({});
  const incoming = normalizeBaseState(incomingRaw);

  const deletedRecs = new Set<string>([
    ...current.deletedRecordIds,
    ...incoming.deletedRecordIds,
  ]);
  const deletedLates = new Set<string>([
    ...current.deletedLateAlertIds,
    ...incoming.deletedLateAlertIds,
  ]);
  const deletedPhotos = new Set<string>([
    ...current.deletedPhotoKeys,
    ...incoming.deletedPhotoKeys,
  ]);

  const mergedSettings = {
    ...current.settings,
    ...incoming.settings,
    adminPin: "252325",
    cooldownHours: 0,
    systemMasterLock: false,
  };

  const finalState: UnifiedState = options?.forceReplace
    ? {
        ...incoming,
        settings: mergedSettings,
        records: incoming.records.filter((r: any) => r?.id && !deletedRecs.has(String(r.id))),
        lateAlerts: incoming.lateAlerts.filter((a: any) => a?.id && !deletedLates.has(String(a.id))),
        deletedRecordIds: Array.from(deletedRecs).slice(-1000),
        deletedLateAlertIds: Array.from(deletedLates).slice(-1000),
        deletedPhotoKeys: Array.from(deletedPhotos).slice(-1000),
      }
    : {
        ...current,
        ...incoming,
        employees: incoming.employees.length > 0 ? incoming.employees : current.employees,
        settings: mergedSettings,
        records: mergeArrayItems(current.records, incoming.records, deletedRecs, deletedPhotos),
        lateAlerts: mergeArrayItems(
          current.lateAlerts,
          incoming.lateAlerts,
          deletedLates,
          deletedPhotos
        ),
        departureBoards:
          incoming.departureBoardsUpdatedAt >= current.departureBoardsUpdatedAt
            ? incoming.departureBoards.length > 0
              ? incoming.departureBoards
              : current.departureBoards
            : current.departureBoards,
        departureBoardsUpdatedAt: Math.max(
          current.departureBoardsUpdatedAt,
          incoming.departureBoardsUpdatedAt
        ),
        deletedRecordIds: Array.from(deletedRecs).slice(-1000),
        deletedLateAlertIds: Array.from(deletedLates).slice(-1000),
        deletedPhotoKeys: Array.from(deletedPhotos).slice(-1000),
      };

  const now = Date.now();
  const serialized = JSON.stringify(finalState);
  const extraColsSql = _extraNotNullCols.map((c) => `, ${c.name}`).join("");
  const extraValsSql = _extraNotNullCols.map(() => ", ?").join("");
  const extraUpdSql = _extraNotNullCols.map((c) => `, ${c.name} = excluded.${c.name}`).join("");
  const extraArgs = _extraNotNullCols.map((c) => (c.isInt ? now : serialized));

  await tursoPipeline([
    {
      sql: `INSERT INTO app_state (id, data, updated_at${extraColsSql}) VALUES (?, ?, ?${extraValsSql})
            ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at${extraUpdSql}`,
      args: ["main", serialized, now, ...extraArgs],
    },
  ]);

  return { state: finalState, updatedAt: now };
}

export async function checkTursoHealth() {
  const start = Date.now();
  try {
    const { configured } = getTursoConfig();
    if (!configured) {
      return {
        ok: false,
        configured: false,
        error: "TURSO_DATABASE_URL atau TURSO_AUTH_TOKEN belum diisi.",
      };
    }
    const { state, updatedAt } = await readUnifiedState();
    return {
      ok: true,
      configured: true,
      unified: true,
      latencyMs: Date.now() - start,
      recordCount: state?.records?.length || 0,
      employeeCount: state?.employees?.length || 0,
      updatedAt,
    };
  } catch (err: any) {
    return {
      ok: false,
      configured: true,
      latencyMs: Date.now() - start,
      error: err?.message || "Koneksi Turso gagal",
    };
  }
}
