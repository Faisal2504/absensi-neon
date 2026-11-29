import { NextResponse } from "next/server";
import { Pool } from "pg";

export const dynamic = "force-dynamic";

const globalForPg = globalThis as unknown as {
  absensiPool?: Pool;
  memoryStore?: {
    officeQr: string;
    schedulePoster: Record<string, unknown> | null;
    posterCleared: boolean;
    weeklySchedules: Record<string, Record<string, string>>;
    qrPerEmployee: Record<string, boolean>;
    qrNotifications: Record<string, string>;
    pinMap: Record<string, string>;
  };
};

if (!globalForPg.memoryStore) {
  globalForPg.memoryStore = {
    officeQr: "ABSENSI-KANTOR-MPI-BTG",
    schedulePoster: null,
    posterCleared: false,
    weeklySchedules: {},
    qrPerEmployee: {},
    qrNotifications: {},
    pinMap: {},
  };
}

function getPool(): Pool | null {
  const conn = process.env.DATABASE_URL;
  if (!conn) return null;
  if (!globalForPg.absensiPool) {
    globalForPg.absensiPool = new Pool({
      connectionString: conn,
      ssl: { rejectUnauthorized: false },
    });
  }
  return globalForPg.absensiPool;
}

async function ensureTables(pool: Pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_kv_settings (
      setting_key TEXT PRIMARY KEY,
      setting_value JSONB NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS employees (
      id SERIAL PRIMARY KEY,
      emp_code TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'STAFF',
      department TEXT DEFAULT 'Security Dormitory Batang',
      pin_code TEXT NOT NULL DEFAULT '1001',
      shift_start_time TEXT DEFAULT '07.00',
      weekly_schedule JSONB DEFAULT '{}'::jsonb,
      qr_enabled BOOLEAN DEFAULT FALSE,
      last_device JSONB DEFAULT NULL
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS locations (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL DEFAULT 'Kantor Utama',
      latitude DOUBLE PRECISION NOT NULL DEFAULT -6.9148609,
      longitude DOUBLE PRECISION NOT NULL DEFAULT 109.744683,
      radius_meters INTEGER NOT NULL DEFAULT 150
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS time_entries (
      id SERIAL PRIMARY KEY,
      client_uuid TEXT UNIQUE NOT NULL,
      employee_id INTEGER NOT NULL,
      entry_type TEXT NOT NULL,
      punched_at TIMESTAMPTZ NOT NULL,
      is_offline_sync BOOLEAN DEFAULT FALSE,
      qr_code TEXT,
      mode TEXT,
      notes TEXT,
      latitude DOUBLE PRECISION,
      longitude DOUBLE PRECISION,
      distance_meters INTEGER,
      is_within_geofence BOOLEAN DEFAULT TRUE,
      selfie_data TEXT,
      face_detected BOOLEAN DEFAULT FALSE,
      auth_seal TEXT,
      full_name TEXT,
      emp_code TEXT,
      device_info TEXT
    );
  `);
}

async function readSetting(pool: Pool, key: string) {
  const res = await pool.query(
    `SELECT setting_value FROM app_kv_settings WHERE setting_key = $1 LIMIT 1`,
    [key]
  );
  return res.rows[0]?.setting_value ?? null;
}

async function writeSetting(pool: Pool, key: string, value: unknown) {
  await pool.query(
    `INSERT INTO app_kv_settings (setting_key, setting_value, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (setting_key)
     DO UPDATE SET setting_value = EXCLUDED.setting_value, updated_at = NOW()`,
    [key, JSON.stringify(value)]
  );
}

async function buildFullState(pool: Pool | null) {
  const mem = globalForPg.memoryStore!;
  if (!pool) {
    return {
      ok: true,
      dbConnected: false,
      officeQr: mem.officeQr,
      schedulePoster: mem.posterCleared ? null : mem.schedulePoster,
      posterCleared: mem.posterCleared,
      weeklySchedules: mem.weeklySchedules,
      qrPerEmployee: mem.qrPerEmployee,
      qrNotifications: mem.qrNotifications,
      pinMap: mem.pinMap,
      employees: [],
      locations: [],
      entries: [],
    };
  }

  await ensureTables(pool);

  const [empRes, locRes, entryRes, posterVal, clearedVal, qrVal, weeklyVal, qrEmpVal, qrNotifVal, pinMapVal] =
    await Promise.all([
      pool.query(`SELECT * FROM employees ORDER BY id ASC`),
      pool.query(`SELECT * FROM locations ORDER BY id ASC`),
      pool.query(`SELECT * FROM time_entries ORDER BY punched_at DESC LIMIT 600`),
      readSetting(pool, "schedule_poster"),
      readSetting(pool, "poster_cleared"),
      readSetting(pool, "office_qr"),
      readSetting(pool, "weekly_schedules"),
      readSetting(pool, "qr_per_employee"),
      readSetting(pool, "qr_notifications"),
      readSetting(pool, "pin_map"),
    ]);

  const isCleared = Boolean(clearedVal?.cleared ?? mem.posterCleared);
  const resolvedPoster = isCleared ? null : posterVal ?? mem.schedulePoster;

  return {
    ok: true,
    dbConnected: true,
    officeQr: (qrVal?.code as string) || mem.officeQr,
    schedulePoster: resolvedPoster,
    posterCleared: isCleared,
    weeklySchedules: (weeklyVal as Record<string, Record<string, string>>) || mem.weeklySchedules,
    qrPerEmployee: (qrEmpVal as Record<string, boolean>) || mem.qrPerEmployee,
    qrNotifications: (qrNotifVal as Record<string, string>) || mem.qrNotifications,
    pinMap: (pinMapVal as Record<string, string>) || mem.pinMap,
    employees: empRes.rows,
    locations: locRes.rows,
    entries: entryRes.rows,
  };
}

export async function GET() {
  const pool = getPool();
  try {
    const state = await buildFullState(pool);
    return NextResponse.json(state, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    const mem = globalForPg.memoryStore!;
    return NextResponse.json({
      ok: true,
      dbConnected: false,
      dbError: err instanceof Error ? err.message : "DB Error",
      officeQr: mem.officeQr,
      schedulePoster: mem.posterCleared ? null : mem.schedulePoster,
      posterCleared: mem.posterCleared,
      weeklySchedules: mem.weeklySchedules,
      qrPerEmployee: mem.qrPerEmployee,
      qrNotifications: mem.qrNotifications,
      pinMap: mem.pinMap,
      employees: [],
      locations: [],
      entries: [],
    });
  }
}

export async function POST(req: Request) {
  const pool = getPool();
  const mem = globalForPg.memoryStore!;

  try {
    const body = await req.json();
    const action = String(body?.action || "");
    const payload = body?.payload || {};

    if (pool) {
      await ensureTables(pool);
    }

    if (action === "SAVE_SCHEDULE_POSTER") {
      const poster = payload?.poster || null;
      mem.posterCleared = false;
      mem.schedulePoster = poster;
      if (pool && poster) {
        await writeSetting(pool, "poster_cleared", { cleared: false });
        await writeSetting(pool, "schedule_poster", poster);
      }
      const state = await buildFullState(pool);
      return NextResponse.json(state);
    }

    if (action === "DELETE_SCHEDULE_POSTER") {
      mem.posterCleared = true;
      mem.schedulePoster = null;
      if (pool) {
        await writeSetting(pool, "poster_cleared", { cleared: true });
        await writeSetting(pool, "schedule_poster", null);
      }
      const state = await buildFullState(pool);
      return NextResponse.json(state);
    }

    if (action === "SAVE_QR") {
      const code = String(payload?.qrCode || "ABSENSI-KANTOR-MPI-BTG").trim().toUpperCase();
      mem.officeQr = code;
      if (pool) {
        await writeSetting(pool, "office_qr", { code });
      }
      const state = await buildFullState(pool);
      return NextResponse.json(state);
    }

    if (action === "SET_EMPLOYEE_QR_MODE") {
      const code = String(payload?.emp_code || "").trim().toUpperCase();
      const enabled = Boolean(payload?.qr_enabled);
      const notif = String(payload?.notification || "");
      if (code) {
        mem.qrPerEmployee[code] = enabled;
        if (notif) mem.qrNotifications[code] = notif;
      }
      if (pool && code) {
        await pool.query(`UPDATE employees SET qr_enabled = $1 WHERE UPPER(emp_code) = $2`, [
          enabled,
          code,
        ]);
        await writeSetting(pool, "qr_per_employee", mem.qrPerEmployee);
        await writeSetting(pool, "qr_notifications", mem.qrNotifications);
      }
      const state = await buildFullState(pool);
      return NextResponse.json(state);
    }

    if (action === "SAVE_LOCATION") {
      const lat = Number(payload?.latitude ?? -6.9148609);
      const lng = Number(payload?.longitude ?? 109.744683);
      const rad = Math.max(150, Math.round(Number(payload?.radius_meters ?? 150)));
      if (pool) {
        await pool.query(
          `INSERT INTO locations (id, name, latitude, longitude, radius_meters)
           VALUES (1, 'Kantor Utama', $1, $2, $3)
           ON CONFLICT (id)
           DO UPDATE SET latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude, radius_meters = EXCLUDED.radius_meters`,
          [lat, lng, rad]
        );
      }
      const state = await buildFullState(pool);
      return NextResponse.json(state);
    }

    if (action === "SAVE_EMPLOYEE") {
      const code = String(payload?.emp_code || "").trim().toUpperCase();
      const fullName = String(payload?.full_name || "").trim();
      const role = String(payload?.role || "STAFF").toUpperCase();
      const dept = String(payload?.department || "Security Dormitory Batang").trim();
      const pin = String(payload?.pin_code || "1001").trim();
      const shiftStart = String(payload?.shift_start_time || "07.00").trim();
      const wk = payload?.weekly_schedule || {};
      const qrEnabled = Boolean(payload?.qr_enabled);

      if (code) {
        mem.pinMap[code] = pin;
        mem.weeklySchedules[code] = wk;
        mem.qrPerEmployee[code] = qrEnabled;
      }

      if (pool && code && fullName) {
        await pool.query(
          `INSERT INTO employees (emp_code, full_name, role, department, pin_code, shift_start_time, weekly_schedule, qr_enabled)
           VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
           ON CONFLICT (emp_code)
           DO UPDATE SET
             full_name = EXCLUDED.full_name,
             role = EXCLUDED.role,
             department = EXCLUDED.department,
             pin_code = EXCLUDED.pin_code,
             shift_start_time = EXCLUDED.shift_start_time,
             weekly_schedule = EXCLUDED.weekly_schedule,
             qr_enabled = EXCLUDED.qr_enabled`,
          [code, fullName, role, dept, pin, shiftStart, JSON.stringify(wk), qrEnabled]
        );
        if (body?.weeklySchedules) {
          mem.weeklySchedules = { ...mem.weeklySchedules, ...body.weeklySchedules };
        }
        if (body?.pinMap) {
          mem.pinMap = { ...mem.pinMap, ...body.pinMap };
        }
        await writeSetting(pool, "weekly_schedules", mem.weeklySchedules);
        await writeSetting(pool, "pin_map", mem.pinMap);
        await writeSetting(pool, "qr_per_employee", mem.qrPerEmployee);
      }
      const state = await buildFullState(pool);
      return NextResponse.json(state);
    }

    if (action === "DELETE_EMPLOYEE") {
      const id = Number(payload?.id || 0);
      const code = String(payload?.emp_code || "").trim().toUpperCase();
      if (pool) {
        if (id > 0) await pool.query(`DELETE FROM employees WHERE id = $1`, [id]);
        if (code) await pool.query(`DELETE FROM employees WHERE UPPER(emp_code) = $1`, [code]);
      }
      const state = await buildFullState(pool);
      return NextResponse.json(state);
    }

    if (action === "SUBMIT_PUNCH") {
      const punches = Array.isArray(body?.punches) ? body.punches : [];
      const syncedUuids: string[] = [];
      for (const p of punches) {
        if (!p?.client_uuid) continue;
        syncedUuids.push(String(p.client_uuid));
        if (pool) {
          await pool.query(
            `INSERT INTO time_entries (
              client_uuid, employee_id, entry_type, punched_at, is_offline_sync,
              qr_code, mode, notes, latitude, longitude, distance_meters,
              is_within_geofence, selfie_data, face_detected, auth_seal,
              full_name, emp_code, device_info
            ) VALUES (
              $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18
            ) ON CONFLICT (client_uuid) DO NOTHING`,
            [
              String(p.client_uuid),
              Number(p.employee_id) || 0,
              String(p.entry_type || "CLOCK_IN"),
              p.punched_at || new Date().toISOString(),
              Boolean(p.is_offline_sync),
              p.qr_code || null,
              p.mode || null,
              p.notes || null,
              p.latitude ?? null,
              p.longitude ?? null,
              p.distance_meters ?? null,
              p.is_within_geofence ?? true,
              p.selfie_data || null,
              Boolean(p.face_detected),
              p.auth_seal || null,
              p.full_name || null,
              p.emp_code || null,
              p.device_info || null,
            ]
          );
        }
      }
      const state = await buildFullState(pool);
      return NextResponse.json({
        ...state,
        syncedUuids,
        syncedCount: syncedUuids.length,
      });
    }

    if (action === "UPDATE_ENTRY") {
      if (pool && payload?.client_uuid) {
        await pool.query(
          `UPDATE time_entries
           SET entry_type = $1, punched_at = $2, notes = $3
           WHERE client_uuid = $4`,
          [
            String(payload.entry_type || "CLOCK_IN"),
            payload.punched_at,
            payload.notes || "",
            String(payload.client_uuid),
          ]
        );
      }
      const state = await buildFullState(pool);
      return NextResponse.json(state);
    }

    if (action === "DELETE_ENTRY") {
      if (pool && payload?.client_uuid) {
        await pool.query(`DELETE FROM time_entries WHERE client_uuid = $1`, [
          String(payload.client_uuid),
        ]);
      }
      const state = await buildFullState(pool);
      return NextResponse.json(state);
    }

    if (action === "VERIFY_LOGIN") {
      const code = String(payload?.emp_code || "").trim().toUpperCase();
      const pin = String(payload?.pin_code || "").trim();
      const state = await buildFullState(pool);
      const matched = (state.employees as Array<Record<string, unknown>>).find(
        (e) =>
          (String(e.emp_code || "").toUpperCase() === code ||
            String(e.full_name || "").toUpperCase() === code) &&
          String(e.pin_code || "").trim() === pin
      );
      if (pool && matched && payload?.device_detail) {
        await pool.query(
          `UPDATE employees SET last_device = $1::jsonb WHERE UPPER(emp_code) = $2`,
          [JSON.stringify(payload.device_detail), String(matched.emp_code).toUpperCase()]
        );
      }
      return NextResponse.json({
        ...state,
        matchedEmployee: matched || null,
      });
    }

    if (action === "AI_GEMINI_SYNC_SCHEDULE") {
      if (payload?.poster && !payload?.posterCleared) {
        mem.posterCleared = false;
        mem.schedulePoster = payload.poster;
        if (pool) {
          await writeSetting(pool, "poster_cleared", { cleared: false });
          await writeSetting(pool, "schedule_poster", payload.poster);
        }
      }
      const state = await buildFullState(pool);
      return NextResponse.json({
        ...state,
        aiReport: payload?.healthReport || null,
      });
    }

    const state = await buildFullState(pool);
    return NextResponse.json(state);
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Server error",
      },
      { status: 500 }
    );
  }
}
