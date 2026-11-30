import { NextRequest, NextResponse } from 'next/server';
import { neon } from '@neondatabase/serverless';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const sql = neon(process.env.DATABASE_URL!);

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0',
};

// Hitung jarak GPS akurat dalam meter (Haversine Formula)
function calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // Radius bumi dalam meter
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Auto-migrasi skema database agar aman dan bebas error
async function ensureSchema() {
  await sql`
    CREATE TABLE IF NOT EXISTS app_settings (
      id INT PRIMARY KEY DEFAULT 1,
      admin_pin TEXT NOT NULL DEFAULT '1234',
      cooldown_minutes INT NOT NULL DEFAULT 5,
      cooldown_reset_at BIGINT NOT NULL DEFAULT 0,
      gps_lat DOUBLE PRECISION NOT NULL DEFAULT -6.900000,
      gps_lng DOUBLE PRECISION NOT NULL DEFAULT 109.730000,
      gps_radius INT NOT NULL DEFAULT 100,
      company_logo TEXT DEFAULT ''
    );
  `;

  await sql`
    INSERT INTO app_settings (id, admin_pin, cooldown_minutes, cooldown_reset_at, gps_lat, gps_lng, gps_radius, company_logo)
    VALUES (1, '1234', 5, 0, -6.900000, 109.730000, 100, '')
    ON CONFLICT (id) DO NOTHING;
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS attendance_records (
      id SERIAL PRIMARY KEY,
      employee_name TEXT NOT NULL,
      employee_id TEXT DEFAULT '',
      shift_code TEXT NOT NULL DEFAULT 'P',
      date_str TEXT NOT NULL,
      clock_in TEXT DEFAULT '',
      clock_out TEXT DEFAULT '',
      late_minutes INT NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'HADIR',
      lat DOUBLE PRECISION,
      lng DOUBLE PRECISION,
      created_at BIGINT NOT NULL DEFAULT 0
    );
  `;
}

export async function GET() {
  try {
    await ensureSchema();
    const [settings] = await sql`SELECT * FROM app_settings WHERE id = 1`;
    const records = await sql`SELECT * FROM attendance_records ORDER BY id DESC LIMIT 1000`;

    return NextResponse.json(
      {
        ok: true,
        serverTime: Date.now(),
        settings,
        records,
      },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, error: error?.message || 'Gagal mengambil data server' },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSchema();
    const body = await req.json();
    const { action } = body;

    // 1. UPDATE PENGATURAN ADMIN (Waktu Jeda, Radius GPS, Koordinat, PIN, Logo)
    if (action === 'UPDATE_SETTINGS') {
      const [current] = await sql`SELECT * FROM app_settings WHERE id = 1`;
      const newPin = body.admin_pin !== undefined && String(body.admin_pin).trim() !== ''
        ? String(body.admin_pin).trim()
        : current.admin_pin;

      const parsedCooldown = Number(body.cooldown_minutes);
      const newCooldown = !Number.isNaN(parsedCooldown) && parsedCooldown >= 0
        ? Math.floor(parsedCooldown)
        : current.cooldown_minutes;

      const parsedLat = Number(body.gps_lat);
      const newLat = !Number.isNaN(parsedLat) && body.gps_lat !== '' ? parsedLat : current.gps_lat;

      const parsedLng = Number(body.gps_lng);
      const newLng = !Number.isNaN(parsedLng) && body.gps_lng !== '' ? parsedLng : current.gps_lng;

      const parsedRadius = Number(body.gps_radius);
      const newRadius = !Number.isNaN(parsedRadius) && parsedRadius >= 5
        ? Math.floor(parsedRadius)
        : current.gps_radius;

      const newLogo = body.company_logo !== undefined ? body.company_logo : current.company_logo;

      const [updated] = await sql`
        UPDATE app_settings
        SET
          admin_pin = ${newPin},
          cooldown_minutes = ${newCooldown},
          gps_lat = ${newLat},
          gps_lng = ${newLng},
          gps_radius = ${newRadius},
          company_logo = ${newLogo}
        WHERE id = 1
        RETURNING *;
      `;

      return NextResponse.json({ ok: true, settings: updated }, { headers: NO_CACHE_HEADERS });
    }

    // 2. RESET WAKTU JEDA INSTAN OLEH ADMIN
    if (action === 'RESET_COOLDOWN') {
      const now = Date.now();
      const [updated] = await sql`
        UPDATE app_settings
        SET cooldown_reset_at = ${now}
        WHERE id = 1
        RETURNING *;
      `;
      return NextResponse.json({ ok: true, settings: updated }, { headers: NO_CACHE_HEADERS });
    }

    // 3. ABSEN MASUK / KELUAR KARYAWAN (Dengan Validasi Radius GPS Ketat di Server)
    if (action === 'CLOCK_ACTION') {
      const { type, employee_name, employee_id, shift_code, date_str, time_str, lat, lng, late_minutes } = body;
      const [settings] = await sql`SELECT * FROM app_settings WHERE id = 1`;

      if (lat === null || lng === null || Number.isNaN(Number(lat)) || Number.isNaN(Number(lng))) {
        return NextResponse.json(
          { ok: false, error: 'Sinyal GPS tidak valid. Aktifkan lokasi akurat perangkat Anda.' },
          { status: 400, headers: NO_CACHE_HEADERS }
        );
      }

      const distance = calculateDistanceMeters(
        Number(lat),
        Number(lng),
        Number(settings.gps_lat),
        Number(settings.gps_lng)
      );

      if (distance > Number(settings.gps_radius)) {
        return NextResponse.json(
          {
            ok: false,
            error: `Di luar radius absen! Jarak Anda ${Math.round(distance)}m (Maksimal ${settings.gps_radius}m).`,
          },
          { status: 403, headers: NO_CACHE_HEADERS }
        );
      }

      // Cek jeda waktu (mengabaikan absensi sebelum cooldown_reset_at)
      const now = Date.now();
      const cooldownMs = Number(settings.cooldown_minutes) * 60 * 1000;
      if (cooldownMs > 0) {
        const recent = await sql`
          SELECT created_at FROM attendance_records
          WHERE LOWER(employee_name) = LOWER(${employee_name})
            AND created_at > ${Number(settings.cooldown_reset_at)}
          ORDER BY created_at DESC LIMIT 1;
        `;
        if (recent.length > 0) {
          const elapsed = now - Number(recent[0].created_at);
          if (elapsed < cooldownMs) {
            const sisaDetik = Math.ceil((cooldownMs - elapsed) / 1000);
            return NextResponse.json(
              { ok: false, error: `Waktu jeda aktif. Tunggu ${sisaDetik} detik lagi atau minta Admin Reset Waktu.` },
              { status: 429, headers: NO_CACHE_HEADERS }
            );
          }
        }
      }

      if (type === 'IN') {
        const [inserted] = await sql`
          INSERT INTO attendance_records (
            employee_name, employee_id, shift_code, date_str, clock_in, clock_out, late_minutes, status, lat, lng, created_at
          )
          VALUES (
            ${employee_name}, ${employee_id || ''}, ${shift_code || 'P'}, ${date_str}, ${time_str}, '', ${Number(late_minutes) || 0},
            ${Number(late_minutes) > 0 ? 'TERLAMBAT' : 'HADIR'}, ${Number(lat)}, ${Number(lng)}, ${now}
          )
          RETURNING *;
        `;
        return NextResponse.json({ ok: true, record: inserted }, { headers: NO_CACHE_HEADERS });
      } else {
        // Cari absen masuk hari ini yang belum absen keluar
        const existing = await sql`
          SELECT * FROM attendance_records
          WHERE LOWER(employee_name) = LOWER(${employee_name})
            AND date_str = ${date_str}
            AND (clock_out = '' OR clock_out IS NULL)
          ORDER BY id DESC LIMIT 1;
        `;

        if (existing.length > 0) {
          const [updated] = await sql`
            UPDATE attendance_records
            SET clock_out = ${time_str}, created_at = ${now}
            WHERE id = ${existing[0].id}
            RETURNING *;
          `;
          return NextResponse.json({ ok: true, record: updated }, { headers: NO_CACHE_HEADERS });
        } else {
          const [inserted] = await sql`
            INSERT INTO attendance_records (
              employee_name, employee_id, shift_code, date_str, clock_in, clock_out, late_minutes, status, lat, lng, created_at
            )
            VALUES (
              ${employee_name}, ${employee_id || ''}, ${shift_code || 'P'}, ${date_str}, '-', ${time_str}, 0,
              'PULANG', ${Number(lat)}, ${Number(lng)}, ${now}
            )
            RETURNING *;
          `;
          return NextResponse.json({ ok: true, record: inserted }, { headers: NO_CACHE_HEADERS });
        }
      }
    }

    // 4. EDIT PERMANEN DATA CSV / ABSENSI OLEH ADMIN
    if (action === 'EDIT_RECORD') {
      const { id, employee_name, employee_id, shift_code, date_str, clock_in, clock_out, late_minutes, status } = body;
      const [updated] = await sql`
        UPDATE attendance_records
        SET
          employee_name = ${employee_name},
          employee_id = ${employee_id || ''},
          shift_code = ${shift_code},
          date_str = ${date_str},
          clock_in = ${clock_in || ''},
          clock_out = ${clock_out || ''},
          late_minutes = ${Number(late_minutes) || 0},
          status = ${status || 'HADIR'}
        WHERE id = ${Number(id)}
        RETURNING *;
      `;
      return NextResponse.json({ ok: true, record: updated }, { headers: NO_CACHE_HEADERS });
    }

    // 5. HAPUS PERMANEN SATU BARIS ATAU SEMUA DATA CSV OLEH ADMIN
    if (action === 'DELETE_RECORD') {
      const { id } = body;
      await sql`DELETE FROM attendance_records WHERE id = ${Number(id)};`;
      return NextResponse.json({ ok: true, deletedId: Number(id) }, { headers: NO_CACHE_HEADERS });
    }

    if (action === 'DELETE_ALL_RECORDS') {
      await sql`DELETE FROM attendance_records;`;
      return NextResponse.json({ ok: true }, { headers: NO_CACHE_HEADERS });
    }

    // 6. IMPORT CSV MASSAL PERMANEN KE DATABASE
    if (action === 'IMPORT_CSV') {
      const { rows } = body;
      if (Array.isArray(rows)) {
        for (const r of rows) {
          await sql`
            INSERT INTO attendance_records (
              employee_name, employee_id, shift_code, date_str, clock_in, clock_out, late_minutes, status, created_at
            )
            VALUES (
              ${r.employee_name || 'Tanpa Nama'},
              ${r.employee_id || ''},
              ${r.shift_code || 'P'},
              ${r.date_str || new Date().toISOString().slice(0, 10)},
              ${r.clock_in || ''},
              ${r.clock_out || ''},
              ${Number(r.late_minutes) || 0},
              ${r.status || 'HADIR'},
              ${Date.now()}
            );
          `;
        }
      }
      return NextResponse.json({ ok: true }, { headers: NO_CACHE_HEADERS });
    }

    return NextResponse.json({ ok: false, error: 'Aksi tidak dikenal' }, { status: 400, headers: NO_CACHE_HEADERS });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, error: error?.message || 'Terjadi kesalahan server' },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
