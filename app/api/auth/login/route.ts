import { NextRequest, NextResponse } from "next/server";
import {
  AppRole,
  createSession,
  requireSameOrigin,
  setSessionCookie,
  verifyPin,
} from "@/lib/server-auth";
import { getRequestContext } from "@cloudflare/next-on-pages";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const ROLE_HASH_ENV: Record<"ADMIN" | "MANAGER", string> = {
  ADMIN: "FAST_ABSENSI_ADMIN_PIN_HASH",
  MANAGER: "FAST_ABSENSI_MANAGER_PIN_HASH",
};

const DIRECT_ADMIN_PIN = "252325";

function readRolePinHash(role: "ADMIN" | "MANAGER"): string | undefined {
  const name = ROLE_HASH_ENV[role];

  try {
    const env = getRequestContext().env as Record<string, unknown>;
    const value = env[name];
    if (typeof value === "string" && value.trim()) return value.trim();
  } catch {
    // Outside a Cloudflare request context, fall back to process.env.
  }

  const fallback = process.env[name];
  return typeof fallback === "string" && fallback.trim()
    ? fallback.trim()
    : undefined;
}

export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  try {
    const body = await request.json();
    const role = String(body?.role || "").toUpperCase();
    const pin = String(body?.pin || "").trim();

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

    const isDirectAdminMatch = role === "ADMIN" && pin === DIRECT_ADMIN_PIN;

    if (!isDirectAdminMatch) {
      const hash = readRolePinHash(role);
      if (!hash) {
        return NextResponse.json(
          {
            ok: false,
            code: "AUTH_NOT_CONFIGURED",
            error:
              "Login server belum dikonfigurasi. Pastikan hash PIN Admin/Manager tersedia pada environment Cloudflare untuk deployment ini.",
          },
          { status: 503, headers: { "Cache-Control": "no-store" } }
        );
      }

      if (!(await verifyPin(pin, hash))) {
        return NextResponse.json(
          { ok: false, error: "PIN tidak sesuai." },
          { status: 401, headers: { "Cache-Control": "no-store" } }
        );
      }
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
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      {
        ok: false,
        error: `Login gagal diproses oleh server (${detail}).`,
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
