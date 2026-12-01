import { NextResponse } from "next/server";
import { createClient } from "@libsql/client/web";

export const dynamic = "force-dynamic";
export const runtime = "edge";

export async function GET() {
  const envNamesFound = Object.keys(process.env).filter((k) =>
    /turso|libsql|database/i.test(k)
  );

  const chosenUrl = (
    process.env.TURSO_DATABASE_URL ||
    process.env.LIBSQL_URL ||
    ""
  ).trim();

  const authToken = (
    process.env.TURSO_AUTH_TOKEN ||
    process.env.LIBSQL_AUTH_TOKEN ||
    ""
  ).trim();

  if (!chosenUrl) {
    return NextResponse.json({
      ok: false,
      dbConnected: false,
      reason:
        "TURSO_DATABASE_URL belum ditemukan di process.env (pastikan variabel Turso sudah ditambahkan di Cloudflare Pages lalu Redeploy).",
      envNamesFound,
    });
  }

  let hostInfo = "";
  try {
    const parsed = new URL(chosenUrl);
    hostInfo = `${parsed.hostname} (Turso LibSQL)`;
  } catch {
    hostInfo = chosenUrl;
  }

  try {
    const db = createClient({ url: chosenUrl, authToken });
    const result = await db.execute(
      "SELECT datetime('now', '+7 hours') AS now_time, 'turso-absensi' AS db_name"
    );

    return NextResponse.json({
      ok: true,
      dbConnected: true,
      hostInfo,
      envNamesFound,
      dbResponse: result.rows[0] || null,
    });
  } catch (err) {
    return NextResponse.json({
      ok: false,
      dbConnected: false,
      hostInfo,
      envNamesFound,
      reason: err instanceof Error ? err.message : String(err),
    });
  }
}
