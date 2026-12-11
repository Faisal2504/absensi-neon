import { NextRequest, NextResponse } from "next/server";
import { checkTursoHealth, executeTursoSql } from "@/lib/turso-unified";
import { getTidb } from "@/lib/tidb-backup";
import { getRequestSession, isSameOriginRequest } from "@/lib/request-auth";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "no-store, no-cache, must-revalidate" };
const EMAIL_COOLDOWN_MS = 10 * 60 * 1000;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char] || char);
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 300) : "Pemeriksaan layanan gagal.";
}

async function getHealth(req: NextRequest, env: Record<string, string | undefined>) {
  const [tursoResult, tidbResult, storageResult, errorsResult] = await Promise.all([
    checkTursoHealth(),
    (async () => {
      try {
        const db = getTidb();
        await db.execute("SELECT 1 AS ok");
        return { ok: true, detail: "Koneksi TiDB tersedia." };
      } catch (error) {
        return { ok: false, detail: errorText(error) };
      }
    })(),
    (async () => {
      try {
        const result = await executeTursoSql(
          "SELECT length(data) AS state_bytes, updated_at FROM app_state WHERE id = ? LIMIT 1",
          ["primary"],
        );
        return {
          ok: true,
          stateBytes: Number(result.rows[0]?.state_bytes || 0),
          updatedAt: Number(result.rows[0]?.updated_at || 0),
        };
      } catch (error) {
        return { ok: false, detail: errorText(error), stateBytes: null, updatedAt: null };
      }
    })(),
    (async () => {
      try {
        const result = await executeTursoSql(
          `SELECT id, created_at, role, source, code, detail, fix_hint, occurrence_count, email_status
           FROM system_error_reports ORDER BY created_at DESC LIMIT 20`,
        );
        return result.rows;
      } catch {
        return [];
      }
    })(),
  ]);
  const endpoint = String(env.IMAGEKIT_URL_ENDPOINT || "").trim();
  const imagekitConfigured = Boolean(
    /^https:\/\/ik\.imagekit\.io\/[a-zA-Z0-9_-]+\/?$/.test(endpoint) &&
    env.IMAGEKIT_PUBLIC_KEY?.trim() &&
    env.IMAGEKIT_PRIVATE_KEY?.trim(),
  );
  const resendConfigured = Boolean(env.RESEND_API_KEY?.trim());
  const buildId = env.CF_PAGES_COMMIT_SHA || env.NEXT_PUBLIC_BUILD_VERSION || "unknown";

  return {
    ok: true,
    checkedAt: Date.now(),
    deployment: { ok: true, url: new URL(req.url).origin, buildId },
    turso: {
      ok: tursoResult.ok,
      detail: tursoResult.ok ? `Respons ${tursoResult.latencyMs} ms` : tursoResult.error,
      latencyMs: tursoResult.latencyMs,
      stateBytes: storageResult.stateBytes,
      updatedAt: storageResult.updatedAt,
    },
    tidb: tidbResult,
    imagekit: {
      ok: imagekitConfigured,
      detail: imagekitConfigured ? "Kredensial terkonfigurasi; pemakaian kuota tidak tersedia dari credential ini." : "Konfigurasi ImageKit belum lengkap.",
    },
    resend: {
      ok: resendConfigured,
      detail: resendConfigured ? "API key terkonfigurasi; pengiriman domain belum diverifikasi." : "RESEND_API_KEY belum dikonfigurasi.",
    },
    quota: {
      available: false,
      detail: "Pemakaian dan batas paket bulanan tidak dapat dibaca otomatis dari koneksi aplikasi saat ini. Dashboard menampilkan kesehatan layanan, bukan angka kuota.",
    },
    errors: errorsResult.map((row: any) => ({
      id: String(row.id),
      createdAt: Number(row.created_at),
      role: String(row.role || ""),
      source: String(row.source || ""),
      code: String(row.code || ""),
      detail: String(row.detail || ""),
      fixHint: String(row.fix_hint || ""),
      occurrenceCount: Number(row.occurrence_count || 1),
      emailStatus: String(row.email_status || "not_sent"),
    })),
  };
}

export async function GET(req: NextRequest) {
  const { env, session } = await getRequestSession(req);
  if (session?.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Akses Admin diperlukan." }, { status: 401, headers: NO_CACHE });
  }
  try {
    return NextResponse.json(await getHealth(req, env), { headers: NO_CACHE });
  } catch (error) {
    return NextResponse.json({ ok: false, error: errorText(error) }, { status: 500, headers: NO_CACHE });
  }
}

export async function POST(req: NextRequest) {
  const { env, session } = await getRequestSession(req);
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sesi login diperlukan." }, { status: 401, headers: NO_CACHE });
  }
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ ok: false, error: "Permintaan lintas situs ditolak." }, { status: 403, headers: NO_CACHE });
  }

  try {
    const body = await req.json();
    if (body?.action !== "report-error") {
      return NextResponse.json({ ok: false, error: "Aksi monitor tidak dikenal." }, { status: 400, headers: NO_CACHE });
    }

    const source = String(body.source || "Aplikasi").slice(0, 80);
    const code = String(body.code || "CLIENT_ERROR").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
    const detail = String(body.detail || "Terjadi kesalahan tanpa rincian.").slice(0, 1500);
    const fixHint = String(body.fixHint || "Periksa status layanan pada dashboard Admin.").slice(0, 1000);
    const actorKey = session.role === "admin" ? session.adminId || "admin" : session.empId || "employee";
    const fingerprintInput = `${session.role}|${actorKey}|${code}|${detail}`;
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(fingerprintInput)));
    const fingerprint = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
    const now = Date.now();
    const id = crypto.randomUUID();

    await executeTursoSql(`
      CREATE TABLE IF NOT EXISTS system_error_reports (
        id TEXT PRIMARY KEY NOT NULL,
        fingerprint TEXT NOT NULL UNIQUE,
        actor_key TEXT NOT NULL,
        role TEXT NOT NULL,
        source TEXT NOT NULL,
        code TEXT NOT NULL,
        detail TEXT NOT NULL,
        fix_hint TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        last_email_at INTEGER NOT NULL DEFAULT 0,
        occurrence_count INTEGER NOT NULL DEFAULT 1,
        email_status TEXT NOT NULL DEFAULT 'not_sent'
      )
    `);
    await executeTursoSql(
      `INSERT INTO system_error_reports
         (id, fingerprint, actor_key, role, source, code, detail, fix_hint, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(fingerprint) DO UPDATE SET
         source = excluded.source, detail = excluded.detail, fix_hint = excluded.fix_hint,
         occurrence_count = system_error_reports.occurrence_count + 1`,
      [id, fingerprint, actorKey, session.role, source, code, detail, fixHint, now],
    );
    const existing = await executeTursoSql(
      "SELECT last_email_at FROM system_error_reports WHERE fingerprint = ? LIMIT 1",
      [fingerprint],
    );
    let emailStatus = "cooldown";
    const lastEmailAt = Number(existing.rows[0]?.last_email_at || 0);

    if (now - lastEmailAt >= EMAIL_COOLDOWN_MS) {
      const apiKey = (env.RESEND_API_KEY || "").trim();
      const recipient = (env.BUG_NOTIFY_TO_EMAIL || "muhammadfaisal250497@gmail.com").trim();
      const from = (env.RESEND_FROM_EMAIL || env.RESEND_FROM || "Fast Absensi Pro <onboarding@resend.dev>").trim();
      if (apiKey) {
        const html = `<h2>Laporan error Fast Absensi Pro</h2>
          <p><b>Kode:</b> ${escapeHtml(code)}</p>
          <p><b>Sumber:</b> ${escapeHtml(source)} (${escapeHtml(session.role)})</p>
          <p><b>Waktu:</b> ${new Date(now).toISOString()}</p>
          <h3>Detail</h3><pre>${escapeHtml(detail)}</pre>
          <h3>Saran perbaikan</h3><pre>${escapeHtml(fixHint)}</pre>`;
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from,
            to: [recipient],
            subject: `[FastAbsensi] ${code}: ${source}`,
            html,
          }),
        });
        if (!response.ok) {
          const result: any = await response.json().catch(() => ({}));
          emailStatus = `failed: ${String(result?.message || response.status).slice(0, 160)}`;
        } else {
          emailStatus = "sent";
          await executeTursoSql(
            "UPDATE system_error_reports SET last_email_at = ?, email_status = ? WHERE fingerprint = ?",
            [now, emailStatus, fingerprint],
          );
        }
      } else {
        emailStatus = "resend_not_configured";
      }
    }

    await executeTursoSql(
      "UPDATE system_error_reports SET email_status = ? WHERE fingerprint = ?",
      [emailStatus, fingerprint],
    );
    await executeTursoSql(
      "DELETE FROM system_error_reports WHERE created_at < ?",
      [now - 30 * 24 * 60 * 60 * 1000],
    );

    return NextResponse.json({ ok: true, emailStatus }, { headers: NO_CACHE });
  } catch (error) {
    return NextResponse.json({ ok: false, error: errorText(error) }, { status: 500, headers: NO_CACHE });
  }
}
