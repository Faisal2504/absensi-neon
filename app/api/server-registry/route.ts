import { NextResponse } from 'next/server';
export const runtime = 'edge';
export const dynamic = 'force-dynamic';
const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' };

async function turso(sql: string, args: Array<{ type: string; value: string }> = []) {
  const u = (process.env.TURSO_DATABASE_URL || '').replace(/^libsql:\/\//, 'https://') + '/v2/pipeline';
  const t = process.env.TURSO_AUTH_TOKEN || '';
  if (!u.startsWith('https://') || !t) return null;
  const r = await fetch(u, { method: 'POST', headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ requests: [{ type: 'execute', stmt: { sql, args } }, { type: 'close' }] }) });
  return r.ok ? r.json() : null;
}

export async function OPTIONS() { return new NextResponse(null, { status: 204, headers: H }); }

export async function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const ver = process.env.CF_PAGES_COMMIT_SHA || 'live-2026';
  const d = await turso("SELECT active_url, admin_url, deploy_version FROM app_server_registry WHERE id='GLOBAL_PRIMARY' LIMIT 1");
  const row = d?.results?.[0]?.response?.result?.rows?.[0];
  return NextResponse.json({ active_url: row?.[0]?.value || origin, admin_url: row?.[1]?.value || origin, deploy_version: row?.[2]?.value || ver }, { headers: H });
}

export async function POST(req: Request) {
  const b = await req.json();
  const origin = new URL(req.url).origin;
  const active = (b.active_url || origin).replace(/\/$/, '');
  const admin = (b.admin_url || active).replace(/\/$/, '');
  const ver = b.deploy_version || `v-${Date.now()}`;
  await turso("CREATE TABLE IF NOT EXISTS app_server_registry (id TEXT PRIMARY KEY, active_url TEXT, admin_url TEXT, deploy_version TEXT, updated_at TEXT)");
  await turso("INSERT INTO app_server_registry VALUES ('GLOBAL_PRIMARY',?,?,?,?) ON CONFLICT(id) DO UPDATE SET active_url=excluded.active_url, admin_url=excluded.admin_url, deploy_version=excluded.deploy_version, updated_at=excluded.updated_at", [{ type: 'text', value: active }, { type: 'text', value: admin }, { type: 'text', value: ver }, { type: 'text', value: new Date().toISOString() }]);
  return NextResponse.json({ status: 'synced', active_url: active, admin_url: admin, deploy_version: ver }, { headers: H });
}
