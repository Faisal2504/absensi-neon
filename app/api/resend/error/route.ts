import { NextRequest, NextResponse } from "next/server";

export const runtime = "edge";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const to = String(body?.to || "muhammadfaisal250497@gmail.com");
    const subject = String(body?.subject || "[FastAbsensi] Error");
    const errorCode = String(body?.errorCode || "UNKNOWN");
    const detail = String(body?.detail || "");
    const fixHint = String(body?.fixHint || "");
    const appVersion = String(body?.appVersion || "");
    const syncCode = String(body?.syncCode || "");
    const at = String(body?.at || new Date().toISOString());

    const apiKey = (process.env.RESEND_API_KEY || "").trim();
    if (!apiKey) {
      return NextResponse.json({ ok: false, error: "RESEND_API_KEY belum di-set" }, { status: 503 });
    }

    const from = (process.env.RESEND_FROM || "Fast Absensi Pro <onboarding@resend.dev>").trim();
    const html = `
      <h2>Laporan Error Fast Absensi Pro</h2>
      <p><b>Kode:</b> ${errorCode}</p>
      <p><b>Waktu:</b> ${at}</p>
      <p><b>Versi:</b> ${appVersion}</p>
      <p><b>Sync:</b> ${syncCode}</p>
      <h3>Detail</h3>
      <pre style="background:#111;color:#eee;padding:12px;border-radius:8px;white-space:pre-wrap">${detail.replace(/</g, "&lt;")}</pre>
      <h3>Saran Perbaikan</h3>
      <pre style="background:#062;color:#fff;padding:12px;border-radius:8px;white-space:pre-wrap">${fixHint.replace(/</g, "&lt;")}</pre>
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
