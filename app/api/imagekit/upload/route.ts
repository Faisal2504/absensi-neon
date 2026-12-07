import { NextRequest, NextResponse } from "next/server";

export const runtime = "edge";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const dataUrl = String(body?.dataUrl || "");
    const fileName = String(body?.fileName || `absen_${Date.now()}.jpg`);
    if (!dataUrl.startsWith("data:")) {
      return NextResponse.json({ ok: false, error: "dataUrl tidak valid" }, { status: 400 });
    }

    const privateKey = (process.env.IMAGEKIT_PRIVATE_KEY || "").trim();
    const publicKey = (process.env.IMAGEKIT_PUBLIC_KEY || "").trim();

    if (!privateKey || !publicKey) {
      return NextResponse.json({
        ok: true,
        url: dataUrl,
        fileId: "",
        fallback: true,
        message: "IMAGEKIT_* belum di-set — foto disimpan di state/Turso."
      });
    }

    const comma = dataUrl.indexOf(",");
    const header = dataUrl.slice(0, comma);
    const b64 = dataUrl.slice(comma + 1);
    const isPdf = header.includes("application/pdf");
    const mime = isPdf ? "application/pdf" : "image/jpeg";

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
      return NextResponse.json({ ok: false, error: json?.message || "ImageKit upload gagal", url: dataUrl }, { status: 502 });
    }
    return NextResponse.json({ ok: true, url: json.url || dataUrl, fileId: json.fileId || "", fallback: false });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: String(err?.message || err) }, { status: 500 });
  }
}
