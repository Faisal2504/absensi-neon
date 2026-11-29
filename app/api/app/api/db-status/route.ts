import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function sanitizePostgresUri(raw?: string): string {
  if (!raw) return "";
  let cleaned = String(raw).trim();
  const match = cleaned.match(/postgres(?:ql)?:\/\/[^\s'"]+/i);
  if (match) {
    cleaned = match[0];
  } else {
    cleaned = cleaned.replace(/^psql\s+/i, "").replace(/^['"]|['"]$/g, "");
  }
  if (
    !cleaned.startsWith("postgres://") &&
    !cleaned.startsWith("postgresql://")
  ) {
    return "";
  }
  try {
    const u = new URL(cleaned);
    u.searchParams.delete("channel_binding");
    if (!u.searchParams.has("sslmode")) {
      u.searchParams.set("sslmode", "require");
    }
    return u.toString();
  } catch {
    return cleaned;
  }
}

export async function GET() {
  const envNamesFound = Object.keys(process.env).filter((k) =>
    /postgres|neon|database/i.test(k)
  );

  const candidates = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.NEON_DATABASE_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.DATABASE_URL_UNPOOLED,
    process.env.POSTGRES_URL_NON_POOLING,
  ];

  let chosenUrl = "";
  for (const c of candidates) {
    const valid = sanitizePostgresUri(c);
    if (valid) {
      chosenUrl = valid;
      break;
    }
  }

  if (!chosenUrl) {
    return NextResponse.json({
      ok: false,
      dbConnected: false,
      reason:
        "Tidak ada connection string PostgreSQL/Neon yang valid di process.env.",
      envNamesFound,
    });
  }

  let hostInfo = "";
  try {
    const parsed = new URL(chosenUrl);
    hostInfo = `${parsed.hostname} (db: ${parsed.pathname.replace(/^\//, "")})`;
  } catch {
    hostInfo = "format-url";
  }

  try {
    const sql = neon(chosenUrl);
    const result =
      await sql`SELECT NOW() AS now_time, current_database() AS db_name`;
    return NextResponse.json({
      ok: true,
      dbConnected: true,
      hostInfo,
      envNamesFound,
      dbResponse: result[0] || null,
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
