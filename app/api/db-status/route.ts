import { NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { createClient } from "@libsql/client/web";

function createAutoMigrateClient(cfg: any) {
  const cleanCfg = {
    ...cfg,
    url: String(cfg?.url || "").trim().replace(/^["']|["']$/g, ""),
    authToken: String(cfg?.authToken || "").trim().replace(/^["']|["']$/g, ""),
  };
  const raw = createClient(cleanCfg);
  let schemaPromise: Promise<void> | null = null;

  const ensureSchema = () => {
    if (!schemaPromise) {
      schemaPromise = (async () => {
        try {
          await raw.execute(`CREATE TABLE IF NOT EXISTS app_state (
            id TEXT PRIMARY KEY,
            data TEXT NOT NULL DEFAULT '{}',
            updated_at INTEGER NOT NULL DEFAULT 0
          )`);
          const info = await raw.execute(`PRAGMA table_info(app_state)`);
          const cols = (info.rows || []).map((r: any) =>
            String(r.name ?? r[1] ?? "").toLowerCase()
          );
          if (!cols.includes("data")) {
            await raw.execute(`ALTER TABLE app_state ADD COLUMN data TEXT NOT NULL DEFAULT '{}'`);
            const oldCol = ["state_json", "payload", "state", "json", "value", "content"].find(
              (c) => cols.includes(c)
            );
            if (oldCol) {
              await raw.execute(
                `UPDATE app_state SET data = ${oldCol} WHERE ${oldCol} IS NOT NULL AND ${oldCol} != ''`
              );
            }
          }
          if (!cols.includes("updated_at")) {
            await raw.execute(`ALTER TABLE app_state ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0`);
          }
        } catch (err) {
          schemaPromise = null;
        }
      })();
    }
    return schemaPromise;
  };

  const origExec = raw.execute.bind(raw);
  (raw as any).execute = async (...args: any[]) => {
    await ensureSchema();
    return (origExec as any)(...args);
  };
  if (typeof (raw as any).batch === "function") {
    const origBatch = (raw as any).batch.bind(raw);
    (raw as any).batch = async (...args: any[]) => {
      await ensureSchema();
      return origBatch(...args);
    };
  }
  return raw;
}


export const dynamic = "force-dynamic";
export const runtime = "edge";

const EXPECTED_PRODUCTION_HOST =
  "absensi-fast-faisal2504.aws-ap-southeast-1.turso.io";

/**
 * Read-only production identity check. Exposes only the database hostname,
 * never the URL path, query string, auth token, or other secret material.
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
      runtimeContextAvailable: false,
      hasDatabaseUrl: false,
      hasAuthToken: false,
      reason: "Cloudflare Pages runtime context is unavailable.",
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  if (!url || !authToken) {
    return NextResponse.json({
      ok: false,
      dbConnected: false,
      runtimeContextAvailable: true,
      hasDatabaseUrl: Boolean(url),
      hasAuthToken: Boolean(authToken),
      reason: "One or more Turso runtime bindings are missing.",
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  let databaseHost = "";
  try {
    databaseHost = new URL(url).hostname.toLowerCase();
  } catch {
    return NextResponse.json({
      ok: false,
      dbConnected: false,
      runtimeContextAvailable: true,
      hasDatabaseUrl: true,
      hasAuthToken: true,
      reason: "TURSO_DATABASE_URL is not a valid URL.",
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  let db;
  try {
    db = createAutoMigrateClient({ url, authToken });
    const result = await db.execute("SELECT 1 AS ok");
    const dbConnected = result.rows.length > 0;
    const isExpectedProductionDatabase =
      databaseHost === EXPECTED_PRODUCTION_HOST;

    return NextResponse.json({
      ok: dbConnected && isExpectedProductionDatabase,
      dbConnected,
      runtimeContextAvailable: true,
      hasDatabaseUrl: true,
      hasAuthToken: true,
      databaseHost,
      databaseName: databaseHost.split(".")[0] || null,
      expectedProductionHost: EXPECTED_PRODUCTION_HOST,
      isExpectedProductionDatabase,
      probe: "SELECT 1",
    }, {
      status: dbConnected ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      dbConnected: false,
      runtimeContextAvailable: true,
      hasDatabaseUrl: true,
      hasAuthToken: true,
      databaseHost,
      expectedProductionHost: EXPECTED_PRODUCTION_HOST,
      isExpectedProductionDatabase: databaseHost === EXPECTED_PRODUCTION_HOST,
      reason: error instanceof Error ? error.name : "DatabaseConnectionError",
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  } finally {
    try { db?.close(); } catch {}
  }
}
