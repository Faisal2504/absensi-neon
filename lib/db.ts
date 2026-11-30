import { createClient, type InValue } from "@libsql/client";

const url = (process.env.TURSO_DATABASE_URL || "").trim();
const authToken = (process.env.TURSO_AUTH_TOKEN || "").trim();

export const turso = url
  ? createClient({
      url,
      authToken: authToken || undefined,
    })
  : null;

// Wrapper agar pemanggilan sql`...` tetap berjalan lancar di Turso tanpa error tipe data
export const sql = async (
  strings: TemplateStringsArray,
  ...values: unknown[]
): Promise<Record<string, any>[]> => {
  if (!turso) {
    throw new Error(
      "TURSO_DATABASE_URL belum diatur di Environment Variables Vercel."
    );
  }

  let query = "";
  const args: InValue[] = [];

  strings.forEach((str, i) => {
    query += str;
    if (i < values.length) {
      query += "?";
      const val = values[i];
      // Turso menolak nilai undefined, ubah otomatis menjadi null
      args.push(val === undefined ? null : (val as InValue));
    }
  });

  const result = await turso.execute({ sql: query, args });
  return result.rows as Record<string, any>[];
};

