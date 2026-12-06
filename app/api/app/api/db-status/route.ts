import { NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { createClient } from "@libsql/client/web";

export const dynamic = "force-dynamic";
export const runtime = "edge";

/**
 * Cloudflare Pages secrets are runtime bindings, not Next.js build-time
 * process.env values. Return booleans only; never expose secret values.
 */
export async function GET() {
  let url = "";
  let authToken = "";

  try {
    const { env } = getRequestContext();
    const bindings = env as unknown as {
      TURSO_DATABASE_URL?: string;
      TURSO_AUTH_TOKEN?: string;
    };
    url = bindings.TURSO_DATABASE_URL?.trim() || "";
    authToken = bindings.TURSO_AUTH_TOKEN?.trim() || "";
  } catch {
    return NextResponse.json({
      ok: false,
      dbConnected: false,
      reason: "Cloudflare Pages runtime context is unavailable for this request.",
      runtimeContextAvailable: false,
      hasDatabaseUrl: false,
      hasAuthToken: false,
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  if (!url || !authToken) {
    return NextResponse.json({
      ok: false,
      dbConnected: false,
      reason: "One or more Turso runtime bindings are missing.",
      runtimeContextAvailable: true,
      hasDatabaseUrl: Boolean(url),
      hasAuthToken: Boolean(authToken),
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  let db;
  try {
    db = createClient({ url, authToken });
    const result = await db.execute("SELECT 1 AS ok");
    return NextResponse.json({
      ok: true,
      dbConnected: result.rows.length > 0,
      runtimeContextAvailable: true,
      hasDatabaseUrl: true,
      hasAuthToken: true,
      probe: "SELECT 1",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    // Deliberately avoid returning provider messages that may contain
    // connection details or other operational information.
    return NextResponse.json({
      ok: false,
      dbConnected: false,
      runtimeContextAvailable: true,
      hasDatabaseUrl: true,
      hasAuthToken: true,
      reason: error instanceof Error ? error.name : "DatabaseConnectionError",
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  } finally {
    try { db?.close(); } catch {}
  }
}
