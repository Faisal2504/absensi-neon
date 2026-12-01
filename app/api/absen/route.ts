import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

async function ensureTables() {
  await sql`
    CREATE TABLE IF NOT EXISTS karyawan (
      id TEXT PRIMARY KEY,
      nama TEXT NOT NULL,
      jabatan TEXT,
      shift TEXT,
      pin TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `;
}

export async function GET() {
  try {
    await ensureTables();
    const rows = await sql`SELECT * FROM karyawan ORDER BY nama ASC`;
    return NextResponse.json({ success: true, data: rows });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat data karyawan';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureTables();
    const body = await req.json();
    const { id, nama, jabatan, shift, pin } = body;

    if (!nama) {
      return NextResponse.json({ success: false, error: 'Nama karyawan wajib diisi' }, { status: 400 });
    }

    const empId = id || String(Date.now());
    await sql`
      INSERT INTO karyawan (id, nama, jabatan, shift, pin)
      VALUES (${empId}, ${nama}, ${jabatan || ''}, ${shift || 'P'}, ${pin || ''})
      ON CONFLICT(id) DO UPDATE SET
        nama = excluded.nama,
        jabatan = excluded.jabatan,
        shift = excluded.shift,
        pin = excluded.pin
    `;

    return NextResponse.json({ success: true, id: empId });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan data karyawan';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await ensureTables();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID karyawan wajib diisi' }, { status: 400 });
    }

    await sql`DELETE FROM karyawan WHERE id = ${id}`;
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus karyawan';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
