import { NextRequest, NextResponse } from "next/server";
import { getRequestSession, isSameOriginRequest } from "@/lib/request-auth";
import { readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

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
    const employees = state?.employees || [];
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

    if (Array.isArray(body?.employees)) {
      nextEmployees = body.employees;
    } else {
      const emp = body?.employee || (body?.id ? body : null);
      if (emp?.id) {
        const idx = nextEmployees.findIndex((e: any) => String(e.id) === String(emp.id));
        if (idx >= 0) {
          nextEmployees = [...nextEmployees];
          nextEmployees[idx] = { ...nextEmployees[idx], ...emp };
        } else {
          nextEmployees = [...nextEmployees, emp];
        }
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
