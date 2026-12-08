import { createClient } from "@libsql/client/web";

export const DEFAULT_SERVER_CODE = "MFR-V2-2026";

function getClient() {
  const url = String(process.env.TURSO_DATABASE_URL || "").trim().replace(/^libsql:\/\//i, "https://");
  const authToken = String(process.env.TURSO_AUTH_TOKEN || "").trim();
  if (!url || !authToken) throw new Error("TURSO_DATABASE_URL / TURSO_AUTH_TOKEN belum diatur");
  return createClient({ url, authToken });
}

let _schemaBooted = false;

export async function purgeLegacyTursoTables(client: any) {
  const legacyTables = [
    "app_state",
    "kv_store",
    "eternal_vault",
    "absensi_state",
    "attendance_state",
    "unified_state",
    "sync_state",
  ];
  for (const tbl of legacyTables) {
    try {
      await client.execute(`DROP TABLE IF EXISTS ${tbl}`);
    } catch (_) {}
  }
}

export async function ensureV2Schema() {
  const client = getClient();
  if (!_schemaBooted) {
    await purgeLegacyTursoTables(client);
    await client.execute(`
      CREATE TABLE IF NOT EXISTS mfr_server_v2 (
        id TEXT PRIMARY KEY,
        server_code TEXT NOT NULL,
        state_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `);
    await client.execute(`
      CREATE TABLE IF NOT EXISTS mfr_records_v2 (
        id TEXT PRIMARY KEY,
        server_code TEXT NOT NULL,
        emp_id TEXT NOT NULL,
        emp_name TEXT NOT NULL,
        date_key TEXT NOT NULL,
        record_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `);
    _schemaBooted = true;
  }
  return client;
}

export function normalizeBaseState(raw: any) {
  const s = raw && typeof raw === "object" ? raw : {};
  return {
    employees: Array.isArray(s.employees) ? s.employees : [],
    records: Array.isArray(s.records) ? s.records : [],
    lateAlerts: Array.isArray(s.lateAlerts) ? s.lateAlerts : [],
    departureBoards: Array.isArray(s.departureBoards) ? s.departureBoards : [],
    departureBoardsUpdatedAt: Number(s.departureBoardsUpdatedAt || 0),
    deletedRecordIds: Array.isArray(s.deletedRecordIds) ? s.deletedRecordIds : [],
    deletedPhotoKeys: Array.isArray(s.deletedPhotoKeys) ? s.deletedPhotoKeys : [],
    purgedPhotoUrls: Array.isArray(s.purgedPhotoUrls) ? s.purgedPhotoUrls : [],
    settings: {
      adminPin: "252325",
      cooldownHours: 0,
      systemMasterLock: false,
      ...(s.settings && typeof s.settings === "object" ? s.settings : {}),
    },
  };
}

export function ensureRecordIdentity(raw: any) {
  if (!raw || typeof raw !== "object") return null;
  const empId = String(raw.empId || raw.employeeId || raw.nik || "").trim();
  const empName = String(raw.empName || raw.name || raw.nama || "").trim();
  const wibDate = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  const dateKey = String(raw.dateKey || raw.date || raw.tanggal || wibDate).trim();
  if (!raw.id && !empId && !empName) return null;
  const safeEmp = empId || empName.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const id = String(raw.id || `rec_${safeEmp}_${dateKey}`).trim();
  return {
    ...raw,
    id,
    empId: empId || safeEmp,
    empName: empName || raw.empName || "Karyawan",
    dateKey,
    timestamp: Number(raw.timestamp || raw.updatedAt || Date.now()),
    updatedAt: Date.now(),
  };
}

export async function getUnifiedUpdatedAt(): Promise<number> {
  const client = await ensureV2Schema();
  const res = await client.execute("SELECT updated_at FROM mfr_server_v2 WHERE id = 'primary' LIMIT 1");
  return Number(res.rows?.[0]?.updated_at || 0);
}

export async function getActiveServerCode(): Promise<string> {
  const client = await ensureV2Schema();
  const res = await client.execute("SELECT server_code FROM mfr_server_v2 WHERE id = 'primary' LIMIT 1");
  return String(res.rows?.[0]?.server_code || DEFAULT_SERVER_CODE);
}

export async function readUnifiedState(options?: { lightMode?: boolean }) {
  const client = await ensureV2Schema();
  const headRes = await client.execute("SELECT server_code, state_json, updated_at FROM mfr_server_v2 WHERE id = 'primary' LIMIT 1");
  const row = headRes.rows?.[0];
  const serverCode = String(row?.server_code || DEFAULT_SERVER_CODE);
  let base = normalizeBaseState(row?.state_json ? JSON.parse(String(row.state_json)) : {});
  let updatedAt = Number(row?.updated_at || 0);

  if (!row) {
    updatedAt = Date.now();
    await client.execute({
      sql: "INSERT OR REPLACE INTO mfr_server_v2 (id, server_code, state_json, updated_at) VALUES ('primary', ?, ?, ?)",
      args: [serverCode, JSON.stringify(base), updatedAt],
    });
  }

  // Hapus permanen baris record yang bukan milik kode server aktif
  await client.execute({
    sql: "DELETE FROM mfr_records_v2 WHERE server_code != ?",
    args: [serverCode],
  });

  const recRes = await client.execute({
    sql: "SELECT record_json, updated_at FROM mfr_records_v2 WHERE server_code = ? ORDER BY updated_at DESC LIMIT ?",
    args: [serverCode, options?.lightMode ? 300 : 1500],
  });

  const delRecSet = new Set<string>(base.deletedRecordIds.map(String));
  const delPhotoSet = new Set<string>(base.deletedPhotoKeys.map(String));
  const purgedUrlSet = new Set<string>(base.purgedPhotoUrls.map(String));
  const recMap = new Map<string, any>();

  for (const r of base.records) {
    if (r?.id && !delRecSet.has(String(r.id))) recMap.set(String(r.id), r);
  }
  for (const dbRow of recRes.rows || []) {
    try {
      const parsed = JSON.parse(String(dbRow.record_json || "{}"));
      if (!parsed?.id || delRecSet.has(String(parsed.id))) continue;
      const prev = recMap.get(String(parsed.id));
      const merged = prev ? { ...prev, ...parsed } : parsed;
      for (const [f, s] of [["photoIn", "in"], ["photoOut", "out"], ["izinPhoto", "izin"]] as const) {
        const v = String(merged[f] || "");
        if (delPhotoSet.has(`${merged.id}:${s}`) || (v && purgedUrlSet.has(v))) {
          merged[f] = "";
          merged[`${f}FileId`] = "";
        }
      }
      recMap.set(String(merged.id), merged);
      updatedAt = Math.max(updatedAt, Number(dbRow.updated_at || 0));
    } catch (_) {}
  }

  const allRecords = Array.from(recMap.values()).sort(
    (a: any, b: any) => Number(b.timestamp || b.updatedAt || 0) - Number(a.timestamp || a.updatedAt || 0)
  );

  base = {
    ...base,
    records: options?.lightMode ? allRecords.slice(0, 250) : allRecords,
  };

  return { state: base, updatedAt, serverCode };
}

export async function writeUnifiedState(
  incoming: any,
  options?: { actorRole?: "admin" | "karyawan"; forceNewServerCode?: string }
) {
  const client = await ensureV2Schema();
  const current = await readUnifiedState({ lightMode: false });
  const role = options?.actorRole || "karyawan";
  const serverCode = options?.forceNewServerCode || current.serverCode || DEFAULT_SERVER_CODE;
  const now = Date.now();

  if (options?.forceNewServerCode) {
    await purgeLegacyTursoTables(client);
    await client.execute("DELETE FROM mfr_records_v2");
    const fresh = normalizeBaseState({
      employees: incoming?.employees || current.state.employees,
      settings: { ...(current.state.settings || {}), ...(incoming?.settings || {}), cooldownHours: 0 },
    });
    await client.execute({
      sql: "INSERT OR REPLACE INTO mfr_server_v2 (id, server_code, state_json, updated_at) VALUES ('primary', ?, ?, ?)",
      args: [serverCode, JSON.stringify(fresh), now],
    });
    return { state: fresh, updatedAt: now, serverCode };
  }

  const inc = incoming && typeof incoming === "object" ? incoming : {};
  const delRecSet = new Set<string>(current.state.deletedRecordIds.map(String));
  const delPhotoSet = new Set<string>(current.state.deletedPhotoKeys.map(String));
  const purgedUrlSet = new Set<string>(current.state.purgedPhotoUrls.map(String));

  if (role === "admin") {
    for (const id of inc.deletedRecordIds || []) delRecSet.add(String(id));
    for (const k of inc.deletedPhotoKeys || []) delPhotoSet.add(String(k));
    for (const u of inc.purgedPhotoUrls || []) purgedUrlSet.add(String(u));
    for (const delId of Array.from(delRecSet)) {
      await client.execute({ sql: "DELETE FROM mfr_records_v2 WHERE id = ?", args: [delId] });
    }
  }

  const incomingRecords = Array.isArray(inc.records) ? inc.records : [];
  for (const rawRec of incomingRecords) {
    const rec = ensureRecordIdentity(rawRec);
    if (!rec || delRecSet.has(rec.id)) continue;
    const oldRec = current.state.records.find((x: any) => String(x.id) === rec.id);
    const merged = oldRec
      ? {
          ...oldRec,
          ...rec,
          timeIn: rec.timeIn || oldRec.timeIn || "",
          timeOut: rec.timeOut || oldRec.timeOut || "",
          photoIn: rec.photoIn || oldRec.photoIn || "",
          photoOut: rec.photoOut || oldRec.photoOut || "",
        }
      : rec;

    for (const [f, s] of [["photoIn", "in"], ["photoOut", "out"], ["izinPhoto", "izin"]] as const) {
      const v = String(merged[f] || "");
      if (delPhotoSet.has(`${merged.id}:${s}`) || (v && purgedUrlSet.has(v))) {
        merged[f] = "";
        merged[`${f}FileId`] = "";
      }
    }

    await client.execute({
      sql: `INSERT INTO mfr_records_v2 (id, server_code, emp_id, emp_name, date_key, record_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              server_code = excluded.server_code,
              emp_id = excluded.emp_id,
              emp_name = excluded.emp_name,
              date_key = excluded.date_key,
              record_json = excluded.record_json,
              updated_at = excluded.updated_at`,
      args: [merged.id, serverCode, merged.empId, merged.empName, merged.dateKey, JSON.stringify(merged), now],
    });
  }

  const nextMaster = normalizeBaseState({
    employees: role === "admin" && Array.isArray(inc.employees) && inc.employees.length > 0 ? inc.employees : current.state.employees,
    settings: role === "admin" && inc.settings ? { ...current.state.settings, ...inc.settings, cooldownHours: 0 } : current.state.settings,
    departureBoards: role === "admin" && Array.isArray(inc.departureBoards) ? inc.departureBoards : current.state.departureBoards,
    departureBoardsUpdatedAt: role === "admin" ? Math.max(current.state.departureBoardsUpdatedAt, Number(inc.departureBoardsUpdatedAt || 0)) : current.state.departureBoardsUpdatedAt,
    deletedRecordIds: Array.from(delRecSet),
    deletedPhotoKeys: Array.from(delPhotoSet),
    purgedPhotoUrls: Array.from(purgedUrlSet),
    records: [],
  });

  await client.execute({
    sql: "INSERT OR REPLACE INTO mfr_server_v2 (id, server_code, state_json, updated_at) VALUES ('primary', ?, ?, ?)",
    args: [serverCode, JSON.stringify(nextMaster), now],
  });

  return await readUnifiedState({ lightMode: false });
}
