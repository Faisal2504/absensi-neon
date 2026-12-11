import { NextRequest, NextResponse } from "next/server";
import { getRequestSession, isSameOriginRequest } from "@/lib/request-auth";

export const runtime = "edge";

export async function POST(req: NextRequest) {
  try {
    const { env, session } = await getRequestSession(req);
    if (session?.role !== "admin") {
      return NextResponse.json({ ok: false, error: "Akses Admin diperlukan." }, { status: 401 });
    }
    if (!isSameOriginRequest(req)) {
      return NextResponse.json({ ok: false, error: "Permintaan lintas situs ditolak." }, { status: 403 });
    }
    const body = await req.json();
    const fileId = String(body?.fileId || "").trim();
    if (!fileId) return NextResponse.json({ ok: true, skipped: true });
    if (!/^[a-zA-Z0-9_-]{1,200}$/.test(fileId)) {
      return NextResponse.json({ ok: false, error: "ID file ImageKit tidak valid." }, { status: 400 });
    }

    const privateKey = (env.IMAGEKIT_PRIVATE_KEY || "").trim();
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
