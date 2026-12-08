import { NextRequest, NextResponse } from 'next/server';
import { getDb, ensureTable } from '@/lib/db';
import { getRequestContext } from '@cloudflare/next-on-pages';
import { getSessionFromRequest } from '@/lib/auth-session';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

async function isAdminRequest(request: Request): Promise<boolean> {
  try {
    const env = (() => { try { return getRequestContext().env; } catch { return process.env; } })() as unknown as { AUTH_SESSION_SECRET?: string };
    const secret = env.AUTH_SESSION_SECRET?.trim();
    if (!secret || secret.length < 32) return false;
    const session = await getSessionFromRequest(request, secret);
    return session?.role === 'admin';
  } catch { return false; }
}

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ success: false, error: 'Akses Admin diperlukan.' }, { status: 401 });
  try {
    const db = await ensureTable();
    const { searchParams } = new URL(req.url);
    const key = searchParams.get('key');

    if (key) {
      const res = await db.execute({
        sql: 'SELECT value FROM absensi_store WHERE key = ?',
        args: [key],
      });
      if (res.rows.length === 0) {
        return NextResponse.json({ success: true, data: null });
      }
      return NextResponse.json({
        success: true,
        data: JSON.parse(String(res.rows[0].value)),
      });
    }

    const allRes = await db.execute('SELECT key, value FROM absensi_store');
    const store: Record<string, unknown> = {};
    for (const row of allRes.rows) {
      try {
        store[String(row.key)] = JSON.parse(String(row.value));
      } catch {
        store[String(row.key)] = row.value;
      }
    }

    return NextResponse.json({ success: true, data: store });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal membaca database Turso';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ success: false, error: 'Akses Admin diperlukan.' }, { status: 401 });
  try {
    const db = await ensureTable();
    const body = await req.json();
    const { key, value, bulk } = body;

    if (bulk && typeof bulk === 'object') {
      for (const [k, v] of Object.entries(bulk)) {
        await db.execute({
          sql: `
            INSERT INTO absensi_store (key, value, updated_at)
            VALUES (?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(key) DO UPDATE SET
              value = excluded.value,
              updated_at = CURRENT_TIMESTAMP
          `,
          args: [k, JSON.stringify(v)],
        });
      }
      return NextResponse.json({ success: true });
    }

    if (!key) {
      return NextResponse.json({ success: false, error: 'Parameter key wajib diisi' }, { status: 400 });
    }

    await db.execute({
      sql: `
        INSERT INTO absensi_store (key, value, updated_at)
        VALUES (?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(key) DO UPDATE SET
          value = excluded.value,
          updated_at = CURRENT_TIMESTAMP
      `,
      args: [String(key), JSON.stringify(value)],
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan ke database Turso';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ success: false, error: 'Akses Admin diperlukan.' }, { status: 401 });
  try {
    const db = await ensureTable();
    const { searchParams } = new URL(req.url);
    const key = searchParams.get('key');

    if (!key) {
      return NextResponse.json({ success: false, error: 'Parameter key wajib diisi' }, { status: 400 });
    }

    await db.execute({
      sql: 'DELETE FROM absensi_store WHERE key = ?',
      args: [key],
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus data Turso';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
