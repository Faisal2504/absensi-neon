import { NextRequest, NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RoleType = "ADMIN" | "MANAGER" | "STAFF";
type ShiftCode = "P" | "S" | "M" | "P/M" | "OFF";
type DayKey =
  | "Senin"
  | "Selasa"
  | "Rabu"
  | "Kamis"
  | "Jumat"
  | "Sabtu"
  | "Minggu";
type WeeklyScheduleMap = Record<DayKey, ShiftCode>;

interface EmployeeRecord {
  id: number;
  emp_code: string;
  full_name: string;
  role: RoleType;
  department: string;
  pin_code: string;
  shift_start_time?: string;
  weekly_schedule?: WeeklyScheduleMap;
  qr_enabled?: boolean;
}

interface LocationRecord {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
}

interface PunchRecord {
  id?: number;
  client_uuid: string;
  employee_id: number;
  entry_type: "CLOCK_IN" | "CLOCK_OUT";
  punched_at: string;
  is_offline_sync?: boolean;
  qr_code?: string;
  mode?: string;
  notes?: string;
  latitude?: number | null;
  longitude?: number | null;
  distance_meters?: number | null;
  is_within_geofence?: boolean;
  selfie_data?: string | null;
  face_detected?: boolean;
  auth_seal?: string;
  full_name?: string;
  emp_code?: string;
  device_info?: string;
}

interface SchedulePosterRecord {
  fileName: string;
  uploadedAt: string;
  uploadedBy: string;
  imageDataUrl: string;
  pdfDataUrl?: string;
  summaryRows?: unknown[];
}

interface ServerStore {
  officeQr: string;
  employees: EmployeeRecord[];
  locations: LocationRecord[];
  entries: PunchRecord[];
  weeklySchedules: Record<string, WeeklyScheduleMap>;
  qrPerEmployee: Record<string, boolean>;
  qrNotifications: Record<string, string>;
  pinMap: Record<string, string>;
  schedulePoster: SchedulePosterRecord | null;
  posterCleared: boolean;
}

const DEFAULT_WEEKLY: WeeklyScheduleMap = {
  Senin: "P",
  Selasa: "P",
  Rabu: "P",
  Kamis: "P",
  Jumat: "P",
  Sabtu: "P",
  Minggu: "OFF",
};

const DEFAULT_STORE: ServerStore = {
  officeQr: "ABSENSI-KANTOR-MPI-BTG",
  employees: [
    {
      id: 1,
      emp_code: "ADM-001",
      full_name: "Admin Operasional",
      role: "ADMIN",
      department: "Administrator",
      pin_code: "0000",
      shift_start_time: "07.00",
      weekly_schedule: { ...DEFAULT_WEEKLY },
      qr_enabled: true,
    },
    {
      id: 2,
      emp_code: "MGR-001",
      full_name: "Manager Operasional",
      role: "MANAGER",
      department: "Manajemen",
      pin_code: "2026",
      shift_start_time: "07.00",
      weekly_schedule: { ...DEFAULT_WEEKLY },
      qr_enabled: true,
    },
    {
      id: 3,
      emp_code: "AP-SCRTY-MPI.22112026.0001",
      full_name: "ANGGAR PERMADI",
      role: "STAFF",
      department: "Security Dormitory Batang",
      pin_code: "1001",
      shift_start_time: "07.00",
      weekly_schedule: { ...DEFAULT_WEEKLY },
      qr_enabled: false,
    },
    {
      id: 4,
      emp_code: "DDS-SCRTY-MPI.22112026.0002",
      full_name: "DANAR SETIAN SUGIYANTO",
      role: "STAFF",
      department: "Security Dormitory Batang",
      pin_code: "0002",
      shift_start_time: "15.00",
      weekly_schedule: {
        ...DEFAULT_WEEKLY,
        Senin: "S",
        Selasa: "S",
        Rabu: "S",
        Kamis: "S",
        Jumat: "S",
        Sabtu: "S",
      },
      qr_enabled: false,
    },
    {
      id: 5,
      emp_code: "JRA-SCRTY-MPI.22112026.0003",
      full_name: "JULDA REKSA ADI",
      role: "STAFF",
      department: "Security Dormitory Batang",
      pin_code: "0003",
      shift_start_time: "23.00",
      weekly_schedule: {
        ...DEFAULT_WEEKLY,
        Senin: "M",
        Selasa: "M",
        Rabu: "M",
        Kamis: "M",
        Jumat: "M",
        Sabtu: "M",
      },
      qr_enabled: false,
    },
    {
      id: 6,
      emp_code: "LJ-SCRTY-MPI.22112026.0004",
      full_name: "LATIF JUNIYANTON",
      role: "STAFF",
      department: "Security Dormitory Batang",
      pin_code: "0004",
      shift_start_time: "07.00",
      weekly_schedule: { ...DEFAULT_WEEKLY },
      qr_enabled: false,
    },
  ],
  locations: [
    {
      id: 1,
      name: "Kantor Utama",
      latitude: -6.9148609,
      longitude: 109.744683,
      radius_meters: 150,
    },
  ],
  entries: [],
  weeklySchedules: {},
  qrPerEmployee: {},
  qrNotifications: {},
  pinMap: {
    "ADM-001": "0000",
    "MGR-001": "2026",
    "AP-SCRTY-MPI.22112026.0001": "1001",
    "DDS-SCRTY-MPI.22112026.0002": "0002",
    "JRA-SCRTY-MPI.22112026.0003": "0003",
    "LJ-SCRTY-MPI.22112026.0004": "0004",
  },
  schedulePoster: null,
  posterCleared: false,
};

const globalForAbsen = globalThis as unknown as {
  __absensiMemoryStore?: ServerStore;
  __neonSchemaReady?: boolean;
};

function getMemoryStore(): ServerStore {
  if (!globalForAbsen.__absensiMemoryStore) {
    globalForAbsen.__absensiMemoryStore = JSON.parse(
      JSON.stringify(DEFAULT_STORE)
    ) as ServerStore;
  }
  return globalForAbsen.__absensiMemoryStore;
}

function sanitizePostgresUri(raw?: string): string {
  if (!raw) return "";
  let cleaned = String(raw).trim();
  const match = cleaned.match(/postgres(?:ql)?:\/\/[^\s'"]+/i);
  if (match) {
    cleaned = match[0];
  } else {
    cleaned = cleaned.replace(/^psql\s+/i, "").replace(/^['"]|['"]$/g, "");
  }
  if (
    !cleaned.startsWith("postgres://") &&
    !cleaned.startsWith("postgresql://")
  ) {
    return "";
  }
  try {
    const u = new URL(cleaned);
    u.searchParams.delete("channel_binding");
    if (!u.searchParams.has("sslmode")) {
      u.searchParams.set("sslmode", "require");
    }
    return u.toString();
  } catch {
    return cleaned;
  }
}

function resolveDatabaseUrl(): string {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.NEON_DATABASE_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.DATABASE_URL_UNPOOLED,
    process.env.POSTGRES_URL_NON_POOLING,
  ];
  for (const raw of candidates) {
    const valid = sanitizePostgresUri(raw);
    if (valid) return valid;
  }
  for (const [key, val] of Object.entries(process.env)) {
    if (/postgres|neon|database_url/i.test(key)) {
      const valid = sanitizePostgresUri(val);
      if (valid) return valid;
    }
  }
  return "";
}

async function ensureNeonSchemaAndLoad(): Promise<{
  store: ServerStore;
  dbConnected: boolean;
  dbError?: string;
}> {
  const mem = getMemoryStore();
  const dbUrl = resolveDatabaseUrl();
  if (!dbUrl) {
    return {
      store: mem,
      dbConnected: false,
      dbError:
        "DATABASE_URL belum diatur di Vercel Environment Variables (tambahkan DATABASE_URL Neon lalu Redeploy).",
    };
  }

  try {
    const sql = neon(dbUrl);

    if (!globalForAbsen.__neonSchemaReady) {
      await sql`
        CREATE TABLE IF NOT EXISTS absensi_app_state (
          id INTEGER PRIMARY KEY,
          state_json JSONB NOT NULL,
          updated_at TIMESTAMPTZ DEFAULT NOW()
        )
      `;
      globalForAbsen.__neonSchemaReady = true;
    }

    const rows = await sql`
      SELECT state_json FROM absensi_app_state WHERE id = 1 LIMIT 1
    `;

    if (Array.isArray(rows) && rows.length > 0 && rows[0]?.state_json) {
      const rawJson = rows[0].state_json;
      const saved = (
        typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson
      ) as Partial<ServerStore>;

      const merged: ServerStore = {
        ...mem,
        ...saved,
        employees:
          Array.isArray(saved.employees) && saved.employees.length > 0
            ? saved.employees
            : mem.employees,
        locations:
          Array.isArray(saved.locations) && saved.locations.length > 0
            ? saved.locations
            : mem.locations,
        entries: Array.isArray(saved.entries) ? saved.entries : mem.entries,
        weeklySchedules:
          saved.weeklySchedules && typeof saved.weeklySchedules === "object"
            ? saved.weeklySchedules
            : mem.weeklySchedules,
        qrPerEmployee:
          saved.qrPerEmployee && typeof saved.qrPerEmployee === "object"
            ? saved.qrPerEmployee
            : mem.qrPerEmployee,
        qrNotifications:
          saved.qrNotifications && typeof saved.qrNotifications === "object"
            ? saved.qrNotifications
            : mem.qrNotifications,
        pinMap:
          saved.pinMap && typeof saved.pinMap === "object"
            ? saved.pinMap
            : mem.pinMap,
        schedulePoster: saved.posterCleared
          ? null
          : saved.schedulePoster ?? mem.schedulePoster,
        posterCleared: Boolean(saved.posterCleared),
      };

      globalForAbsen.__absensiMemoryStore = merged;
      return { store: merged, dbConnected: true };
    }

    const initialPayload = JSON.stringify(mem);
    await sql`
      INSERT INTO absensi_app_state (id, state_json, updated_at)
      VALUES (1, ${initialPayload}::jsonb, NOW())
      ON CONFLICT (id) DO NOTHING
    `;
    return { store: mem, dbConnected: true };
  } catch (err) {
    return {
      store: mem,
      dbConnected: false,
      dbError: err instanceof Error ? err.message : "Koneksi Neon gagal",
    };
  }
}

async function persistStore(store: ServerStore): Promise<boolean> {
  globalForAbsen.__absensiMemoryStore = store;
  const dbUrl = resolveDatabaseUrl();
  if (!dbUrl) return false;

  try {
    const sql = neon(dbUrl);
    if (!globalForAbsen.__neonSchemaReady) {
      await sql`
        CREATE TABLE IF NOT EXISTS absensi_app_state (
          id INTEGER PRIMARY KEY,
          state_json JSONB NOT NULL,
          updated_at TIMESTAMPTZ DEFAULT NOW()
        )
      `;
      globalForAbsen.__neonSchemaReady = true;
    }

    const serialized = JSON.stringify(store);
    await sql`
      INSERT INTO absensi_app_state (id, state_json, updated_at)
      VALUES (1, ${serialized}::jsonb, NOW())
      ON CONFLICT (id) DO UPDATE
      SET state_json = EXCLUDED.state_json, updated_at = NOW()
    `;
    return true;
  } catch {
    return false;
  }
}

function buildStateResponse(
  store: ServerStore,
  dbConnected: boolean,
  extra: Record<string, unknown> = {}
) {
  return NextResponse.json({
    ok: true,
    dbConnected,
    officeQr: store.officeQr,
    employees: store.employees,
    locations: store.locations,
    entries: store.entries,
    weeklySchedules: store.weeklySchedules,
    qrPerEmployee: store.qrPerEmployee,
    qrNotifications: store.qrNotifications,
    pinMap: store.pinMap,
    schedulePoster: store.posterCleared ? null : store.schedulePoster,
    posterCleared: store.posterCleared,
    ...extra,
  });
}

export async function GET() {
  const { store, dbConnected, dbError } = await ensureNeonSchemaAndLoad();
  return buildStateResponse(store, dbConnected, dbError ? { dbError } : {});
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || "");
    const payload =
      body?.payload && typeof body.payload === "object"
        ? (body.payload as Record<string, unknown>)
        : {};

    const { store, dbConnected } = await ensureNeonSchemaAndLoad();
    let syncedCount = 0;
    const syncedUuids: string[] = [];

    if (action === "SUBMIT_PUNCH") {
      const punches = Array.isArray(body?.punches)
        ? (body.punches as PunchRecord[])
        : [];
      const existingUuids = new Set(store.entries.map((e) => e.client_uuid));

      for (const p of punches) {
        const uuid =
          String(p.client_uuid || "").trim() ||
          `srv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        syncedUuids.push(uuid);
        if (!existingUuids.has(uuid)) {
          existingUuids.add(uuid);
          const nextId =
            store.entries.reduce((m, item) => Math.max(m, item.id || 0), 0) + 1;
          store.entries.unshift({
            ...p,
            id: nextId,
            client_uuid: uuid,
            entry_type:
              String(p.entry_type).toUpperCase() === "CLOCK_OUT"
                ? "CLOCK_OUT"
                : "CLOCK_IN",
            punched_at: p.punched_at || new Date().toISOString(),
            is_offline_sync: false,
          });
          syncedCount++;
        } else {
          store.entries = store.entries.map((item) =>
            item.client_uuid === uuid ? { ...item, is_offline_sync: false } : item
          );
        }
      }
    } else if (action === "UPDATE_ENTRY") {
      const uuid = String(payload.client_uuid || "");
      const id = Number(payload.id || 0);
      store.entries = store.entries.map((item) => {
        const match =
          (uuid && item.client_uuid === uuid) || (id > 0 && item.id === id);
        if (!match) return item;
        return {
          ...item,
          entry_type:
            String(payload.entry_type || item.entry_type).toUpperCase() ===
            "CLOCK_OUT"
              ? "CLOCK_OUT"
              : "CLOCK_IN",
          punched_at: String(payload.punched_at || item.punched_at),
          notes:
            payload.notes !== undefined ? String(payload.notes) : item.notes,
        };
      });
    } else if (action === "DELETE_ENTRY") {
      const uuid = String(payload.client_uuid || "");
      const id = Number(payload.id || 0);
      store.entries = store.entries.filter(
        (item) =>
          !(
            (uuid && item.client_uuid === uuid) ||
            (id > 0 && item.id === id)
          )
      );
    } else if (action === "SAVE_EMPLOYEE") {
      const code = String(payload.emp_code || "")
        .trim()
        .toUpperCase();
      const name = String(payload.full_name || "").trim();
      const pin = String(payload.pin_code ?? "").trim();
      if (code && name) {
        const roleRaw = String(payload.role || "STAFF").toUpperCase();
        const role: RoleType =
          roleRaw === "ADMIN" || roleRaw === "MANAGER" ? roleRaw : "STAFF";
        const weekly =
          payload.weekly_schedule && typeof payload.weekly_schedule === "object"
            ? (payload.weekly_schedule as WeeklyScheduleMap)
            : { ...DEFAULT_WEEKLY };

        store.weeklySchedules[code] = weekly;
        if (pin) {
          store.pinMap[code] = pin;
        }
        if (payload.qr_enabled !== undefined) {
          store.qrPerEmployee[code] = Boolean(payload.qr_enabled);
        }

        const idx = store.employees.findIndex(
          (e) =>
            e.emp_code.toUpperCase() === code ||
            (Number(payload.id || 0) > 0 && e.id === Number(payload.id))
        );
        const record: EmployeeRecord = {
          id:
            idx >= 0
              ? store.employees[idx].id
              : Number(payload.id) || Date.now(),
          emp_code: code,
          full_name: name,
          role,
          department: String(
            payload.department || "Security Dormitory Batang"
          ),
          pin_code: pin || (idx >= 0 ? store.employees[idx].pin_code : "1001"),
          shift_start_time: String(payload.shift_start_time || "07.00"),
          weekly_schedule: weekly,
          qr_enabled:
            payload.qr_enabled !== undefined
              ? Boolean(payload.qr_enabled)
              : idx >= 0
              ? Boolean(store.employees[idx].qr_enabled)
              : false,
        };

        if (idx >= 0) {
          store.employees[idx] = { ...store.employees[idx], ...record };
        } else {
          store.employees.push(record);
        }
      }
    } else if (action === "DELETE_EMPLOYEE") {
      const code = String(payload.emp_code || "")
        .trim()
        .toUpperCase();
      const id = Number(payload.id || 0);
      store.employees = store.employees.filter(
        (e) =>
          !((code && e.emp_code.toUpperCase() === code) || (id > 0 && e.id === id))
      );
      if (code) {
        delete store.pinMap[code];
        delete store.qrPerEmployee[code];
      }
    } else if (action === "SAVE_LOCATION") {
      const lat = Number(payload.latitude);
      const lng = Number(payload.longitude);
      const rad = Math.max(150, Math.round(Number(payload.radius_meters) || 150));
      if (!isNaN(lat) && !isNaN(lng)) {
        store.locations = [
          {
            id: Number(payload.id) || 1,
            name: String(payload.name || "Kantor Utama"),
            latitude: lat,
            longitude: lng,
            radius_meters: rad,
          },
        ];
      }
    } else if (action === "SAVE_QR") {
      const nextQr = String(payload.qrCode || "")
        .trim()
        .toUpperCase();
      if (nextQr) store.officeQr = nextQr;
    } else if (action === "SET_EMPLOYEE_QR_MODE") {
      const code = String(payload.emp_code || "")
        .trim()
        .toUpperCase();
      const enabled = Boolean(payload.qr_enabled);
      if (code) {
        store.qrPerEmployee[code] = enabled;
        if (typeof payload.notification === "string") {
          store.qrNotifications[code] = payload.notification;
        }
        store.employees = store.employees.map((e) =>
          e.emp_code.toUpperCase() === code ? { ...e, qr_enabled: enabled } : e
        );
      }
    } else if (action === "SAVE_SCHEDULE_POSTER") {
      const poster = payload.poster as SchedulePosterRecord | undefined;
      if (poster && poster.imageDataUrl) {
        store.posterCleared = false;
        store.schedulePoster = poster;
      }
    } else if (action === "DELETE_SCHEDULE_POSTER") {
      store.posterCleared = true;
      store.schedulePoster = null;
    } else if (action === "VERIFY_LOGIN") {
      const codeOrName = String(payload.emp_code || "")
        .trim()
        .toUpperCase();
      const pin = String(payload.pin_code ?? "").trim();
      const matched = store.employees.find((e) => {
        const empCode = e.emp_code.toUpperCase();
        const empPin = String(store.pinMap[empCode] ?? e.pin_code ?? "").trim();
        return (
          (empCode === codeOrName || e.full_name.toUpperCase() === codeOrName) &&
          empPin === pin
        );
      });
      const saved = await persistStore(store);
      return buildStateResponse(store, dbConnected || saved, {
        matchedEmployee: matched || null,
      });
    } else if (action === "AI_GEMINI_SYNC_SCHEDULE") {
      const p =
        body?.payload && typeof body.payload === "object"
          ? (body.payload as Record<string, unknown>)
          : {};
      if (p.weeklySchedules && typeof p.weeklySchedules === "object") {
        store.weeklySchedules = {
          ...store.weeklySchedules,
          ...(p.weeklySchedules as Record<string, WeeklyScheduleMap>),
        };
      }
      if (p.posterCleared) {
        store.posterCleared = true;
        store.schedulePoster = null;
      } else if (
        p.poster &&
        typeof p.poster === "object" &&
        (p.poster as SchedulePosterRecord).imageDataUrl
      ) {
        store.posterCleared = false;
        store.schedulePoster = p.poster as SchedulePosterRecord;
      }
    }

    const savedToDb = await persistStore(store);
    return buildStateResponse(store, dbConnected || savedToDb, {
      syncedCount,
      syncedUuids,
    });
  } catch (err) {
    const store = getMemoryStore();
    return NextResponse.json(
      {
        ok: false,
        dbConnected: false,
        error: err instanceof Error ? err.message : "Kesalahan server",
        employees: store.employees,
        locations: store.locations,
        entries: store.entries,
      },
      { status: 500 }
    );
  }
}
