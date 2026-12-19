import { NextRequest, NextResponse } from "next/server";
import { getRuntimeAuthEnv } from "@/lib/request-auth";
import {
  AdminPinVerifier,
  createAdminPinVerifier,
  getSessionFromRequest,
  verifyAdminPin,
} from "@/lib/auth-session";
import { readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const noCache = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("Origin");
    if (origin && origin !== request.nextUrl.origin) {
      return NextResponse.json(
        { ok: false, error: "Permintaan tidak diizinkan." },
        { status: 403, headers: noCache }
      );
    }

    const env = getRuntimeAuthEnv();
    const secret = env.AUTH_SESSION_SECRET?.trim();
    if (!secret || secret.length < 32) {
      return NextResponse.json(
        { ok: false, error: "Secret sesi server belum dikonfigurasi dengan benar." },
        { status: 503, headers: noCache }
      );
    }

    const session = await getSessionFromRequest(request, secret);
    if (session?.role !== "admin") {
      return NextResponse.json(
        { ok: false, error: "Sesi Admin diperlukan." },
        { status: 401, headers: noCache }
      );
    }

    const body = await request.json().catch(() => null);
    const currentPin = String(body?.currentPin ?? "").trim();
    const newPin = String(body?.newPin ?? "").trim();
    if (!currentPin || currentPin.length > 64 || newPin.length < 16 || newPin.length > 64) {
      return NextResponse.json(
        { ok: false, error: "PIN saat ini wajib diisi; PIN baru harus 16–64 karakter." },
        { status: 400, headers: noCache }
      );
    }
    if (currentPin === newPin) {
      return NextResponse.json(
        { ok: false, error: "PIN baru harus berbeda dari PIN saat ini." },
        { status: 400, headers: noCache }
      );
    }

    const { state } = await readUnifiedState();
    const settings = state.settings && typeof state.settings === "object" ? state.settings : {};
    const verifier = settings.adminPinVerifier as AdminPinVerifier | undefined;
    let currentPinIsValid = false;
    if (verifier) {
      currentPinIsValid = await verifyAdminPin(currentPin, verifier, secret);
    } else {
      const configuredPin = env.FAST_ABSENSI_ADMIN_PIN?.trim() || "";
      if (configuredPin.length < 16) {
        return NextResponse.json(
          { ok: false, error: "PIN admin awal belum tersedia di secret Production Cloudflare." },
          { status: 503, headers: noCache }
        );
      }
      currentPinIsValid = currentPin === configuredPin;
    }
    if (!currentPinIsValid) {
      return NextResponse.json(
        { ok: false, error: "PIN Admin saat ini salah." },
        { status: 401, headers: noCache }
      );
    }

    const nextSettings = {
      ...settings,
      adminPinVerifier: await createAdminPinVerifier(newPin, secret),
    };
    delete nextSettings.adminPin;
    delete nextSettings.adminPassword;
    await writeUnifiedState({
      state: { ...state, settings: nextSettings },
      role: "admin",
    });

    return NextResponse.json({ ok: true }, { headers: noCache });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "PIN Admin gagal diperbarui." },
      { status: 500, headers: noCache }
    );
  }
}
