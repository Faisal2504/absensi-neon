import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_DEPARTMENT,
  MIN_LOCKED_RADIUS,
  calcDistanceMeters,
  calcLateMinutes,
  ensureUnifiedSchema,
  getAdminPin,
  getManagerPin,
  jakartaParts,
  loadVaultSnapshot,
  normalizeShiftCode,
  recordAndNotifyBug,
  sanitizeWeeklySchedule,
  shiftCodeToStartTime,
  tursoBatch,
  type RoleType,
} from "../../../lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

function isRequestAdmin(req: NextRequest, bodyPin?: string): boolean {
  const headerPin = (req.headers.get("x-admin-pin") ?? "").trim();
  const candidate = headerPin || String(bodyPin ?? "").trim();
  return candidate.length > 0 && candidate === getAdminPin();
}

function makeAuthSeal(empCode: string, iso: string, entryType: string): string {
  const raw = `${empCode}|${iso}|${entryType}|MFR`;
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `MFR-${(h >>> 0).toString(16).toUpperCase().padStart(8, "0")}`;
}

function jsonErr(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

export async function GET(req: NextRequest) {
  try {
    const admin = isRequestAdmin(req);
    const snapshot = await loadVaultSnapshot(admin);
    return NextResponse.json(snapshot, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal memuat data vault.";
    await recordAndNotifyBug("SERVER_GET_VAULT", msg, String(err));
    return NextResponse.json(
      { ok: false, db_connected: false, error: msg },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const action = String(body.action ?? "").trim().toUpperCase();
    const payload = (body.payload ?? {}) as Record<string, unknown>;
    const adminPin = String(body.admin_pin ?? "");

    await ensureUnifiedSchema();

    if (action === "REPORT_BUG") {
      const source = String(payload.source ?? "CLIENT");
      const message = String(payload.message ?? "Unknown client error");
      const detail = String(payload.detail ?? "");
      await recordAndNotifyBug(source, message, detail);
      return NextResponse.json({ ok: true });
    }

    if (action === "AUTH_PRIVILEGED") {
      const mode = String(payload.mode ?? "ADMIN").toUpperCase();
      const pin = String(payload.pin ?? "").trim();
      if (mode === "ADMIN") {
        if (pin !== getAdminPin()) {
          return jsonErr("PIN Admin salah.", 401);
        }
        const snap = await loadVaultSnapshot(true);
        return NextResponse.json(snap);
      }
      if (mode === "MANAGER") {
        if (pin !== getManagerPin() && pin !== getAdminPin()) {
          return jsonErr("PIN Manager salah.", 401);
        }
        const snap = await loadVaultSnapshot(pin === getAdminPin());
        return NextResponse.json(snap);
      }
      return jsonErr("Mode autentikasi tidak valid.");
    }

    if (action === "STAFF_LOGIN") {
      const identifier = String(payload.identifier ?? "").trim();
      const pin = String(payload.pin ?? "").trim();
      const device = payload.device ?? null;
      if (!identifier || !pin) {
        return jsonErr("ID/Nama dan PIN wajib diisi.");
      }

      const [rows] = await tursoBatch([
        {
          sql: `SELECT id, emp_code, full_name, role, department, pin_code, shift_start_time, weekly_schedule_json, qr_enabled
                FROM employees
                WHERE UPPER(emp_code) = ? OR UPPER(full_name) = ?
                LIMIT 1`,
          args: [identifier.toUpperCase(), identifier.toUpperCase()],
        },
      ]);
      const found = rows[0];
      if (!found) {
        return jsonErr("Akun karyawan tidak ditemukan.", 404);
      }
      if (String(found.pin_code ?? "") !== pin) {
        return jsonErr("PIN karyawan salah.", 401);
      }

      if (device && typeof device === "object") {
        await tursoBatch([
          {
            sql: `UPDATE employees SET last_device_json = ?, updated_at = ? WHERE id = ?`,
            args: [JSON.stringify(device), new Date().toISOString(), Number(found.id)],
          },
        ]);
      }

      const snap = await loadVaultSnapshot(false);
      const user = snap.employees.find((e) => e.id === Number(found.id));
      return NextResponse.json({ ...snap, logged_in_employee: user ?? null });
    }

    if (action === "PUNCH_ATTENDANCE") {
      const clientUuid =
        String(payload.client_uuid ?? "").trim() ||
        `att_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const empCode = String(payload.emp_code ?? "").trim().toUpperCase();
      const entryType: "CLOCK_IN" | "CLOCK_OUT" =
        String(payload.entry_type).toUpperCase() === "CLOCK_OUT"
          ? "CLOCK_OUT"
          : "CLOCK_IN";
      const punchedAt = String(payload.punched_at ?? new Date().toISOString());
      const latitude =
        payload.latitude === null || payload.latitude === undefined
          ? null
          : Number(payload.latitude);
      const longitude =
        payload.longitude === null || payload.longitude === undefined
          ? null
          : Number(payload.longitude);
      const mode = String(payload.mode ?? "SELFIE 1-KLIK + GPS").slice(0, 60);
      const notes = String(payload.notes ?? "").slice(0, 200);
      const deviceInfo = String(payload.device_info ?? "").slice(0, 200);
      const rawSelfie = payload.selfie_data ? String(payload.selfie_data) : null;
      const selfieData = rawSelfie && rawSelfie.length <= 160000 ? rawSelfie : null;
      const qrToken = String(payload.qr_token ?? "").trim().toUpperCase();

      const snap = await loadVaultSnapshot(isRequestAdmin(req, adminPin));
      const emp = snap.employees.find((e) => e.emp_code === empCode);
      if (!emp) {
        return jsonErr("Karyawan tidak terdaftar di server.", 404);
      }

      if (mode.includes("QR") && emp.role === "STAFF") {
        if (!emp.qr_enabled) {
          return jsonErr(
            "Mode QR Code NONAKTIF untuk akun Anda. Minta izin Admin.",
            403
          );
        }
        const allowedOffice = snap.office_qr_code.toUpperCase();
        if (qrToken !== allowedOffice && qrToken !== emp.emp_code) {
          return jsonErr("Kode QR tidak cocok dengan QR kantor/anggota.");
        }
      }

      const { dateStr, monthKey, timeWib, dayKey } = jakartaParts(punchedAt);

      const [existingSameDay, latestRows] = await tursoBatch([
        {
          sql: `SELECT client_uuid FROM attendance_entries
                WHERE emp_code = ? AND date_str = ? AND entry_type = ? LIMIT 1`,
          args: [emp.emp_code, dateStr, entryType],
        },
        {
          sql: `SELECT punched_at FROM attendance_entries
                WHERE emp_code = ? ORDER BY punched_at DESC LIMIT 1`,
          args: [emp.emp_code],
        },
      ]);

      if (existingSameDay.length > 0 && existingSameDay[0].client_uuid !== clientUuid) {
        return jsonErr(
          `Anda sudah melakukan absen ${
            entryType === "CLOCK_OUT" ? "KELUAR" : "MASUK"
          } hari ini.`,
          409
        );
      }

      const cooldownHours = snap.rules.cooldown_hours;
      if (cooldownHours > 0 && latestRows.length > 0) {
        const lastMs = Date.parse(String(latestRows[0].punched_at ?? ""));
        const curMs = Date.parse(punchedAt);
        const diffHours = (curMs - lastMs) / (1000 * 60 * 60);
        if (!Number.isNaN(diffHours) && diffHours >= 0 && diffHours < cooldownHours) {
          return jsonErr(
            `Jeda absen aktif (${cooldownHours} jam). Coba lagi nanti.`,
            429
          );
        }
      }

      let distanceMeters: number | null = null;
      if (
        latitude !== null &&
        longitude !== null &&
        Number.isFinite(latitude) &&
        Number.isFinite(longitude)
      ) {
        distanceMeters = calcDistanceMeters(
          latitude,
          longitude,
          snap.location.latitude,
          snap.location.longitude
        );
        if (emp.role === "STAFF" && distanceMeters > snap.location.radius_meters) {
          return jsonErr(
            `Di luar radius kantor (${distanceMeters}m > ${snap.location.radius_meters}m).`,
            403
          );
        }
      }

      const shiftCode = normalizeShiftCode(emp.weekly_schedule[dayKey]);
      const lateMinutes =
        entryType === "CLOCK_IN"
          ? calcLateMinutes(punchedAt, shiftCode, snap.rules.late_tolerance_minutes)
          : 0;
      const authSeal = makeAuthSeal(emp.emp_code, punchedAt, entryType);

      const writes = [
        {
          sql: `INSERT OR IGNORE INTO attendance_entries (
            client_uuid, employee_id, emp_code, full_name, entry_type, punched_at,
            date_str, latitude, longitude, distance_meters, mode, notes,
            selfie_data, device_info, shift_code, late_minutes, auth_seal
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            clientUuid,
            emp.id,
            emp.emp_code,
            emp.full_name,
            entryType,
            punchedAt,
            dateStr,
            latitude,
            longitude,
            distanceMeters,
            mode,
            notes,
            selfieData,
            deviceInfo,
            shiftCode,
            lateMinutes,
            authSeal,
          ],
        },
      ];

      if (entryType === "CLOCK_IN" && lateMinutes > 0) {
        writes.push({
          sql: `INSERT OR IGNORE INTO late_records (
            id, month_key, date_str, emp_code, full_name, scan_time_wib,
            shift_code, late_minutes, edited_by_admin, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            `late_${clientUuid}`,
            monthKey,
            dateStr,
            emp.emp_code,
            emp.full_name,
            `${timeWib} WIB`,
            shiftCode,
            lateMinutes,
            0,
            new Date().toISOString(),
          ],
        });
      }

      await tursoBatch(writes);
      const updated = await loadVaultSnapshot(isRequestAdmin(req, adminPin));
      return NextResponse.json({ ...updated, late_minutes_just_now: lateMinutes });
    }

    // Semua aksi di bawah ini KHUSUS ADMIN
    if (!isRequestAdmin(req, adminPin)) {
      return jsonErr("Akses ditolak: hanya Admin yang berwenang.", 403);
    }

    const now = new Date().toISOString();

    if (action === "SAVE_EMPLOYEE") {
      const empCode = String(payload.emp_code ?? "").trim().toUpperCase();
      const fullName = String(payload.full_name ?? "").trim();
      const pinCode = String(payload.pin_code ?? "").trim();
      const roleRaw = String(payload.role ?? "STAFF").toUpperCase();
      const role: RoleType =
        roleRaw === "ADMIN" ? "ADMIN" : roleRaw === "MANAGER" ? "MANAGER" : "STAFF";
      const department = String(payload.department ?? DEFAULT_DEPARTMENT).trim();
      const wk = sanitizeWeeklySchedule(payload.weekly_schedule);
      const startTime = shiftCodeToStartTime(wk.Senin);
      const qrEnabled = payload.qr_enabled ? 1 : 0;

      if (!empCode || !fullName || !pinCode) {
        return jsonErr("ID Karyawan, Nama, dan PIN wajib diisi.");
      }

      const [existing] = await tursoBatch([
        {
          sql: `SELECT id FROM employees WHERE UPPER(emp_code) = ? LIMIT 1`,
          args: [empCode],
        },
      ]);

      if (existing.length > 0) {
        await tursoBatch([
          {
            sql: `UPDATE employees
                  SET full_name = ?, role = ?, department = ?, pin_code = ?,
                      shift_start_time = ?, weekly_schedule_json = ?, qr_enabled = ?, updated_at = ?
                  WHERE id = ?`,
            args: [
              fullName,
              role,
              department || DEFAULT_DEPARTMENT,
              pinCode,
              startTime,
              JSON.stringify(wk),
              qrEnabled,
              now,
              Number(existing[0].id),
            ],
          },
        ]);
      } else {
        const nextId = Number(payload.id) || Date.now();
        await tursoBatch([
          {
            sql: `INSERT INTO employees (id, emp_code, full_name, role, department, pin_code, shift_start_time, weekly_schedule_json, qr_enabled, updated_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [
              nextId,
              empCode,
              fullName,
              role,
              department || DEFAULT_DEPARTMENT,
              pinCode,
              startTime,
              JSON.stringify(wk),
              qrEnabled,
              now,
            ],
          },
        ]);
      }
      return NextResponse.json(await loadVaultSnapshot(true));
    }

    if (action === "DELETE_EMPLOYEE") {
      const empCode = String(payload.emp_code ?? "").trim().toUpperCase();
      if (!empCode || empCode === "ADM-001") {
        return jsonErr("Akun Admin utama ADM-001 tidak dapat dihapus.");
      }
      await tursoBatch([
        { sql: `DELETE FROM employees WHERE UPPER(emp_code) = ?`, args: [empCode] },
      ]);
      return NextResponse.json(await loadVaultSnapshot(true));
    }

    if (action === "TOGGLE_QR") {
      const empCode = String(payload.emp_code ?? "").trim().toUpperCase();
      const enabled = payload.qr_enabled ? 1 : 0;
      await tursoBatch([
        {
          sql: `UPDATE employees SET qr_enabled = ?, updated_at = ? WHERE UPPER(emp_code) = ?`,
          args: [enabled, now, empCode],
        },
      ]);
      return NextResponse.json(await loadVaultSnapshot(true));
    }

    if (action === "SAVE_LOCATION") {
      const lat = Number(payload.latitude);
      const lng = Number(payload.longitude);
      const radius = Math.max(MIN_LOCKED_RADIUS, Number(payload.radius_meters ?? 150));
      const name = String(payload.name ?? "Pos Utama Security Dormitory Batang");
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return jsonErr("Koordinat Latitude/Longitude tidak valid.");
      }
      await tursoBatch([
        {
          sql: `INSERT OR REPLACE INTO app_kv (k, v, updated_at) VALUES (?, ?, ?)`,
          args: ["location", JSON.stringify({ name, latitude: lat, longitude: lng, radius_meters: radius }), now],
        },
      ]);
      return NextResponse.json(await loadVaultSnapshot(true));
    }

    if (action === "SAVE_RULES") {
      const cooldown = Math.max(0, Math.min(72, Number(payload.cooldown_hours ?? 6)));
      const tol = Math.max(0, Math.min(240, Number(payload.late_tolerance_minutes ?? 15)));
      await tursoBatch([
        {
          sql: `INSERT OR REPLACE INTO app_kv (k, v, updated_at) VALUES (?, ?, ?)`,
          args: [
            "rules",
            JSON.stringify({ cooldown_hours: cooldown, late_tolerance_minutes: tol }),
            now,
          ],
        },
      ]);
      return NextResponse.json(await loadVaultSnapshot(true));
    }

    if (action === "SAVE_QR") {
      const qr = String(payload.qr_code ?? "").trim().toUpperCase();
      if (!qr) return jsonErr("Kode QR kantor tidak boleh kosong.");
      await tursoBatch([
        {
          sql: `INSERT OR REPLACE INTO app_kv (k, v, updated_at) VALUES (?, ?, ?)`,
          args: ["office_qr_code", JSON.stringify(qr), now],
        },
      ]);
      return NextResponse.json(await loadVaultSnapshot(true));
    }

    if (action === "EDIT_ENTRY") {
      const uuid = String(payload.client_uuid ?? "");
      const entryType =
        String(payload.entry_type).toUpperCase() === "CLOCK_OUT"
          ? "CLOCK_OUT"
          : "CLOCK_IN";
      const notes = String(payload.notes ?? "").slice(0, 200);
      await tursoBatch([
        {
          sql: `UPDATE attendance_entries SET entry_type = ?, notes = ? WHERE client_uuid = ?`,
          args: [entryType, notes, uuid],
        },
      ]);
      return NextResponse.json(await loadVaultSnapshot(true));
    }

    if (action === "DELETE_ENTRY") {
      const uuid = String(payload.client_uuid ?? "");
      await tursoBatch([
        { sql: `DELETE FROM attendance_entries WHERE client_uuid = ?`, args: [uuid] },
      ]);
      return NextResponse.json(await loadVaultSnapshot(true));
    }

    if (action === "DELETE_LATE_RECORD") {
      const id = String(payload.id ?? "");
      await tursoBatch([
        { sql: `DELETE FROM late_records WHERE id = ?`, args: [id] },
      ]);
      return NextResponse.json(await loadVaultSnapshot(true));
    }

    if (action === "RESET_MONTH_LATE") {
      const { monthKey } = jakartaParts(now);
      await tursoBatch([
        { sql: `DELETE FROM late_records WHERE month_key = ?`, args: [monthKey] },
      ]);
      return NextResponse.json(await loadVaultSnapshot(true));
    }

    if (action === "CLEAR_BUG_LOGS") {
      await tursoBatch([{ sql: `DELETE FROM bug_logs` }]);
      return NextResponse.json(await loadVaultSnapshot(true));
    }

    return jsonErr(`Aksi tidak dikenali: ${action}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan server.";
    await recordAndNotifyBug("SERVER_POST_VAULT", msg, String(err));
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
