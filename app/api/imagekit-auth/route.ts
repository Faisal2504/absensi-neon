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

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
  });
}

async function requireUploadSession(request: NextRequest, env: ImageKitEnv) {
  const secret = env.AUTH_SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) return null;
  const session = await getSessionFromRequest(request, secret);
  return session?.role === "admin" || session?.role === "employee" ? session : null;
}

export async function POST(request: NextRequest) {
  try {
    const env = getRequestContext().env as unknown as ImageKitEnv;
    const origin = request.headers.get("origin");
    if (!origin || origin !== new URL(request.url).origin) {
      return json({ ok: false, error: "Permintaan lintas situs ditolak." }, 403);
    }

    const session = await requireUploadSession(request, env);
    if (!session) return json({ ok: false, error: "Sesi login diperlukan untuk upload." }, 401);

    // Folder authorization is enforced on the server, not trusted from the browser.
    const body = await request.json().catch(() => null) as { folder?: unknown } | null;
    const folder = typeof body?.folder === "string" ? body.folder : "";
    const employeeFolders = new Set(["attendance", "permission"]);
    const adminFolders = new Set(["attendance", "permission", "branding", "employee-profiles"]);
    if (!adminFolders.has(folder)) {
      return json({ ok: false, error: "Tujuan upload tidak valid." }, 400);
    }
    if (session.role !== "admin" && !employeeFolders.has(folder)) {
      return json({ ok: false, error: "Karyawan tidak memiliki izin untuk tujuan upload ini." }, 403);
    }

    const endpoint = env.IMAGEKIT_URL_ENDPOINT?.trim() || "";
    const publicKey = env.IMAGEKIT_PUBLIC_KEY?.trim() || "";
    const privateKey = env.IMAGEKIT_PRIVATE_KEY?.trim() || "";
    if (!/^https:\/\/ik\.imagekit\.io\/[a-zA-Z0-9_-]+\/?$/.test(endpoint) ||
        !publicKey || !privateKey) {
      return json({ ok: false, error: "Konfigurasi ImageKit belum lengkap atau URL Endpoint tidak valid." }, 503);
    }

    const token = crypto.randomUUID();
    const expire = Math.floor(Date.now() / 1000) + 30 * 60;
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(privateKey),
      { name: "HMAC", hash: "SHA-1" },
      false,
      ["sign"],
    );
    const signatureBytes = new Uint8Array(
      await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(token + expire)),
    );
    const signature = Array.from(signatureBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

    return json({
      token,
      expire,
      signature,
      publicKey,
      urlEndpoint: endpoint.replace(/\/$/, ""),
    });
  } catch {
    return json({ ok: false, error: "Gagal membuat otorisasi upload ImageKit." }, 500);
  }
}
