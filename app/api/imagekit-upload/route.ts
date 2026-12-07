import { NextRequest, NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { AuthEnv, getSessionFromRequest } from "@/lib/auth-session";

export const runtime = "edge";
export const dynamic = "force-dynamic";

type UploadEnv = AuthEnv & {
  IMAGEKIT_URL_ENDPOINT?: string;
  IMAGEKIT_PRIVATE_KEY?: string;
};

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf",
]);
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const ADMIN_FOLDERS = new Set(["attendance", "permission", "branding", "employee-profiles"]);
const EMPLOYEE_FOLDERS = new Set(["attendance", "permission"]);

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
  });
}

function safeFileName(value: string) {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "upload";
}

export async function POST(request: NextRequest) {
  try {
    const env = getRequestContext().env as unknown as UploadEnv;
    const origin = request.headers.get("origin");
    if (!origin || origin !== new URL(request.url).origin) {
      return json({ ok: false, error: "Permintaan lintas situs ditolak." }, 403);
    }

    const secret = env.AUTH_SESSION_SECRET?.trim();
    if (!secret || secret.length < 32) {
      return json({ ok: false, error: "Konfigurasi sesi server belum tersedia." }, 503);
    }
    const session = await getSessionFromRequest(request, secret);
    if (!session) return json({ ok: false, error: "Sesi login diperlukan untuk upload." }, 401);

    const form = await request.formData();
    const folder = String(form.get("folder") || "");
    const file = form.get("file");
    if (!ADMIN_FOLDERS.has(folder)) {
      return json({ ok: false, error: "Tujuan upload tidak valid." }, 400);
    }
    if (session.role !== "admin" && !EMPLOYEE_FOLDERS.has(folder)) {
      return json({ ok: false, error: "Karyawan tidak memiliki izin untuk tujuan upload ini." }, 403);
    }
    if (!(file instanceof File)) return json({ ok: false, error: "File upload tidak ditemukan." }, 400);
    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      return json({ ok: false, error: "Ukuran file harus lebih dari 0 dan maksimal 20 MB." }, 413);
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return json({ ok: false, error: "Format file harus JPG, PNG, WEBP, GIF, atau PDF." }, 415);
    }
    if ((folder === "attendance" || folder === "employee-profiles") && !IMAGE_TYPES.has(file.type)) {
      return json({ ok: false, error: "Tujuan ini hanya menerima file gambar." }, 415);
    }

    const endpoint = env.IMAGEKIT_URL_ENDPOINT?.trim() || "";
    const privateKey = env.IMAGEKIT_PRIVATE_KEY?.trim() || "";
    if (!/^https:\/\/ik\.imagekit\.io\/[a-zA-Z0-9_-]+\/?$/.test(endpoint) || !privateKey) {
      return json({ ok: false, error: "Konfigurasi ImageKit belum lengkap atau URL Endpoint tidak valid." }, 503);
    }

    const uploadForm = new FormData();
    uploadForm.append("file", file, safeFileName(file.name));
    uploadForm.append("fileName", safeFileName(file.name));
    uploadForm.append("folder", `/fast-absensi-pro/${folder}`);
    uploadForm.append("useUniqueFileName", "true");

    const credentials = btoa(`${privateKey}:`);
    const uploadResponse = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
      method: "POST",
      headers: { Authorization: `Basic ${credentials}` },
      body: uploadForm,
    });
    const result = await uploadResponse.json().catch(() => ({}));
    if (!uploadResponse.ok || typeof result?.url !== "string" || !result.url.startsWith(endpoint.replace(/\/$/, "") + "/")) {
      return json({ ok: false, error: result?.message || "Upload ke ImageKit gagal." }, 502);
    }

    return json({ ok: true, url: result.url });
  } catch {
    return json({ ok: false, error: "Terjadi kesalahan saat mengunggah file." }, 500);
  }
}
