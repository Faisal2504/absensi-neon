import { NextRequest, NextResponse } from "next/server";
import { db, ensureDbInitialized } from "@/lib/db";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  date: string; // YYYY-MM-DD
  clockIn: string; // HH:mm:ss
  clockOut: string; // HH:mm:ss atau "-"
  shift: string; // P, S, M, P/M, OFF
  status: string; // "Tepat Waktu" | "Terlambat" | "Izin" | "Sakit"
  lateMinutes: number;
  distanceMeters: number;
  method: "GPS" | "QR" | "ADMIN";
  notes?: string;
}

export interface EmployeeItem {
  id: string;
  name: string;
  role: string;
  pin: string;
  shift: string;
  score: number;
  monthlyLateCount: number;
  monthlyLateMinutes: number;
  lastActionTimestamp: number;
}

export interface AppState {
  companyName: string;
  companyLogo: string; // Logo utama Murinda di bawah judul (bisa diedit/hapus admin)
  adminPin: string;
  cooldownSeconds: number; // Waktu jeda absen dalam detik
  cooldownResetAt: number; // Timestamp saat admin klik Reset Waktu
  officeLat: number;
  officeLng: number;
  gpsRadiusMeters: number; // Radius GPS manual dalam meter
  employees: EmployeeItem[];
  records: AttendanceRecord[];
  lastMonthReset: string;
}

const DEFAULT_STATE: AppState = {
  companyName: "PT. MURINDA PROPERTI INVESTAMA",
  companyLogo: "",
  adminPin: "123456",
  cooldownSeconds: 60,
  cooldownResetAt: 0,
  officeLat: -6.9125,
  officeLng: 109.7305,
  gpsRadiusMeters: 100,
  employees: [
    {
      id: "EMP-001",
      name: "Karyawan 01",
      role: "Staff Operasional",
      pin: "1111",
      shift: "P",
      score: 100,
      monthlyLateCount: 0,
      monthlyLateMinutes: 0,
      lastActionTimestamp: 0,
    },
  ],
  records: [],
  lastMonthReset: new Date().toISOString().slice(0, 7),
};

// Rumus Haversine untuk menghitung jarak GPS akurat (meter)
function calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // meter
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

async function readState(): Promise<{ state: AppState; version: number; updatedAt: string }> {
  await ensureDbInitialized();
  const res = await db.execute({
    sql: "SELECT data, version, updated_at FROM absensi_app_state WHERE id = ?",
    args: ["main"],
  });

  if (res.rows.length === 0) {
    const now = new Date().toISOString();
    await db.execute({
      sql: "INSERT INTO absensi_app_state (id, data, version, updated_at) VALUES (?, ?, ?, ?)",
      args: ["main", JSON.stringify(DEFAULT_STATE), 1, now],
    });
    return { state: DEFAULT_STATE, version: 1, updatedAt: now };
  }

  const row = res.rows[0];
  let parsed: Partial<AppState> = {};
  try {
    parsed = JSON.parse(String(row.data));
  } catch {
    parsed = {};
  }

  const mergedState: AppState = {
    ...DEFAULT_STATE,
    ...parsed,
    employees: Array.isArray(parsed.employees) ? parsed.employees : DEFAULT_STATE.employees,
    records: Array.isArray(parsed.records) ? parsed.records : DEFAULT_STATE.records,
  };

  return {
    state: mergedState,
    version: Number(row.version || 1),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

async function writeState(newState: AppState, currentVersion: number) {
  const nextVersion = currentVersion + 1;
  const now = new Date().toISOString();
  await db.execute({
    sql: `
      INSERT INTO absensi_app_state (id, data, version, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        data = excluded.data,
        version = excluded.version,
        updated_at = excluded.updated_at
    `,
    args: ["main", JSON.stringify(newState), nextVersion, now],
  });
  return { state: newState, version: nextVersion, updatedAt: now };
}

function noCacheHeaders() {
  return {
    "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
    Pragma: "no-cache",
    Expires: "0",
  };
}

export async function GET(req: NextRequest) {
  try {
    const clientVersion = Number(req.nextUrl.searchParams.get("v") || "0");
    const { state, version, updatedAt } = await readState();

    // Jika versi klien sudah sama persis, kirim respons super ringan agar polling < 0.5 detik bebas beban
    if (clientVersion > 0 && clientVersion === version) {
      return NextResponse.json(
        { unchanged: true, version, updatedAt },
        { status: 200, headers: noCacheHeaders() }
      );
    }

    return NextResponse.json(
      { unchanged: false, state, version, updatedAt },
      { status: 200, headers: noCacheHeaders() }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Gagal membaca database Turso";
    return NextResponse.json({ error: message }, { status: 500, headers: noCacheHeaders() });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, payload } = body as { action: string; payload?: Record<string, unknown> };
    const { state, version } = await readState();
    const nowMs = Date.now();

    switch (action) {
      case "CLOCK_IN":
      case "CLOCK_OUT": {
        const employeeId = String(payload?.employeeId || "");
        const lat = Number(payload?.lat);
        const lng = Number(payload?.lng);
        const method = (payload?.method as "GPS" | "QR") || "GPS";
        const dateStr = String(payload?.date || new Date().toISOString().slice(0, 10));
        const timeStr = String(payload?.time || new Date().toTimeString().slice(0, 8));
        const isLate = Boolean(payload?.isLate);
        const lateMinutes = Number(payload?.lateMinutes || 0);

        const empIndex = state.employees.findIndex((e) => e.id === employeeId);
        if (empIndex === -1) {
          return NextResponse.json(
            { error: "Data karyawan tidak ditemukan." },
            { status: 404, headers: noCacheHeaders() }
          );
        }

        // Validasi Radius GPS ketat di Server (tidak bisa absen masuk/keluar di luar radius)
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
          return NextResponse.json(
            { error: "Sinyal GPS belum terbaca. Aktifkan lokasi perangkat Anda." },
            { status: 400, headers: noCacheHeaders() }
          );
        }

        const distance = calculateDistanceMeters(state.officeLat, state.officeLng, lat, lng);
        const allowedRadius = Math.max(5, Number(state.gpsRadiusMeters || 100));

        if (distance > allowedRadius) {
          return NextResponse.json(
            {
              error: `Absen ditolak! Jarak Anda ${distance}m berada di luar radius kantor (${allowedRadius}m).`,
              distance,
              allowedRadius,
            },
            { status: 403, headers: noCacheHeaders() }
          );
        }

        const emp = state.employees[empIndex];

        // Cek waktu jeda (menghormati tombol Reset Waktu dari Admin)
        const effectiveLastAction =
          state.cooldownResetAt > emp.lastActionTimestamp ? 0 : emp.lastActionTimestamp;
        const elapsedSec = Math.floor((nowMs - effectiveLastAction) / 1000);
        if (effectiveLastAction > 0 && elapsedSec < state.cooldownSeconds) {
          const remaining = state.cooldownSeconds - elapsedSec;
          return NextResponse.json(
            { error: `Waktu jeda aktif. Tunggu ${remaining} detik lagi.` },
            { status: 429, headers: noCacheHeaders() }
          );
        }

        if (action === "CLOCK_IN") {
          const newRecord: AttendanceRecord = {
            id: `ABS-${nowMs}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
            employeeId: emp.id,
            employeeName: emp.name,
            date: dateStr,
            clockIn: timeStr,
            clockOut: "-",
            shift: emp.shift,
            status: isLate ? "Terlambat" : "Tepat Waktu",
            lateMinutes: isLate ? lateMinutes : 0,
            distanceMeters: distance,
            method,
          };

          state.records = [newRecord, ...state.records];
          state.employees[empIndex] = {
            ...emp,
            lastActionTimestamp: nowMs,
            monthlyLateCount: isLate ? emp.monthlyLateCount + 1 : emp.monthlyLateCount,
            monthlyLateMinutes: isLate ? emp.monthlyLateMinutes + lateMinutes : emp.monthlyLateMinutes,
            score: isLate ? Math.max(0, emp.score - 2) : Math.min(100, emp.score + 1),
          };
        } else {
          // CLOCK_OUT: cari absen masuk hari ini yang belum clockOut
          const openIdx = state.records.findIndex(
            (r) => r.employeeId === emp.id && r.date === dateStr && r.clockOut === "-"
          );
          if (openIdx !== -1) {
            state.records[openIdx] = {
              ...state.records[openIdx],
              clockOut: timeStr,
              distanceMeters: distance,
            };
          } else {
            state.records = [
              {
                id: `ABS-${nowMs}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
                employeeId: emp.id,
                employeeName: emp.name,
                date: dateStr,
                clockIn: "-",
                clockOut: timeStr,
                shift: emp.shift,
                status: "Tepat Waktu",
                lateMinutes: 0,
                distanceMeters: distance,
                method,
              },
              ...state.records,
            ];
          }
          state.employees[empIndex] = {
            ...emp,
            lastActionTimestamp: nowMs,
          };
        }

        const saved = await writeState(state, version);
        return NextResponse.json({ ok: true, ...saved }, { status: 200, headers: noCacheHeaders() });
      }

      case "UPDATE_COOLDOWN": {
        const seconds = Math.max(0, Number(payload?.cooldownSeconds ?? 60));
        state.cooldownSeconds = seconds;
        const saved = await writeState(state, version);
        return NextResponse.json({ ok: true, ...saved }, { status: 200, headers: noCacheHeaders() });
      }

      case "RESET_COOLDOWN": {
        // Reset seketika agar semua karyawan langsung bisa absen tanpa menunggu sisa jeda
        state.cooldownResetAt = nowMs;
        state.employees = state.employees.map((e) => ({
          ...e,
          lastActionTimestamp: 0,
        }));
        const saved = await writeState(state, version);
        return NextResponse.json({ ok: true, ...saved }, { status: 200, headers: noCacheHeaders() });
      }

      case "UPDATE_GPS": {
        const officeLat = Number(payload?.officeLat);
        const officeLng = Number(payload?.officeLng);
        const gpsRadiusMeters = Math.max(5, Math.round(Number(payload?.gpsRadiusMeters || 100)));

        if (!Number.isFinite(officeLat) || !Number.isFinite(officeLng)) {
          return NextResponse.json(
            { error: "Koordinat Latitude/Longitude tidak valid." },
            { status: 400, headers: noCacheHeaders() }
          );
        }

        state.officeLat = officeLat;
        state.officeLng = officeLng;
        state.gpsRadiusMeters = gpsRadiusMeters;
        const saved = await writeState(state, version);
        return NextResponse.json({ ok: true, ...saved }, { status: 200, headers: noCacheHeaders() });
      }

      case "EDIT_RECORD": {
        const updated = payload?.record as AttendanceRecord | undefined;
        if (!updated || !updated.id) {
          return NextResponse.json({ error: "Data absen tidak valid." }, { status: 400 });
        }
        state.records = state.records.map((r) => (r.id === updated.id ? { ...r, ...updated } : r));
        const saved = await writeState(state, version);
        return NextResponse.json({ ok: true, ...saved }, { status: 200, headers: noCacheHeaders() });
      }

      case "DELETE_RECORD": {
        const recordId = String(payload?.recordId || "");
        state.records = state.records.filter((r) => r.id !== recordId);
        const saved = await writeState(state, version);
        return NextResponse.json({ ok: true, ...saved }, { status: 200, headers: noCacheHeaders() });
      }

      case "DELETE_ALL_RECORDS": {
        state.records = [];
        const saved = await writeState(state, version);
        return NextResponse.json({ ok: true, ...saved }, { status: 200, headers: noCacheHeaders() });
      }

      case "UPDATE_LOGO": {
        state.companyLogo = String(payload?.companyLogo || "");
        if (payload?.companyName) {
          state.companyName = String(payload.companyName);
        }
        const saved = await writeState(state, version);
        return NextResponse.json({ ok: true, ...saved }, { status: 200, headers: noCacheHeaders() });
      }

      case "UPDATE_ADMIN_PIN": {
        const newPin = String(payload?.adminPin || "").trim();
        if (newPin.length < 4) {
          return NextResponse.json({ error: "PIN Admin minimal 4 digit." }, { status: 400 });
        }
        state.adminPin = newPin;
        const saved = await writeState(state, version);
        return NextResponse.json({ ok: true, ...saved }, { status: 200, headers: noCacheHeaders() });
      }

      case "UPDATE_SHIFTS": {
        const updates = payload?.employees as EmployeeItem[] | undefined;
        if (Array.isArray(updates)) {
          // Pertahankan aturan kode shift P/M terkunci sesuai sistem asli
          state.employees = updates.map((u) => {
            const existing = state.employees.find((e) => e.id === u.id);
            if (existing && existing.shift === "P/M") {
              return { ...u, shift: "P/M" };
            }
            return u;
          });
        }
        const saved = await writeState(state, version);
        return NextResponse.json({ ok: true, ...saved }, { status: 200, headers: noCacheHeaders() });
      }

      case "ADD_EMPLOYEE": {
        const emp = payload?.employee as EmployeeItem | undefined;
        if (emp && emp.name) {
          state.employees.push({
            id: emp.id || `EMP-${Date.now().toString().slice(-4)}`,
            name: emp.name,
            role: emp.role || "Staff",
            pin: emp.pin || "1234",
            shift: emp.shift || "P",
            score: 100,
            monthlyLateCount: 0,
            monthlyLateMinutes: 0,
            lastActionTimestamp: 0,
          });
        }
        const saved = await writeState(state, version);
        return NextResponse.json({ ok: true, ...saved }, { status: 200, headers: noCacheHeaders() });
      }

      case "DELETE_EMPLOYEE": {
        const empId = String(payload?.employeeId || "");
        state.employees = state.employees.filter((e) => e.id !== empId);
        const saved = await writeState(state, version);
        return NextResponse.json({ ok: true, ...saved }, { status: 200, headers: noCacheHeaders() });
      }

      case "RESET_LATE": {
        const targetId = payload?.employeeId ? String(payload.employeeId) : null;
        state.employees = state.employees.map((e) => {
          if (!targetId || e.id === targetId) {
            return { ...e, monthlyLateCount: 0, monthlyLateMinutes: 0 };
          }
          return e;
        });
        if (!targetId) {
          state.lastMonthReset = new Date().toISOString().slice(0, 7);
        }
        const saved = await writeState(state, version);
        return NextResponse.json({ ok: true, ...saved }, { status: 200, headers: noCacheHeaders() });
      }

      default:
        return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Terjadi kesalahan pada server";
    return NextResponse.json({ error: message }, { status: 500, headers: noCacheHeaders() });
  }
}
