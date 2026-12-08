import { NextResponse } from "next/server";
import { createClient, Client } from "@libsql/client/web";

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


export const runtime = "edge";
export const dynamic = "force-dynamic";

function getTurso(): Client {
  const url = (
    (process.env.TURSO_DATABASE_URL || "").trim().replace(/^["']|["']$/g, "") ||
    process.env.LIBSQL_URL ||
    ""
  ).trim();
  const authToken = (
    (process.env.TURSO_AUTH_TOKEN || "").trim().replace(/^["']|["']$/g, "") ||
    process.env.LIBSQL_AUTH_TOKEN ||
    ""
  ).trim();

  if (!url) throw new Error("TURSO_DATABASE_URL belum diatur di Cloudflare");
  return createAutoMigrateClient({ url, authToken });
}

async function ensureTables(db: Client) {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS allin_settings (
      id INTEGER PRIMARY KEY DEFAULT 1,
      office_name TEXT NOT NULL DEFAULT 'Kantor Utama MPI-BTG',
      qr_code TEXT NOT NULL DEFAULT 'ABSENSI-KANTOR-MPI-BTG',
      latitude REAL NOT NULL DEFAULT -6.6167,
      longitude REAL NOT NULL DEFAULT 110.6667,
      radius_meters INTEGER NOT NULL DEFAULT 150,
      shift_start TEXT NOT NULL DEFAULT '07:00',
      late_tolerance INTEGER NOT NULL DEFAULT 10
    )
  `);
  await db.execute(`
    INSERT INTO allin_settings (id, office_name, qr_code, latitude, longitude, radius_meters, shift_start, late_tolerance)
    VALUES (1, 'Kantor Utama MPI-BTG', 'ABSENSI-KANTOR-MPI-BTG', -6.6167, 110.6667, 150, '07:00', 10)
    ON CONFLICT (id) DO NOTHING
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS allin_employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      emp_code TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'STAFF',
      department TEXT NOT NULL DEFAULT 'Operasional',
      pin_code TEXT NOT NULL DEFAULT '1234',
      shift_start TEXT NOT NULL DEFAULT '07:00'
    )
  `);
  await db.execute(`
    INSERT INTO allin_employees (emp_code, full_name, role, department, pin_code, shift_start)
    VALUES ('ADM-001', 'Admin Operasional', 'ADMIN', 'Manajemen', '0000', '07:00')
    ON CONFLICT (emp_code) DO NOTHING
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS allin_attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_uuid TEXT UNIQUE NOT NULL,
      emp_code TEXT NOT NULL,
      full_name TEXT NOT NULL,
      entry_type TEXT NOT NULL,
      date_str TEXT NOT NULL,
      time_str TEXT NOT NULL,
      is_late INTEGER NOT NULL DEFAULT 0,
      late_minutes INTEGER NOT NULL DEFAULT 0,
      distance_meters INTEGER DEFAULT 0,
      status_label TEXT NOT NULL DEFAULT 'VALID',
      sync_mode TEXT NOT NULL DEFAULT 'ONLINE',
      notes TEXT DEFAULT ''
    )
  `);
}

function calcLate(timeStr: string, shiftStart: string, tolerance: number) {
  const [h1, m1] = timeStr.slice(0, 5).split(":").map(Number);
  const [h2, m2] = shiftStart.slice(0, 5).split(":").map(Number);
  if (isNaN(h1) || isNaN(h2)) return { isLate: false, lateMin: 0 };
  const diff = h1 * 60 + m1 - (h2 * 60 + m2);
  return diff > tolerance ? { isLate: true, lateMin: diff } : { isLate: false, lateMin: 0 };
}

export async function GET() {
  try {
    const db = getTurso();
    await ensureTables(db);

    const settingsRes = await db.execute("SELECT * FROM allin_settings WHERE id = 1");
    const settings = settingsRes.rows[0] || null;

    const employeesRes = await db.execute("SELECT * FROM allin_employees ORDER BY id ASC");
    const employees = employeesRes.rows;

    const attendanceRes = await db.execute(
      "SELECT * FROM allin_attendance ORDER BY date_str DESC, time_str DESC, id DESC LIMIT 500"
    );
    const attendance = attendanceRes.rows.map((row) => ({
      ...row,
      is_late: Boolean(row.is_late),
    }));

    return NextResponse.json({ ok: true, settings, employees, attendance });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memuat server";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const db = getTurso();
    await ensureTables(db);
    const body = await req.json();
    const { action, payload } = body;

    if (action === "SAVE_EMPLOYEE") {
      const code = String(payload.emp_code || "").trim().toUpperCase();
      const name = String(payload.full_name || "").trim();
      const role = payload.role === "ADMIN" ? "ADMIN" : "STAFF";
      const dept = String(payload.department || "Operasional").trim();
      const pin = String(payload.pin_code || "1234").trim();
      const shift = String(payload.shift_start || "07:00").trim();
      if (!code || !name) {
        return NextResponse.json({ ok: false, error: "ID & Nama wajib diisi" }, { status: 400 });
      }

      if (payload.id) {
        await db.execute({
          sql: `
            UPDATE allin_employees
            SET emp_code = ?, full_name = ?, role = ?, department = ?, pin_code = ?, shift_start = ?
            WHERE id = ?
          `,
          args: [code, name, role, dept, pin, shift, Number(payload.id)],
        });
      } else {
        await db.execute({
          sql: `
            INSERT INTO allin_employees (emp_code, full_name, role, department, pin_code, shift_start)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT (emp_code) DO UPDATE
            SET full_name = excluded.full_name, role = excluded.role, department = excluded.department, pin_code = excluded.pin_code, shift_start = excluded.shift_start
          `,
          args: [code, name, role, dept, pin, shift],
        });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "DELETE_EMPLOYEE") {
      await db.execute({
        sql: "DELETE FROM allin_employees WHERE id = ? AND emp_code <> 'ADM-001'",
        args: [Number(payload.id)],
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "IMPORT_EMPLOYEES") {
      const list = Array.isArray(payload.rows) ? payload.rows : [];
      for (const r of list) {
        if (!r.emp_code || !r.full_name) continue;
        await db.execute({
          sql: `
            INSERT INTO allin_employees (emp_code, full_name, role, department, pin_code, shift_start)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT (emp_code) DO UPDATE
            SET full_name = excluded.full_name, department = excluded.department, shift_start = excluded.shift_start
          `,
          args: [
            String(r.emp_code).trim().toUpperCase(),
            String(r.full_name).trim(),
            r.role === "ADMIN" ? "ADMIN" : "STAFF",
            String(r.department || "Operasional"),
            String(r.pin_code || "1234"),
            String(r.shift_start || "07:00"),
          ],
        });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "RECORD_PUNCH") {
      const items = Array.isArray(payload.items) ? payload.items : [payload];
      const cfgRes = await db.execute("SELECT * FROM allin_settings WHERE id = 1");
      const cfg = cfgRes.rows[0];

      for (const it of items) {
        const empsRes = await db.execute({
          sql: "SELECT * FROM allin_employees WHERE emp_code = ? LIMIT 1",
          args: [String(it.emp_code)],
        });
        const emp = empsRes.rows[0];
        const shift = String(emp?.shift_start || cfg?.shift_start || "07:00");
        const late =
          it.entry_type === "MASUK"
            ? calcLate(String(it.time_str), shift, Number(cfg?.late_tolerance || 10))
            : { isLate: false, lateMin: 0 };

        await db.execute({
          sql: `
            INSERT INTO allin_attendance (client_uuid, emp_code, full_name, entry_type, date_str, time_str, is_late, late_minutes, distance_meters, status_label, sync_mode, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (client_uuid) DO NOTHING
          `,
          args: [
            String(it.client_uuid),
            String(it.emp_code),
            String(emp?.full_name || it.full_name || it.emp_code),
            String(it.entry_type),
            String(it.date_str),
            String(it.time_str),
            late.isLate ? 1 : 0,
            late.lateMin,
            Number(it.distance_meters || 0),
            String(it.status_label || "VALID"),
            String(it.sync_mode || "ONLINE"),
            String(it.notes || ""),
          ],
        });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "EDIT_ATTENDANCE") {
      if (payload.id) {
        await db.execute({
          sql: `
            UPDATE allin_attendance
            SET entry_type = ?,
                date_str = ?,
                time_str = ?,
                is_late = ?,
                late_minutes = ?,
                status_label = ?,
                notes = ?
            WHERE id = ?
          `,
          args: [
            String(payload.entry_type),
            String(payload.date_str),
            String(payload.time_str),
            payload.is_late ? 1 : 0,
            Number(payload.late_minutes || 0),
            String(payload.status_label || "VALID"),
            String(payload.notes || ""),
            Number(payload.id),
          ],
        });
      } else {
        const uuid = `MANUAL-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        await db.execute({
          sql: `
            INSERT INTO allin_attendance (client_uuid, emp_code, full_name, entry_type, date_str, time_str, is_late, late_minutes, distance_meters, status_label, sync_mode, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'ADMIN', ?)
          `,
          args: [
            uuid,
            String(payload.emp_code),
            String(payload.full_name),
            String(payload.entry_type),
            String(payload.date_str),
            String(payload.time_str),
            payload.is_late ? 1 : 0,
            Number(payload.late_minutes || 0),
            String(payload.status_label || "MANUAL ADMIN"),
            String(payload.notes || ""),
          ],
        });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "DELETE_ATTENDANCE") {
      await db.execute({
        sql: "DELETE FROM allin_attendance WHERE id = ?",
        args: [Number(payload.id)],
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "SAVE_SETTINGS") {
      await db.execute({
        sql: `
          UPDATE allin_settings
          SET office_name = ?,
              qr_code = ?,
              latitude = ?,
              longitude = ?,
              radius_meters = ?,
              shift_start = ?,
              late_tolerance = ?
          WHERE id = 1
        `,
        args: [
          String(payload.office_name),
          String(payload.qr_code).trim(),
          Number(payload.latitude),
          Number(payload.longitude),
          Number(payload.radius_meters),
          String(payload.shift_start),
          Number(payload.late_tolerance),
        ],
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: "Aksi tidak dikenal" }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan server";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
