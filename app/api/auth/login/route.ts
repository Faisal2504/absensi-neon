import { NextRequest, NextResponse } from "next/server";
import { getRuntimeAuthEnv } from "@/lib/request-auth";
import {
  AdminPinVerifier,
  AuthSession,
  cleanCredential,
  createSessionToken,
  readPrimaryState,
  SESSION_SECONDS,
  sessionCookie,
  verifyAdminPin,
  verifyEmployeePin,
} from "@/lib/auth-session";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const env = getRuntimeAuthEnv();
    const secret = env.AUTH_SESSION_SECRET?.trim();
    if (!secret || secret.length < 32) {
      return NextResponse.json(
        { ok: false, error: "Secret sesi server belum dikonfigurasi dengan benar." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { ok: false, error: "Data login tidak valid." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const role = body?.role;
    const rawPin = String(body?.pin ?? "").trim();
    const pin = cleanCredential(rawPin);
    if (rawPin.length > 64) {
      return NextResponse.json(
        { ok: false, error: "PIN terlalu panjang." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }
    if (!rawPin || (role !== "admin" && role !== "employee") || (role === "employee" && !pin)) {
      return NextResponse.json(
        { ok: false, error: "Data login tidak lengkap." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const state = await readPrimaryState(env);

    if (role === "admin") {
      const verifier = state.settings?.adminPinVerifier as AdminPinVerifier | undefined;
      let pinIsValid = false;
      if (verifier) {
        pinIsValid = await verifyAdminPin(rawPin, verifier, secret);
      } else {
        const configuredPin = env.FAST_ABSENSI_ADMIN_PIN?.trim() || "";
        if (configuredPin.length < 16) {
          return NextResponse.json(
            { ok: false, error: "FAST_ABSENSI_ADMIN_PIN harus diatur sebagai secret server minimal 16 karakter." },
            { status: 503, headers: { "Cache-Control": "no-store" } }
          );
        }
        pinIsValid = rawPin === configuredPin;
      }
      if (!pinIsValid) {
        return NextResponse.json(
          { ok: false, error: "PIN Admin salah." },
          { status: 401, headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    let session: AuthSession;
    let publicUser: Record<string, string>;

    if (role === "admin") {
      const adminId = String(state.settings?.adminId || "ADMIN-0000").trim();
      const now = Math.floor(Date.now() / 1000);
      session = { role: "admin", adminId, iat: now, exp: now + SESSION_SECONDS };
      publicUser = { role: "admin", adminId };
    } else {
      const query = String(body?.identity || "").trim();
      if (!query) {
        return NextResponse.json(
          { ok: false, error: "ID atau nama karyawan wajib diisi." },
          { status: 400, headers: { "Cache-Control": "no-store" } }
        );
      }
      const q = cleanCredential(query);
      const employees = Array.isArray(state.employees) ? state.employees : [];
      const matches = await Promise.all(
        employees.map(async (employee: any) => {
          const verifier = employee?.pinVerifier;
          const pinIsValid = verifier
            ? await verifyEmployeePin(rawPin, verifier)
            : cleanCredential(employee?.pin) === pin;
          if (!pinIsValid) return false;
          const id = cleanCredential(employee?.id);
          const name = cleanCredential(employee?.name);
          return id === q || name === q;
        })
      );
      const matchedEmployees = employees.filter((_: any, index: number) => matches[index]);
      const match = matchedEmployees.length === 1 ? matchedEmployees[0] : null;
      if (!match) {
        return NextResponse.json(
          { ok: false, error: "ID/Nama Karyawan atau Kode PIN tidak cocok." },
          { status: 401, headers: { "Cache-Control": "no-store" } }
        );
      }
      const now = Math.floor(Date.now() / 1000);
      session = {
        role: "employee",
        empId: String(match.id),
        empName: String(match.name || ""),
        iat: now,
        exp: now + SESSION_SECONDS,
      };
      publicUser = { role: "employee", empId: session.empId!, empName: session.empName! };
    }

    const token = await createSessionToken(session, secret);
    const response = NextResponse.json({ ok: true, user: publicUser });
    response.headers.set("Set-Cookie", sessionCookie(token));
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Login server gagal." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
