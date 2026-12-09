import { NextResponse } from 'next/server';
import { getDb, ensureAppStateSchema } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = getDb();
    await ensureAppStateSchema(db);
    const res = await db.execute({
      sql: 'SELECT data, updated_at FROM app_state WHERE id = ? LIMIT 1',
      args: ['main'],
    });
    const row = res.rows?.[0] as any;
    const parsed = row?.data ? JSON.parse(String(row.data)) : {};
    const boards = Array.isArray(parsed?.boards) ? parsed.boards : [];
    return NextResponse.json({
      ok: true,
      jadwal: boards,
      boards,
      updatedAt: Number(row?.updated_at || 0),
    });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, error: error?.message || 'Gagal memuat jadwal' },
      { status: 500 }
    );
  }
}
