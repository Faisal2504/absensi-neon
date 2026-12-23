import { NextRequest, NextResponse } from "next/server";
import { getRequestSession, isSameOriginRequest } from "@/lib/request-auth";
import { readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
  Pragma: "no-cache",
  Expires: "0",
};

function publicState(state: Record<string, any>, empId: string) {
  const safe = { ...state };
  delete safe.deletedEmployeeIds;
  delete safe.restoredEmployeeIds;
  for (const key of ["employees", "karyawan"]) {
    if (!Array.isArray(safe[key])) continue;
    safe[key] = safe[key]
      .filter((employee: any) => String(employee?.id || employee?.empId || "") === empId)
      .map((employee: any) => {
        const copy = { ...employee };
        delete copy.pin;
        delete copy.pinCode;
        delete copy.password;
        delete copy.passcode;
        delete copy.pinVerifier;
        return copy;
      });
  }
  delete safe.departureBoards;
  delete safe.departureBoardsUpdatedAt;
  if (safe.settings && typeof safe.settings === "object") {
    safe.settings = { ...safe.settings };
    delete safe.settings.adminPin;
    delete safe.settings.adminPassword;
    delete safe.settings.adminPinVerifier;
    delete safe.settings.boardAnnouncement;
    delete safe.settings.mpiQrToken;
    delete safe.settings.qrAttendanceEnabled;
  }
  const isOwnRecord = (record: any) =>
    String(record?.empId ?? record?.id_karyawan ?? record?.employeeId ?? "") === empId;
  for (const key of ["records", "lateAlerts", "absensi"]) {
    if (Array.isArray(safe[key])) safe[key] = safe[key].filter(isOwnRecord);
  }
  return safe;
}

function adminState(state: Record<string, any>) {
  const safe = { ...state };
  safe.employees = (Array.isArray(safe.employees) ? safe.employees : []).map((employee: any) => {
    const copy = { ...employee };
    delete copy.pin;
    delete copy.pinCode;
    delete copy.password;
    delete copy.passcode;
    delete copy.pinVerifier;
    return copy;
  });
  if (safe.settings && typeof safe.settings === "object") {
    safe.settings = { ...safe.settings };
    delete safe.settings.adminPinVerifier;
  }
  return safe;
}

export async function GET(req: NextRequest) {
  try {
    const { session } = await getRequestSession(req);
    if (!session) {
      return NextResponse.json(
        { ok: false, error: "Sesi login diperlukan." },
        { status: 401, headers: NO_CACHE_HEADERS }
      );
    }
    const result = await readUnifiedState();
    return NextResponse.json(
      {
        ...result,
        state:
          session.role === "admin"
            ? adminState(result.state)
            : publicState(result.state, session.empId || ""),
      },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Gagal memuat state terpadu" },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { session } = await getRequestSession(req);
    if (!session) {
      return NextResponse.json(
        { ok: false, error: "Sesi login diperlukan." },
        { status: 401, headers: NO_CACHE_HEADERS }
      );
    }
    if (session.role !== "admin") {
      return NextResponse.json(
        { ok: false, error: "Akses Admin diperlukan." },
        { status: 403, headers: NO_CACHE_HEADERS }
      );
    }
    if (!isSameOriginRequest(req)) {
      return NextResponse.json(
        { ok: false, error: "Permintaan lintas situs ditolak." },
        { status: 403, headers: NO_CACHE_HEADERS }
      );
    }
    const body = await req.json();
    const result = await writeUnifiedState({
      state: body?.state || body,
      role: "admin",
      replaceAll: Boolean(body?.replaceAll),
      serverCode: body?.serverCode,
      canonicalUrl: body?.canonicalUrl,
    });
    return NextResponse.json(
      { ...result, state: adminState(result.state) },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Gagal menyimpan state terpadu" },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
