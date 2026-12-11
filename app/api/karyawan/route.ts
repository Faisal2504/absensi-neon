import { NextRequest, NextResponse } from "next/server";
import { readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { state, updatedAt } = await readUnifiedState();
    const employees = state?.employees || [];
    return NextResponse.json({ ok: true, employees, data: employees, updatedAt });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso karyawan GET gagal" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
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

    const { state, updatedAt } = await writeUnifiedState({ state: { employees: nextEmployees }, role: "admin" });
    return NextResponse.json({ ok: true, employees: state.employees, updatedAt });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso karyawan POST gagal" },
      { status: 500 }
    );
  }
}
