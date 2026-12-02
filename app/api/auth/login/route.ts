import { NextRequest, NextResponse } from "next/server";
import {
  AppRole,
  createSession,
  requireSameOrigin,
  setSessionCookie,
  verifyPin,
} from "@/lib/server-auth";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const ROLE_HASH_ENV: Record<"ADMIN" | "MANAGER", string> = {
  ADMIN: "FAST_ABSENSI_ADMIN_PIN_HASH",
  MANAGER: "FAST_ABSENSI_MANAGER_PIN_HASH",
};

export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  try {
    const body = await request.json();
    const role = String(body?.role || "").toUpperCase();
    const pin = String(body?.pin || "");

    if (role !== "ADMIN" && role !== "MANAGER") {
      return NextResponse.json(
        { ok: false, error: "Peran login tidak valid." },
        { status: 400 }
      );
    }
    if (!/^\d{4,12}$/.test(pin)) {
      return NextResponse.json(
        { ok: false, error: "PIN harus 4 sampai 12 angka." },
        { status: 400 }
      );
    }

    const hash = process.env[ROLE_HASH_ENV[role]];
    if (!hash) {
      return NextResponse.json(
        {
          ok: false,
          code: "AUTH_NOT_CONFIGURED",
          error: "Login server belum dikonfigurasi. Hash PIN Admin/Manager harus dipasang di environment staging.",
        },
        { status: 503 }
      );
    }

    if (!(await verifyPin(pin, hash))) {
      return NextResponse.json(
        { ok: false, error: "PIN tidak sesuai." },
        { status: 401 }
      );
    }

    const session = await createSession({
      userId: role.toLowerCase(),
      role: role as AppRole,
    });
    const response = NextResponse.json({
      ok: true,
      authenticated: true,
      role,
      expiresAt: session.expiresAt,
    });
    response.headers.set("Cache-Control", "no-store");
    setSessionCookie(response, session.token);
    return response;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Login gagal diproses oleh server." },
      { status: 500 }
    );
  }
}
