import { NextResponse } from 'next/server';
export const runtime = 'edge';
export const dynamic = 'force-dynamic';

const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
};

async function tursoQuery(sql: string, args: Array<{ type: string; value: string }> = []) {
  const rawUrl = process.env.TURSO_DATABASE_URL || '';
  const token = process.env.TURSO_AUTH_TOKEN || '';
  if (!rawUrl || !token) return null;
  const httpUrl = rawUrl.replace(/^libsql:\/\//, 'https://') + '/v2/pipeline';
  const res = await fetch(httpUrl, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ requests: [{ type: 'execute', stmt: { sql, args } }, { type: 'close' }] }),
  });
  return res.ok ? res.json() : null;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: HEADERS });
}

export async function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const shaVer = process.env.CF_PAGES_COMMIT_SHA || 'live-2026';
  try {
    const data = await tursoQuery(
      "SELECT active_url, admin_url, deploy_version, updated_at FROM app_server_registry WHERE id='GLOBAL_PRIMARY' LIMIT 1"
    );
    const row = data?.results?.[0]?.response?.result?.rows?.[0];
    if (row) {
      return NextResponse.json({
        active_url: row[0]?.value || origin,
        admin_url: row[1]?.value || origin,
        deploy_version: row[2]?.value || shaVer,
        updated_at: row[3]?.value || new Date().toISOString(),
      }, { headers: HEADERS });
    }
  } catch {}
  return NextResponse.json({ active_url: origin, admin_url: origin, deploy_version: shaVer }, { headers: HEADERS });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const origin = new URL(req.url).origin;
    const activeUrl = (body.active_url || origin).replace(/\/$/, '');
    const adminUrl = (body.admin_url || activeUrl).replace(/\/$/, '');
    const ver = body.deploy_version || `v-${Date.now()}`;
    const now = new Date().toISOString();

    await tursoQuery(
      "CREATE TABLE IF NOT EXISTS app_server_registry (id TEXT PRIMARY KEY, active_url TEXT, admin_url TEXT, deploy_version TEXT, updated_at TEXT)"
    );
    await tursoQuery(
      "INSERT INTO app_server_registry VALUES ('GLOBAL_PRIMARY', ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET active_url=excluded.active_url, admin_url=excluded.admin_url, deploy_version=excluded.deploy_version, updated_at=excluded.updated_at",
      [{ type: 'text', value: activeUrl }, { type: 'text', value: adminUrl }, { type: 'text', value: ver }, { type: 'text', value: now }]
    );
    return NextResponse.json({ status: 'synced', active_url: activeUrl, admin_url: adminUrl, deploy_version: ver }, { headers: HEADERS });
  } catch (e: unknown) {
    return NextResponse.json({ status: 'error', message: String(e) }, { status: 500, headers: HEADERS });
  }
}
