import { NextRequest, NextResponse } from "next/server";
import { getRequestSession, isSameOriginRequest } from "@/lib/request-auth";

export const runtime = "edge";
export const dynamic = "force-dynamic";

async function turso(
  sql: string,
  args: Array<{ type: string; value: string }> = [],
  env: Record<string, string | undefined>,
) {
  const url = String(env.TURSO_DATABASE_URL || "")
    .replace(/^libsql:\/\//i, "https://")
    .replace(/\/+$/, "");
  const token = env.TURSO_AUTH_TOKEN || "";
  if (!url || !token) throw new Error("Konfigurasi Turso belum tersedia.");
  const response = await fetch(`${url}/v2/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      requests: [
        { type: "execute", stmt: { sql, args } },
        { type: "close" },
      ],
    }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.results) {
    throw new Error(`Turso gagal membaca konfigurasi server (HTTP ${response.status}).`);
  }
  for (const item of result.results) {
    if (item?.type === "error") throw new Error(item.error?.message || "Turso SQL gagal.");
  }
  return result;
}

function normalizeHttpsOrigin(value: unknown, fallback: string): string {
  try {
    const url = new URL(String(value || fallback));
    if (url.protocol !== "https:" && url.hostname !== "localhost") {
      throw new Error("URL server harus memakai HTTPS.");
    }
    return url.origin;
  } catch (error) {
    if (error instanceof Error && error.message === "URL server harus memakai HTTPS.") throw error;
    throw new Error("URL server tidak valid.");
  }
}

function usableRegistryOrigin(value: unknown, fallback: string): string {
  try {
    const url = new URL(String(value || fallback));
    const host = url.hostname.toLowerCase();
    const temporaryHost =
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.endsWith(".app.github.dev") ||
      host === "trycloudflare.com" ||
      host.endsWith(".trycloudflare.com");
    if (temporaryHost || (url.protocol !== "https:" && host !== "localhost")) {
      return fallback;
    }
    return url.origin;
  } catch {
    return fallback;
  }
}

export async function GET(req: NextRequest) {
  try {
    const { env } = await getRequestSession(req);
    const origin = new URL(req.url).origin;
    const result = await turso(
      "SELECT active_url, admin_url, deploy_version FROM app_server_registry WHERE id = 'GLOBAL_PRIMARY' LIMIT 1",
      [],
      env,
    );
    const row = result?.results?.[0]?.response?.result?.rows?.[0];
    const activeUrl = usableRegistryOrigin(row?.[0]?.value, origin);
    const adminUrl = usableRegistryOrigin(row?.[1]?.value, activeUrl);
    return NextResponse.json(
      {
        active_url: activeUrl,
        admin_url: adminUrl,
        deploy_version: row?.[2]?.value || process.env.CF_PAGES_COMMIT_SHA || "unknown",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server registry gagal." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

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
    const origin = new URL(req.url).origin;
    const active = normalizeHttpsOrigin(body?.active_url, origin);
    const admin = normalizeHttpsOrigin(body?.admin_url, active);
    const version = String(body?.deploy_version || "unknown").slice(0, 100);

    await turso(
      "CREATE TABLE IF NOT EXISTS app_server_registry (id TEXT PRIMARY KEY, active_url TEXT, admin_url TEXT, deploy_version TEXT, updated_at TEXT)",
      [],
      env,
    );
    await turso(
      `INSERT INTO app_server_registry (id, active_url, admin_url, deploy_version, updated_at)
       VALUES ('GLOBAL_PRIMARY', ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET active_url = excluded.active_url,
         admin_url = excluded.admin_url, deploy_version = excluded.deploy_version,
         updated_at = excluded.updated_at`,
      [
        { type: "text", value: active },
        { type: "text", value: admin },
        { type: "text", value: version },
        { type: "text", value: new Date().toISOString() },
      ],
      env,
    );
    return NextResponse.json(
      { status: "synced", active_url: active, admin_url: admin, deploy_version: version },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Server registry gagal." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
