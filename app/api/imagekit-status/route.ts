import { NextRequest, NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { AuthEnv, getSessionFromRequest } from "@/lib/auth-session";

export const runtime = "edge";
export const dynamic = "force-dynamic";

type ImageKitEnv = AuthEnv & {
  IMAGEKIT_URL_ENDPOINT?: string;
  IMAGEKIT_PUBLIC_KEY?: string;
  IMAGEKIT_PRIVATE_KEY?: string;
};

export async function GET(request: NextRequest) {
  try {
    let cf:any={};try{cf=getRequestContext()?.env||{}}catch{}const env={...process.env,...cf} as unknown as ImageKitEnv;
    const secret = env.AUTH_SESSION_SECRET?.trim();
    if (!secret || secret.length < 32) {
      return NextResponse.json({ ok: false, error: "Sesi server belum siap." }, { status: 503 });
    }
    const session = await getSessionFromRequest(request, secret);
    if (session?.role !== "admin") {
      return NextResponse.json({ ok: false, error: "Akses khusus Admin diperlukan." }, { status: 401 });
    }

    const endpoint = env.IMAGEKIT_URL_ENDPOINT?.trim() || "";
    const endpointValid = /^https:\/\/ik\.imagekit\.io\/[a-zA-Z0-9_-]+\/?$/.test(endpoint);
    const configured = Boolean(endpointValid && env.IMAGEKIT_PUBLIC_KEY?.trim() && env.IMAGEKIT_PRIVATE_KEY?.trim());

    return NextResponse.json({
      ok: configured,
      imagekitConfigured: configured,
      endpointValid,
      publicKeyConfigured: Boolean(env.IMAGEKIT_PUBLIC_KEY?.trim()),
      privateKeyConfigured: Boolean(env.IMAGEKIT_PRIVATE_KEY?.trim()),
    }, { status: configured ? 200 : 503, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, error: "Pemeriksaan ImageKit gagal." }, { status: 500 });
  }
}
