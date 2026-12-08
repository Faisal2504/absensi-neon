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
  purgedPhotoUrls: string[];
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
    {
      sql: `CREATE TABLE IF NOT EXISTS admin_master_vault (
        vault_id TEXT PRIMARY KEY,
        data TEXT NOT NULL DEFAULT '{}',
        record_count INTEGER NOT NULL DEFAULT 0,
        employee_count INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL DEFAULT 0
      )`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS photo_registry (
        photo_key TEXT PRIMARY KEY,
        record_id TEXT NOT NULL,
        side TEXT NOT NULL,
        emp_id TEXT NOT NULL DEFAULT '',
        emp_name TEXT NOT NULL DEFAULT '',
        date_key TEXT NOT NULL DEFAULT '',
        photo_url TEXT NOT NULL,
        file_id TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL DEFAULT 0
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

function scrubDeletedPhotosFromItems(
  items: any[],
  deletedIds: Set<string>,
  deletedPhotoKeys: Set<string>,
  purgedUrls: Set<string>,
  photoMap?: Map<string, { url: string; fileId: string }>
): any[] {
  const out: any[] = [];
  for (const rawItem of Array.isArray(items) ? items : []) {
    if (!rawItem || !rawItem.id) continue;
    const idStr = String(rawItem.id);
    if (deletedIds.has(idStr)) continue;

    const item = { ...rawItem };
    for (const [field, side] of [
      ["photoIn", "in"],
      ["photoOut", "out"],
      ["izinPhoto", "izin"],
    ] as const) {
      const key = `${idStr}:${side}`;
      const val = typeof item[field] === "string" ? item[field] : "";
      if (deletedPhotoKeys.has(key) || (val && purgedUrls.has(val))) {
        item[field] = "";
        item[`${field}FileId`] = "";
      } else if (!val && photoMap && photoMap.has(key)) {
        // Pulihkan otomatis tautan foto asli dari photo_registry jika terlepas saat pembaruan kode
        const saved = photoMap.get(key)!;
        if (saved.url && !purgedUrls.has(saved.url)) {
          item[field] = saved.url;
          if (saved.fileId) item[`${field}FileId`] = saved.fileId;
        }
      }
    }
    out.push(item);
  }
  return out;
}

export function normalizeBaseState(
  raw: any,
  photoMap?: Map<string, { url: string; fileId: string }>
): UnifiedState {
  const obj = raw && typeof raw === "object" ? raw : {};
  const deletedRecordIds = Array.isArray(obj.deletedRecordIds)
    ? obj.deletedRecordIds.map(String)
    : [];
  const deletedLateAlertIds = Array.isArray(obj.deletedLateAlertIds)
    ? obj.deletedLateAlertIds.map(String)
    : [];
  const deletedPhotoKeys = Array.isArray(obj.deletedPhotoKeys)
    ? obj.deletedPhotoKeys.map(String)
    : [];
  const purgedPhotoUrls = Array.isArray(obj.purgedPhotoUrls)
    ? obj.purgedPhotoUrls.map(String)
    : [];

  const delRecSet = new Set<string>(deletedRecordIds);
  const delLateSet = new Set<string>(deletedLateAlertIds);
  const delPhotoSet = new Set<string>(deletedPhotoKeys);
  const purgedUrlSet = new Set<string>(purgedPhotoUrls);

  return {
    ...obj,
    employees: Array.isArray(obj.employees) ? obj.employees : [],
    records: scrubDeletedPhotosFromItems(obj.records, delRecSet, delPhotoSet, purgedUrlSet, photoMap),
    lateAlerts: scrubDeletedPhotosFromItems(
      obj.lateAlerts,
      delLateSet,
      delPhotoSet,
      purgedUrlSet,
      photoMap
    ),
    departureBoards: Array.isArray(obj.departureBoards) ? obj.departureBoards : [],
    departureBoardsUpdatedAt: Number(obj.departureBoardsUpdatedAt) || 0,
    settings: {
      ...(obj.settings && typeof obj.settings === "object" ? obj.settings : {}),
      adminPin: "252325",
      cooldownHours: 0,
      systemMasterLock: false,
    },
    deletedRecordIds: deletedRecordIds.slice(-2000),
    deletedLateAlertIds: deletedLateAlertIds.slice(-2000),
    deletedPhotoKeys: deletedPhotoKeys.slice(-3000),
    purgedPhotoUrls: purgedPhotoUrls.slice(-3000),
  };
}

function mergeArrayItems(
  baseArr: any[],
  inArr: any[],
  deletedIds: Set<string>,
  deletedPhotoKeys: Set<string>,
  purgedUrls: Set<string>
): any[] {
  const map = new Map<string, any>();
  for (const item of scrubDeletedPhotosFromItems(baseArr, deletedIds, deletedPhotoKeys, purgedUrls)) {
    map.set(String(item.id), item);
  }
  for (const item of Array.isArray(inArr) ? inArr : []) {
    if (!item?.id) continue;
    const idStr = String(item.id);
    if (deletedIds.has(idStr)) continue;

    const prev = map.get(idStr);
    const merged = prev ? { ...prev, ...item } : { ...item };

    for (const [field, side] of [
      ["photoIn", "in"],
      ["photoOut", "out"],
      ["izinPhoto", "izin"],
    ] as const) {
      const key = `${idStr}:${side}`;
      const pStr = prev && typeof prev[field] === "string" ? prev[field] : "";
      const nStr = typeof item[field] === "string" ? item[field] : "";
      const explicitDel = Boolean(
        deletedPhotoKeys.has(key) ||
          item[`_photo${side[0].toUpperCase()}${side.slice(1)}Deleted`] ||
          (nStr && purgedUrls.has(nStr)) ||
          (pStr && purgedUrls.has(pStr))
      );

      if (explicitDel) {
        merged[field] = "";
        merged[`${field}FileId`] = "";
      } else {
        const nIsUrl = nStr.startsWith("http://") || nStr.startsWith("https://");
        const pIsUrl = pStr.startsWith("http://") || pStr.startsWith("https://");
        if (nIsUrl) {
          merged[field] = nStr;
        } else if (pIsUrl) {
          merged[field] = pStr;
        } else {
          merged[field] = nStr.length >= pStr.length ? nStr || pStr : pStr;
        }
      }
    }
    map.set(idStr, merged);
  }
  return Array.from(map.values());
}

async function loadPhotoRegistryMap(): Promise> {
  const map = new Map<string, { url: string; fileId: string }>();
  try {
    const res = await tursoPipeline([
      { sql: "SELECT photo_key, photo_url, file_id FROM photo_registry" },
    ]);
    const rows = res[0]?.response?.result?.rows || [];
    for (const r of rows) {
      const k = String(r[0]?.value || "");
      const url = String(r[1]?.value || "");
      const fileId = String(r[2]?.value || "");
      if (k && url) map.set(k, { url, fileId });
    }
  } catch (_) {}
  return map;
}

export async function getUnifiedUpdatedAt(): Promise<number> {
  await ensureUnifiedTursoSchema();
  const res = await tursoPipeline([
    { sql: "SELECT updated_at FROM app_state WHERE id = ?", args: ["main"] },
  ]);
  const row = res[0]?.response?.result?.rows?.[0];
  return row ? Number(row[0]?.value || 0) : 0;
}

export async function readUnifiedState(options?: {
  lightMode?: boolean;
}): Promise<{ state: UnifiedState; updatedAt: number }> {
  await ensureUnifiedTursoSchema();

  const [mainRes, vaultRes, photoMap] = await Promise.all([
    tursoPipeline([{ sql: "SELECT data, updated_at FROM app_state WHERE id = ?", args: ["main"] }]),
    tursoPipeline([
      {
        sql: "SELECT data, record_count, employee_count, updated_at FROM admin_master_vault WHERE vault_id = ?",
        args: ["eternal_vault"],
      },
    ]),
    loadPhotoRegistryMap(),
  ]);

  const mainRow = mainRes[0]?.response?.result?.rows?.[0];
  const vaultRow = vaultRes[0]?.response?.result?.rows?.[0];

  let mainParsed: any = {};
  if (mainRow?.[0]?.value) {
    try {
      mainParsed = JSON.parse(String(mainRow[0].value));
    } catch (_) {}
  }

  let vaultParsed: any = {};
  if (vaultRow?.[0]?.value) {
    try {
      vaultParsed = JSON.parse(String(vaultRow[0].value));
    } catch (_) {}
  }

  // Self-healing: Jika app_state ter-reset/kosong namun admin_master_vault masih punya data, pulihkan otomatis!
  const mainRecCount = Array.isArray(mainParsed.records) ? mainParsed.records.length : 0;
  const vaultRecCount = Array.isArray(vaultParsed.records) ? vaultParsed.records.length : 0;
  const mainEmpCount = Array.isArray(mainParsed.employees) ? mainParsed.employees.length : 0;
  const vaultEmpCount = Array.isArray(vaultParsed.employees) ? vaultParsed.employees.length : 0;

  let sourceObj = mainParsed;
  let updatedAt = mainRow ? Number(mainRow[1]?.value || 0) : 0;

  if ((mainRecCount === 0 && vaultRecCount > 0) || (mainEmpCount === 0 && vaultEmpCount > 0)) {
    sourceObj = {
      ...vaultParsed,
      ...mainParsed,
      employees: mainEmpCount > 0 ? mainParsed.employees : vaultParsed.employees || [],
      records: mainRecCount > 0 ? mainParsed.records : vaultParsed.records || [],
      lateAlerts:
        Array.isArray(mainParsed.lateAlerts) && mainParsed.lateAlerts.length > 0
          ? mainParsed.lateAlerts
          : vaultParsed.lateAlerts || [],
    };
    updatedAt = Math.max(updatedAt, vaultRow ? Number(vaultRow[3]?.value || 0) : 0);
  }

  const normalized = normalizeBaseState(sourceObj, photoMap);

  // Mode super ringan untuk perangkat Karyawan (hanya kirim catatan 4 hari terakhir agar HP super cepat)
  if (options?.lightMode) {
    const cutoffMs = Date.now() - 4 * 24 * 60 * 60 * 1000;
    const recentRecords = normalized.records.filter((r: any) => {
      const ts = Number(r?.timestamp || r?.updatedAt || 0);
      if (ts > 0) return ts >= cutoffMs;
      if (typeof r?.dateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.dateKey)) {
        const dMs = Date.parse(r.dateKey + "T00:00:00Z");
        return !Number.isNaN(dMs) ? dMs >= cutoffMs : true;
      }
      return true;
    });
    return {
      state: {
        ...normalized,
        records: recentRecords,
        lateAlerts: normalized.lateAlerts.slice(-30),
      },
      updatedAt,
    };
  }

  return { state: normalized, updatedAt };
}

export async function writeUnifiedState(
  incomingRaw: any,
  options?: { forceReplace?: boolean; actorRole?: "admin" | "karyawan" }
): Promise<{ state: UnifiedState; updatedAt: number }> {
  await ensureUnifiedTursoSchema();
  const existing = await readUnifiedState();
  const current = existing.state;
  const incoming = normalizeBaseState(incomingRaw);
  const isKaryawanActor = options?.actorRole === "karyawan";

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
  const purgedUrls = new Set<string>([
    ...current.purgedPhotoUrls,
    ...incoming.purgedPhotoUrls,
  ]);

  // Otoritas Master Admin: Karyawan TIDAK boleh mengubah pengaturan sistem maupun menghapus/mengubah daftar karyawan utama
  const mergedSettings = isKaryawanActor
    ? {
        ...current.settings,
        adminPin: "252325",
        cooldownHours: 0,
        systemMasterLock: false,
      }
    : {
        ...current.settings,
        ...incoming.settings,
        adminPin: "252325",
        cooldownHours: 0,
        systemMasterLock: false,
      };

  const mergedEmployees = isKaryawanActor
    ? current.employees.length > 0
      ? current.employees
      : incoming.employees
    : incoming.employees.length > 0
    ? incoming.employees
    : current.employees;

  const finalState: UnifiedState =
    options?.forceReplace && !isKaryawanActor
      ? normalizeBaseState({
          ...incoming,
          employees: mergedEmployees,
          settings: mergedSettings,
          deletedRecordIds: Array.from(deletedRecs),
          deletedLateAlertIds: Array.from(deletedLates),
          deletedPhotoKeys: Array.from(deletedPhotos),
          purgedPhotoUrls: Array.from(purgedUrls),
        })
      : normalizeBaseState({
          ...current,
          ...(isKaryawanActor ? {} : incoming),
          employees: mergedEmployees,
          settings: mergedSettings,
          records: mergeArrayItems(
            current.records,
            incoming.records,
            deletedRecs,
            deletedPhotos,
            purgedUrls
          ),
          lateAlerts: mergeArrayItems(
            current.lateAlerts,
            incoming.lateAlerts,
            deletedLates,
            deletedPhotos,
            purgedUrls
          ),
          departureBoards: isKaryawanActor
            ? current.departureBoards
            : incoming.departureBoardsUpdatedAt >= current.departureBoardsUpdatedAt
            ? incoming.departureBoards.length > 0
              ? incoming.departureBoards
              : current.departureBoards
            : current.departureBoards,
          departureBoardsUpdatedAt: Math.max(
            current.departureBoardsUpdatedAt,
            incoming.departureBoardsUpdatedAt
          ),
          deletedRecordIds: Array.from(deletedRecs),
          deletedLateAlertIds: Array.from(deletedLates),
          deletedPhotoKeys: Array.from(deletedPhotos),
          purgedPhotoUrls: Array.from(purgedUrls),
        });

  const now = Date.now();
  const serialized = JSON.stringify(finalState);
  const extraColsSql = _extraNotNullCols.map((c) => `, ${c.name}`).join("");
  const extraValsSql = _extraNotNullCols.map(() => ", ?").join("");
  const extraUpdSql = _extraNotNullCols.map((c) => `, ${c.name} = excluded.${c.name}`).join("");
  const extraArgs = _extraNotNullCols.map((c) => (c.isInt ? now : serialized));

  const statements: Array<{ sql: string; args?: unknown[] }> = [
    {
      sql: `INSERT INTO app_state (id, data, updated_at${extraColsSql}) VALUES (?, ?, ?${extraValsSql})
            ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at${extraUpdSql}`,
      args: ["main", serialized, now, ...extraArgs],
    },
  ];

  // Simpan juga ke Ruang Abadi Admin (admin_master_vault) selama data tidak kosong
  if (finalState.records.length > 0 || finalState.employees.length > 0) {
    statements.push({
      sql: `INSERT INTO admin_master_vault (vault_id, data, record_count, employee_count, updated_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(vault_id) DO UPDATE SET
              data = excluded.data,
              record_count = excluded.record_count,
              employee_count = excluded.employee_count,
              updated_at = excluded.updated_at`,
      args: [
        "eternal_vault",
        serialized,
        finalState.records.length,
        finalState.employees.length,
        now,
      ],
    });
  }

  // Daftarkan setiap foto ImageKit baru ke buku induk photo_registry agar tidak pernah hilang saat pembaruan koding
  for (const r of incoming.records) {
    if (!r?.id || deletedRecs.has(String(r.id))) continue;
    for (const [field, side] of [
      ["photoIn", "in"],
      ["photoOut", "out"],
      ["izinPhoto", "izin"],
    ] as const) {
      const pKey = `${r.id}:${side}`;
      const pUrl = typeof r[field] === "string" ? r[field].trim() : "";
      const fId = typeof r[`${field}FileId`] === "string" ? r[`${field}FileId`].trim() : "";
      if (
        pUrl &&
        (pUrl.startsWith("http://") || pUrl.startsWith("https://")) &&
        !deletedPhotos.has(pKey) &&
        !purgedUrls.has(pUrl)
      ) {
        statements.push({
          sql: `INSERT INTO photo_registry (photo_key, record_id, side, emp_id, emp_name, date_key, photo_url, file_id, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(photo_key) DO UPDATE SET
                  photo_url = excluded.photo_url,
                  file_id = CASE WHEN excluded.file_id != '' THEN excluded.file_id ELSE photo_registry.file_id END`,
          args: [
            pKey,
            String(r.id),
            side,
            String(r.empId || ""),
            String(r.empName || ""),
            String(r.dateKey || ""),
            pUrl,
            fId,
            now,
          ],
        });
      }
    }
  }

  await tursoPipeline(statements);
  return { state: finalState, updatedAt: now };
}

export async function purgePhotoEverywhereInTurso(params: {
  recordId?: string;
  side?: string;
  photoUrl?: string;
  deleteWholeRecord?: boolean;
}) {
  await ensureUnifiedTursoSchema();
  const { state: current } = await readUnifiedState();
  const recId = String(params.recordId || "").trim();
  const side = String(params.side || "").trim();
  const photoUrl = String(params.photoUrl || "").trim();

  const nextDeletedRecs = new Set<string>(current.deletedRecordIds);
  const nextDeletedPhotos = new Set<string>(current.deletedPhotoKeys);
  const nextPurgedUrls = new Set<string>(current.purgedPhotoUrls);

  const registryDeletes: Array<{ sql: string; args?: unknown[] }> = [];

  if (recId && params.deleteWholeRecord) {
    nextDeletedRecs.add(recId);
    nextDeletedPhotos.add(`${recId}:in`);
    nextDeletedPhotos.add(`${recId}:out`);
    nextDeletedPhotos.add(`${recId}:izin`);
    registryDeletes.push({ sql: "DELETE FROM photo_registry WHERE record_id = ?", args: [recId] });
  } else if (recId && side) {
    nextDeletedPhotos.add(`${recId}:${side}`);
    registryDeletes.push({
      sql: "DELETE FROM photo_registry WHERE photo_key = ?",
      args: [`${recId}:${side}`],
    });
  } else if (recId) {
    nextDeletedPhotos.add(`${recId}:in`);
    nextDeletedPhotos.add(`${recId}:out`);
    nextDeletedPhotos.add(`${recId}:izin`);
    registryDeletes.push({ sql: "DELETE FROM photo_registry WHERE record_id = ?", args: [recId] });
  }

  if (photoUrl && !photoUrl.startsWith("data:image/")) {
    nextPurgedUrls.add(photoUrl);
    registryDeletes.push({
      sql: "DELETE FROM photo_registry WHERE photo_url = ?",
      args: [photoUrl],
    });
  }

  if (registryDeletes.length > 0) {
    await tursoPipeline(registryDeletes).catch(() => {});
  }

  return await writeUnifiedState(
    {
      deletedRecordIds: Array.from(nextDeletedRecs),
      deletedPhotoKeys: Array.from(nextDeletedPhotos),
      purgedPhotoUrls: Array.from(nextPurgedUrls),
    },
    { actorRole: "admin" }
  );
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
      vaultProtected: true,
      latencyMs: Date.now() - start,
      recordCount: state.records.length,
      employeeCount: state.employees.length,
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
