import { NextRequest, NextResponse } from "next/server";

export const runtime = "edge";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const fileId = String(body?.fileId || "").trim();
    if (!fileId) return NextResponse.json({ ok: true, skipped: true });

    const privateKey = (process.env.IMAGEKIT_PRIVATE_KEY || "").trim();
    if (!privateKey) {
      return NextResponse.json({ ok: true, skipped: true, message: "IMAGEKIT_PRIVATE_KEY belum di-set" });
    }
    const auth = btoa(`${privateKey}:`);
    const res = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, {
      method: "DELETE",
      headers: { Authorization: `Basic ${auth}` }
    });
    if (!res.ok && res.status !== 404) {
      const t = await res.text();
      return NextResponse.json({ ok: false, error: t }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: String(err?.message || err) }, { status: 500 });
  }
}
