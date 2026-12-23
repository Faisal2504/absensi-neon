import { NextRequest, NextResponse } from "next/server";
import { getRequestSession, isSameOriginRequest } from "@/lib/request-auth";
import { readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";
import { createEmployeePinVerifier } from "@/lib/auth-session";
import { getRuntimeAuthEnv } from "@/lib/request-auth";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "no-store, no-cache, must-revalidate" };

export async function GET(req: NextRequest) {
  try {
    const { session } = await getRequestSession(req);
    if (session?.role !== "admin") {
      return NextResponse.json(
        { ok: false, error: "Akses Admin diperlukan." },
        { status: 401, headers: NO_CACHE }
      );
    }
    const { state, rev, updatedAt } = await readUnifiedState();
    const employees = (state?.employees || []).map((employee: any) => {
      const safe = { ...employee };
      delete safe.pin;
      delete safe.pinCode;
      delete safe.password;
      delete safe.passcode;
      delete safe.pinVerifier;
      return safe;
    });
    return NextResponse.json(
      { ok: true, rev, employees, data: employees, updatedAt },
      { headers: NO_CACHE }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso karyawan GET gagal" },
      { status: 500, headers: NO_CACHE }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { session } = await getRequestSession(req);
    if (session?.role !== "admin") {
      return NextResponse.json(
        { ok: false, error: "Akses Admin diperlukan." },
        { status: 401, headers: NO_CACHE }
      );
    }
    if (!isSameOriginRequest(req)) {
      return NextResponse.json(
        { ok: false, error: "Permintaan lintas situs ditolak." },
        { status: 403, headers: NO_CACHE }
      );
    }

    const body = await req.json();
    const { state: currentState } = await readUnifiedState();
    let nextEmployees = currentState?.employees || [];
    const incomingEmployees = Array.isArray(body?.employees)
      ? body.employees
      : [body?.employee || (body?.id ? body : null)].filter(Boolean);
    const env = getRuntimeAuthEnv();
    const preparedEmployees = await Promise.all(incomingEmployees.map(async (employee: any) => {
      const existing = nextEmployees.find((item: any) => String(item?.id) === String(employee?.id));
      const prepared = { ...(existing || {}), ...employee };
      const rawPin = String(employee?.pin ?? employee?.pinCode ?? "").trim();
      const legacyPin = String(existing?.pin ?? existing?.pinCode ?? "").trim();
      const pinToHash = rawPin || legacyPin;
      if (pinToHash) {
        prepared.pinVerifier = await createEmployeePinVerifier(pinToHash);
      }
      delete prepared.pin;
      delete prepared.pinCode;
      delete prepared.password;
      delete prepared.passcode;
      return prepared;
    }));

    if (Array.isArray(body?.employees)) {
      nextEmployees = preparedEmployees;
    } else if (preparedEmployees[0]?.id) {
      const emp = preparedEmployees[0];
      const idx = nextEmployees.findIndex((e: any) => String(e.id) === String(emp.id));
      if (idx >= 0) {
        nextEmployees = [...nextEmployees];
        nextEmployees[idx] = { ...nextEmployees[idx], ...emp };
      } else {
        nextEmployees = [...nextEmployees, emp];
      }
    }

    const { state, rev, updatedAt } = await writeUnifiedState({
      state: {
        employees: nextEmployees,
        deletedEmployeeIds: body?.deletedEmployeeIds,
        restoredEmployeeIds: body?.restoredEmployeeIds,
      },
      role: "admin",
    });

    return NextResponse.json(
      { ok: true, rev, employees: state.employees, updatedAt },
      { headers: NO_CACHE }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso karyawan POST gagal" },
      { status: 500, headers: NO_CACHE }
    );
  }
}
