import { handleTursoSync } from "../../lib/turso-sync";

type PagesContext = {
  request: Request;
  env: {
    TURSO_DATABASE_URL?: string;
    TURSO_AUTH_TOKEN?: string;
  };
};

/**
 * Satu-satunya endpoint sinkronisasi Cloudflare Pages.
 * Semua data aplikasi dibaca/ditulis langsung ke database utama Turso.
 * Tidak menggunakan KV sebagai penyimpanan absensi.
 */
export async function onRequest(context: PagesContext): Promise<Response> {
  return handleTursoSync(context.request, context.env);
}
