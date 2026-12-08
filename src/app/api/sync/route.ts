import { NextResponse } from 'next/server';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

const NO_CACHE_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  'Clear-Site-Data': '"cache"',
};

async function executeTurso(sql: string, args: Array<{ type: string; value: string }>) {
  const rawUrl = process.env.TURSO_DATABASE_URL || '';
  const authToken = process.env.TURSO_AUTH_TOKEN || '';
  if (!rawUrl || !authToken) throw new Error('Kredensial Turso belum diset');

  const httpUrl = rawUrl.replace(/^libsql:\/\//, 'https://') + '/v2/pipeline';
  const res = await fetch(httpUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${authToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      requests: [
        { type: 'execute', stmt: { sql, args } },
        { type: 'close' },
      ],
    }),
  });

  if (!res.ok) throw new Error(`Turso HTTP ${res.status}`);
  return res.json();
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: NO_CACHE_HEADERS });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const origin = new URL(request.url).origin;

    const activeUrl = (body.active_url || origin).replace(/\/$/, '');
    const adminUrl = (body.admin_url || activeUrl).replace(/\/$/, '');
    const deployVersion =
      body.deploy_version || `v-${Date.now()}`;
    const updatedAt = new Date().toISOString();

    await executeTurso(
      `CREATE TABLE IF NOT EXISTS app_server_registry (
        id TEXT PRIMARY KEY,
        active_url TEXT NOT NULL,
        admin_url TEXT NOT NULL,
        deploy_version TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      []
    );

    await executeTurso(
      `INSERT INTO app_server_registry (id, active_url, admin_url, deploy_version, updated_at)
       VALUES ('GLOBAL_PRIMARY', ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         active_url = excluded.active_url,
         admin_url = excluded.admin_url,
         deploy_version = excluded.deploy_version,
         updated_at = excluded.updated_at`,
      [
        { type: 'text', value: activeUrl },
        { type: 'text', value: adminUrl },
        { type: 'text', value: deployVersion },
        { type: 'text', value: updatedAt },
      ]
    );

    return NextResponse.json(
      {
        status: 'synced',
        active_url: activeUrl,
        admin_url: adminUrl,
        deploy_version: deployVersion,
        updated_at: updatedAt,
      },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Sync gagal';
    return NextResponse.json(
      { status: 'error', message },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
