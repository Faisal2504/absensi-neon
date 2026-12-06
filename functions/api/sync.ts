import { handleTursoSync } from "../../lib/turso-sync";

type PagesContext = {
  request: Request;
  env: {
    TURSO_DATABASE_URL?: string;
    TURSO_AUTH_TOKEN?: string;
    ABSENSI_KV?: {
      get(key: string): Promise<string | null>;
    };
  };
};

/**
 * Endpoint tunggal /api/sync.
 * Operasi normal selalu memakai Turso sebagai database utama.
 * KV hanya dibaca untuk migrasi satu kali jika row primary Turso belum ada.
 */
export async function onRequest(context: PagesContext): Promise<Response> {
  return handleTursoSync(context.request, context.env);
}
