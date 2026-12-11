import { NextRequest, NextResponse } from "next/server";
import { getRequestSession, isSameOriginRequest } from "@/lib/request-auth";

export const runtime = "edge";

export async function POST(req: NextRequest) {
  try {
    const { env, session } = await getRequestSession(req);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Sesi login diperlukan." }, { status: 401 });
    }
    if (!isSameOriginRequest(req)) {
      return NextResponse.json({ ok: false, error: "Permintaan lintas situs ditolak." }, { status: 403 });
    }
    const contentLength = Number(req.headers.get("content-length") || 0);
    if (contentLength > 8_000_000) {
      return NextResponse.json({ ok: false, error: "Berkas terlalu besar. Batas upload 6 MB." }, { status: 413 });
    }

    const body = await req.json();
    const dataUrl = String(body?.dataUrl || "");
    const fileName = String(body?.fileName || `absen_${Date.now()}.jpg`)
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(0, 100);
    const match = /^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
    if (!match) {
      return NextResponse.json({ ok: false, error: "Hanya foto JPEG/PNG/WebP atau PDF yang diizinkan." }, { status: 400 });
    }
    if (dataUrl.length > 8_000_000) {
      return NextResponse.json({ ok: false, error: "Berkas terlalu besar. Batas upload 6 MB." }, { status: 413 });
    }

    const privateKey = (env.IMAGEKIT_PRIVATE_KEY || "").trim();
    const publicKey = (env.IMAGEKIT_PUBLIC_KEY || "").trim();

    if (!privateKey || !publicKey) {
      return NextResponse.json(
        { ok: false, error: "Penyimpanan foto belum aktif. Atur kredensial ImageKit pada Cloudflare." },
        { status: 503 },
      );
    }

    const mime = match[1];
    const b64 = match[2];

    const binary = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const form = new FormData();
    form.append("file", new Blob([binary], { type: mime }), fileName);
    form.append("fileName", fileName);
    form.append("useUniqueFileName", "true");
    form.append("folder", "/fast-absensi-pro");

    const auth = btoa(`${privateKey}:`);
    const res = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
      method: "POST",
      headers: { Authorization: `Basic ${auth}` },
      body: form
    });
    const json: any = await res.json();
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: json?.message || "ImageKit upload gagal" }, { status: 502 });
    }
    return NextResponse.json({ ok: true, url: json.url || dataUrl, fileId: json.fileId || "", fallback: false });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: String(err?.message || err) }, { status: 500 });
  }
}
