import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { getSessionFromRequest } from "@/lib/auth-session";

export const runtime = "edge";
export const dynamic = "force-dynamic";

async function isAdminRequest(request: Request): Promise<boolean> {
  try {
    const env = getRequestContext().env as unknown as { AUTH_SESSION_SECRET?: string };
    const secret = env.AUTH_SESSION_SECRET?.trim();
    if (!secret || secret.length < 32) return false;
    const session = await getSessionFromRequest(request, secret);
    return session?.role === "admin";
  } catch {
    return false;
  }
}

async function ensureTables(db: ReturnType<typeof getDb>) {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS karyawan (
      id_karyawan TEXT PRIMARY KEY NOT NULL,
      nama TEXT NOT NULL,
      pin TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'karyawan'
    )
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS jadwal_keberangkatan (
      id_karyawan TEXT NOT NULL,
      nama TEXT NOT NULL,
      tanggal TEXT NOT NULL,
      jam_berangkat TEXT NOT NULL,
      jam_pulang TEXT DEFAULT '17:00',
      toleransi_menit INTEGER DEFAULT 10,
      lat REAL DEFAULT -6.9148609,
      lng REAL DEFAULT 109.7446830,
      radius_meter INTEGER DEFAULT 150,
      PRIMARY KEY (id_karyawan, tanggal)
    )
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS log_absensi (
      id_log TEXT PRIMARY KEY NOT NULL,
      tanggal TEXT NOT NULL,
      id_karyawan TEXT NOT NULL,
      nama TEXT NOT NULL,
      jenis TEXT NOT NULL,
      waktu_scan TEXT NOT NULL,
      jadwal_berangkat TEXT NOT NULL,
      telat_menit INTEGER DEFAULT 0,
      status TEXT NOT NULL,
      koordinat_gps TEXT,
      jarak_meter INTEGER DEFAULT 0,
      mode_rekam TEXT DEFAULT 'Online',
      qr_id TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

export async function GET(request: Request) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ status: "error", message: "Akses Admin diperlukan." }, { status: 401 });
  }

  const db = getDb();
  try {
    await ensureTables(db);
    const result = await db.execute(
      "SELECT id_karyawan, nama, pin, role FROM karyawan ORDER BY id_karyawan ASC"
    );
    return NextResponse.json({ status: "ok", data: result.rows });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "error", message: error instanceof Error ? error.message : "Gagal membaca karyawan." },
      { status: 500 }
    );
  } finally {
    db.close();
  }
}

export async function POST(request: Request) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ status: "error", message: "Akses Admin diperlukan." }, { status: 401 });
  }

  const db = getDb();
  try {
    await ensureTables(db);
    const body = await request.json() as Record<string, unknown>;

    if (body.action === "login") {
      const id = String(body.id_karyawan || "").trim().toUpperCase();
      const pin = String(body.pin || "").trim();
      const users = await db.execute({
        sql: "SELECT id_karyawan, nama, pin, role FROM karyawan WHERE id_karyawan = ? AND pin = ? LIMIT 1",
        args: [id, pin],
      });
      if (!users.rows.length) {
        return NextResponse.json({ status: "error", message: "ID atau PIN salah!" }, { status: 401 });
      }
      return NextResponse.json({ status: "ok", user: users.rows[0] });
    }

    const id = String(body.id_karyawan || "").trim().toUpperCase();
    const nama = String(body.nama || "").trim();
    const pin = String(body.pin || "1234").trim();
    const role = body.role === "admin" ? "admin" : "karyawan";

    if (!id || !nama) {
      return NextResponse.json({ status: "error", message: "ID dan Nama wajib diisi!" }, { status: 400 });
    }

    await db.execute({
      sql: `
        INSERT INTO karyawan (id_karyawan, nama, pin, role)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(id_karyawan) DO UPDATE SET
          nama = excluded.nama,
          pin = excluded.pin,
          role = excluded.role
      `,
      args: [id, nama, pin, role],
    });
    return NextResponse.json({ status: "ok" });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "error", message: error instanceof Error ? error.message : "Gagal menyimpan karyawan." },
      { status: 500 }
    );
  } finally {
    db.close();
  }
}

export async function DELETE(request: Request) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ status: "error", message: "Akses Admin diperlukan." }, { status: 401 });
  }

  const db = getDb();
  try {
    await ensureTables(db);
    const { searchParams } = new URL(request.url);
    const id = String(searchParams.get("id") || "").trim().toUpperCase();
    if (!id) {
      return NextResponse.json({ status: "error", message: "ID wajib diisi" }, { status: 400 });
    }
    await db.execute({
      sql: "DELETE FROM karyawan WHERE id_karyawan = ?",
      args: [id],
    });
    return NextResponse.json({ status: "ok" });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "error", message: error instanceof Error ? error.message : "Gagal menghapus karyawan." },
      { status: 500 }
    );
  } finally {
    db.close();
  }
}
