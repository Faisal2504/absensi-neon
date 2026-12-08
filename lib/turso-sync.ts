import { createClient } from "@libsql/client/web";

function createAutoMigrateClient(cfg: any) {
  const cleanCfg = {
    ...cfg,
    url: String(cfg?.url || "").trim().replace(/^["']|["']$/g, ""),
    authToken: String(cfg?.authToken || "").trim().replace(/^["']|["']$/g, ""),
  };
  const raw = createClient(cleanCfg);
  let schemaPromise: Promise<void> | null = null;

  const ensureSchema = () => {
    if (!schemaPromise) {
      schemaPromise = (async () => {
        try {
          await raw.execute(`CREATE TABLE IF NOT EXISTS app_state (
            id TEXT PRIMARY KEY,
            data TEXT NOT NULL DEFAULT '{}',
            updated_at INTEGER NOT NULL DEFAULT 0
          )`);
          const info = await raw.execute(`PRAGMA table_info(app_state)`);
          const cols = (info.rows || []).map((r: any) =>
            String(r.name ?? r[1] ?? "").toLowerCase()
          );
          if (!cols.includes("data")) {
            await raw.execute(`ALTER TABLE app_state ADD COLUMN data TEXT NOT NULL DEFAULT '{}'`);
            const oldCol = ["state_json", "payload", "state", "json", "value", "content"].find(
              (c) => cols.includes(c)
            );
            if (oldCol) {
              await raw.execute(
                `UPDATE app_state SET data = ${oldCol} WHERE ${oldCol} IS NOT NULL AND ${oldCol} != ''`
              );
            }
          }
          if (!cols.includes("updated_at")) {
            await raw.execute(`ALTER TABLE app_state ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0`);
          }
        } catch (err) {
          schemaPromise = null;
        }
      })();
    }
    return schemaPromise;
  };

  const origExec = raw.execute.bind(raw);
  (raw as any).execute = async (...args: any[]) => {
    await ensureSchema();
    return (origExec as any)(...args);
  };
  if (typeof (raw as any).batch === "function") {
    const origBatch = (raw as any).batch.bind(raw);
    (raw as any).batch = async (...args: any[]) => {
      await ensureSchema();
      return origBatch(...args);
    };
  }
  return raw;
}

import { getSessionFromRequest, type AuthSession } from "./auth-session";

type LegacyKv = {
  get(key: string): Promise<string | null>;
};

export type TursoSyncEnv = {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  AUTH_SESSION_SECRET?: string;
  // Hanya dibaca satu kali jika Turso belum memiliki row primary.
  // Data KV lama tidak dihapus atau ditulis ulang.
  ABSENSI_KV?: LegacyKv;
};

type StateObject = Record<string, any>;

const HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
  Pragma: "no-cache",
  Expires: "0",
};

function mergeById(serverValue: unknown, clientValue: unknown): unknown[] {
  const serverItems = Array.isArray(serverValue) ? serverValue : [];
  const clientItems = Array.isArray(clientValue) ? clientValue : [];
  const keyed = new Map<string, Record<string, unknown>>();
  const unkeyed = new Map<string, unknown>();

  const add = (item: unknown, incoming: boolean) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      const key = JSON.stringify(item);
      if (key) unkeyed.set(key, item);
      return;
    }

    const record = item as Record<string, unknown>;
    if (record.id === undefined || record.id === null || String(record.id) === "") {
      const key = JSON.stringify(record);
      if (key) unkeyed.set(key, record);
      return;
    }

    const key = String(record.id);
    const existing = keyed.get(key);
    if (!existing) {
      keyed.set(key, record);
      return;
    }

    const existingTs = Number(existing.updatedAt || existing.timestamp || 0);
    const incomingTs = Number(record.updatedAt || record.timestamp || 0);
    if (incoming && incomingTs >= existingTs) {
      keyed.set(key, { ...existing, ...record });
    } else if (!incoming) {
      keyed.set(key, { ...record, ...existing });
    }
  };

  for (const item of serverItems) add(item, false);
  for (const item of clientItems) add(item, true);
  return [...keyed.values(), ...unkeyed.values()];
}

function smartMergeStates(serverState: StateObject, clientState: StateObject): StateObject {
  const merged: StateObject = { ...serverState, ...clientState };
  const arrayKeys = ["employees", "records", "lateAlerts", "departureBoards", "bugLogs"];

  for (const key of arrayKeys) {
    if (key in serverState || key in clientState) {
      merged[key] = mergeById(serverState[key], clientState[key]);
    }
  }

  if (serverState.settings && typeof serverState.settings === "object" &&
      clientState.settings && typeof clientState.settings === "object") {
    merged.settings = {
      ...(serverState.settings as StateObject),
      ...(clientState.settings as StateObject),
    };
  }

  if (Array.isArray(serverState.deletedRecordIds) || Array.isArray(clientState.deletedRecordIds)) {
    merged.deletedRecordIds = Array.from(new Set([
      ...(Array.isArray(serverState.deletedRecordIds) ? serverState.deletedRecordIds : []),
      ...(Array.isArray(clientState.deletedRecordIds) ? clientState.deletedRecordIds : []),
    ]));
  }

  return merged;
}

function publicState(state: StateObject): StateObject {
  const safe: StateObject = { ...state };
  if (Array.isArray(state.employees)) {
    safe.employees = state.employees.map((employee: StateObject) => {
      const copy = { ...employee };
      delete copy.pin;
      delete copy.pinCode;
      delete copy.password;
      delete copy.passcode;
      return copy;
    });
  }
  if (state.settings && typeof state.settings === "object") {
    safe.settings = { ...state.settings };
    delete safe.settings.adminPin;
    delete safe.settings.adminPassword;
  }
  return safe;
}

function isOwnEmployeeItem(item: any, session: AuthSession): boolean {
  return !!item && String(item.empId ?? item.id_karyawan ?? "") === String(session.empId ?? "");
}

export async function handleTursoSync(request: Request, env: TursoSyncEnv): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: HEADERS });
  }

  if (request.method !== "GET" && request.method !== "POST") {
    return Response.json({ ok: false, error: "Method not allowed" }, {
      status: 405,
      headers: HEADERS,
    });
  }

  const secret = env.AUTH_SESSION_SECRET?.trim();
  const session = secret && secret.length >= 32 ? await getSessionFromRequest(request, secret) : null;

  const url = env.TURSO_DATABASE_URL?.trim();
  const authToken = env.TURSO_AUTH_TOKEN?.trim();

  if (!url || !authToken) {
    return Response.json({
      ok: false,
      error: "TURSO_DATABASE_URL atau TURSO_AUTH_TOKEN belum tersedia pada runtime Cloudflare.",
    }, { status: 500, headers: HEADERS });
  }

  const client = createAutoMigrateClient({ url, authToken });

  try {
    await client.execute(`
      CREATE TABLE IF NOT EXISTS fast_absensi_vault (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        updated_at INTEGER NOT NULL
      )
    `);

    if (request.method === "GET") {
      const result = await client.execute({
        sql: "SELECT data, version, updated_at FROM fast_absensi_vault WHERE id = ? LIMIT 1",
        args: ["primary"],
      });

      if (result.rows.length === 0) {
        // Migrasi aman satu kali: jika database Turso belum memiliki data,
        // salin state lama dari KV (bila binding tersedia). KV tidak dihapus.
        const legacyRaw = await env.ABSENSI_KV?.get("state");
        if (legacyRaw) {
          let legacyState: StateObject;
          try {
            const parsed = JSON.parse(legacyRaw);
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
              throw new Error("Format state lama di KV tidak valid.");
            }
            legacyState = parsed as StateObject;
          } catch {
            throw new Error("State lama di KV tidak dapat dibaca; migrasi dihentikan untuk melindungi data.");
          }

          const legacyUpdatedAt = Number(await env.ABSENSI_KV?.get("updatedAt")) || Date.now();
          await client.execute({
            sql: "INSERT INTO fast_absensi_vault (id, data, version, updated_at) VALUES (?, ?, ?, ?)",
            args: ["primary", JSON.stringify(legacyState), 1, legacyUpdatedAt],
          });

          return Response.json({
            ok: true,
            state: session?.role === "admin" ? legacyState : publicState(legacyState),
            version: 1,
            updatedAt: legacyUpdatedAt,
            migratedFromLegacyKv: true,
          }, { headers: HEADERS });
        }

        return Response.json({
          ok: true,
          state: null,
          version: 0,
          updatedAt: 0,
        }, { headers: HEADERS });
      }

      const row = result.rows[0];
      let state: StateObject | null = null;
      try {
        const parsed = JSON.parse(String(row.data || "{}"));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) state = parsed;
      } catch {
        throw new Error("Data state di Turso tidak dapat dibaca sebagai JSON yang valid.");
      }

      return Response.json({
        ok: true,
        state: session?.role === "admin" ? state : (state ? publicState(state) : null),
        version: Number(row.version || 1),
        updatedAt: Number(row.updated_at || 0),
      }, { headers: HEADERS });
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return Response.json({ ok: false, error: "Body JSON tidak valid." }, {
        status: 400,
        headers: HEADERS,
      });
    }

    const incoming = body?.state;
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
      return Response.json({ ok: false, error: "body.state wajib berupa object state aplikasi." }, {
        status: 400,
        headers: HEADERS,
      });
    }

    if (!session) {
      return Response.json({ ok: false, error: "Sesi login diperlukan untuk menyimpan sinkronisasi." }, { status: 401, headers: HEADERS });
    }
    if (session.role !== "admin" && session.role !== "employee") {
      return Response.json({ ok: false, error: "Akses ditolak." }, { status: 403, headers: HEADERS });
    }

    const tx = await client.transaction("write");
    try {
      const current = await tx.execute({
        sql: "SELECT data, version FROM fast_absensi_vault WHERE id = ? LIMIT 1",
        args: ["primary"],
      });

      let currentState: StateObject = {};
      let currentVersion = 0;

      if (current.rows.length > 0) {
        const row = current.rows[0];
        currentVersion = Number(row.version || 0);
        try {
          const parsed = JSON.parse(String(row.data || "{}"));
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) currentState = parsed;
        } catch {
          throw new Error("Data state lama di Turso rusak; penulisan dihentikan untuk melindungi data.");
        }
      } else {
        // Jika perangkat melakukan POST sebelum GET pertama, bawa data KV lama
        // ke transaksi Turso terlebih dahulu agar tidak tertimpa oleh state lokal.
        const legacyRaw = await env.ABSENSI_KV?.get("state");
        if (legacyRaw) {
          try {
            const parsed = JSON.parse(legacyRaw);
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
              throw new Error("Format state lama di KV tidak valid.");
            }
            currentState = parsed as StateObject;
          } catch {
            throw new Error("State lama di KV tidak dapat dibaca; penulisan dihentikan untuk melindungi data.");
          }
        }
      }

      let nextState: StateObject;
      if (session.role === "admin") {
        nextState = body.forceReplace === true
          ? incoming as StateObject
          : smartMergeStates(currentState, incoming as StateObject);
      } else {
        // Karyawan hanya boleh menambahkan/memperbarui catatan miliknya sendiri.
        // Daftar karyawan, PIN, pengaturan, papan jadwal, dan data pegawai lain
        // selalu dipertahankan dari state server.
        const employeeRecords = Array.isArray(incoming.records)
          ? incoming.records.filter((item: any) => isOwnEmployeeItem(item, session))
          : [];
        const employeeAlerts = Array.isArray(incoming.lateAlerts)
          ? incoming.lateAlerts.filter((item: any) => isOwnEmployeeItem(item, session))
          : [];
        nextState = {
          ...currentState,
          records: mergeById(currentState.records, employeeRecords),
          lateAlerts: mergeById(currentState.lateAlerts, employeeAlerts),
        };
      }
      const nextVersion = currentVersion + 1;
      const now = Date.now();

      await tx.execute({
        sql: `
          INSERT INTO fast_absensi_vault (id, data, version, updated_at)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            data = excluded.data,
            version = excluded.version,
            updated_at = excluded.updated_at
        `,
        args: ["primary", JSON.stringify(nextState), nextVersion, now],
      });

      await tx.commit();

      return Response.json({
        ok: true,
        state: session.role === "admin" ? nextState : publicState(nextState),
        version: nextVersion,
        updatedAt: now,
      }, { headers: HEADERS });
    } catch (error) {
      try { await tx.rollback(); } catch {}
      throw error;
    }
  } catch (error) {
    return Response.json({
      ok: false,
      error: error instanceof Error ? error.message : "Gagal sinkronisasi Turso.",
    }, { status: 500, headers: HEADERS });
  } finally {
    try { client.close(); } catch {}
  }
}
