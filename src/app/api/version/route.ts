import { NextResponse } from 'next/server';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

const NO_CACHE_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
  Pragma: 'no-cache',
  Expires: '0',
};

async function queryTurso(sql: string, args: Array<{ type: string; value: string }> = []) {
  const rawUrl = process.env.TURSO_DATABASE_URL || '';
  const authToken = process.env.TURSO_AUTH_TOKEN || '';
  if (!rawUrl || !authToken) return null;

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

  if (!res.ok) return null;
  return res.json();
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: NO_CACHE_HEADERS });
}

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  const fallbackVersion = process.env.CF_PAGES_COMMIT_SHA || '2026.12.08-live';

  try {
    // Pastikan tabel global publik tersedia
    await queryTurso(`
      CREATE TABLE IF NOT EXISTS app_server_registry (
        id TEXT PRIMARY KEY,
        active_url TEXT NOT NULL,
        admin_url TEXT NOT NULL,
        deploy_version TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);

    const result = await queryTurso(
      `SELECT active_url, admin_url, deploy_version, updated_at FROM app_server_registry WHERE id = 'GLOBAL_PRIMARY' LIMIT 1`
    );

    const row = result?.results?.[0]?.response?.result?.rows?.[0];

    if (row) {
      return NextResponse.json(
        {
          status: 'ok',
          active_url: row[0]?.value || origin,
          admin_url: row[1]?.value || origin,
          deploy_version: row[2]?.value || fallbackVersion,
          updated_at: row[3]?.value || new Date().toISOString(),
        },
        { headers: NO_CACHE_HEADERS }
      );
    }
  } catch (e) {
    console.error('Turso version check error:', e);
  }

  return NextResponse.json(
    {
      status: 'ok',
      active_url: origin,
      admin_url: origin,
      deploy_version: fallbackVersion,
      updated_at: new Date().toISOString(),
    },
    { headers: NO_CACHE_HEADERS }
  );
}
