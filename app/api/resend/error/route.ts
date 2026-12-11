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
    const body = await req.json();
    const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[char] || char);
    const subject = String(body?.subject || "[FastAbsensi] Error").replace(/[\r\n]/g, " ").slice(0, 120);
    const errorCode = String(body?.errorCode || "UNKNOWN").slice(0, 64);
    const detail = String(body?.detail || "").slice(0, 1500);
    const fixHint = String(body?.fixHint || "").slice(0, 1000);

    const apiKey = (env.RESEND_API_KEY || "").trim();
    if (!apiKey) {
      return NextResponse.json({ ok: false, error: "RESEND_API_KEY belum di-set" }, { status: 503 });
    }

    const to = (env.BUG_NOTIFY_TO_EMAIL || "muhammadfaisal250497@gmail.com").trim();
    const from = (env.RESEND_FROM_EMAIL || env.RESEND_FROM || "Fast Absensi Pro <onboarding@resend.dev>").trim();
    const html = `
      <h2>Laporan Error Fast Absensi Pro</h2>
      <p><b>Kode:</b> ${escapeHtml(errorCode)}</p>
      <p><b>Peran:</b> ${escapeHtml(session.role)}</p>
      <p><b>Waktu:</b> ${new Date().toISOString()}</p>
      <h3>Detail</h3><pre>${escapeHtml(detail)}</pre>
      <h3>Saran Perbaikan</h3><pre>${escapeHtml(fixHint)}</pre>
    `;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ from, to: [to], subject, html })
    });
    const json: any = await res.json();
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: json?.message || "Resend gagal" }, { status: 502 });
    }
    return NextResponse.json({ ok: true, id: json?.id });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: String(err?.message || err) }, { status: 500 });
  }
}
