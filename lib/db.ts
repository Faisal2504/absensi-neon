import { createClient } from "@libsql/client";

const url = process.env.TURSO_DATABASE_URL || "";
const authToken = process.env.TURSO_AUTH_TOKEN || "";

export const turso = url
  ? createClient({ url, authToken })
  : null;

// Wrapper agar pemanggilan sql`...` tetap berjalan lancar di Turso
export const sql = turso
  ? async (strings: TemplateStringsArray, ...values: any[]) => {
      let query = "";
      strings.forEach((str, i) => {
        query += str + (i < values.length ? "?" : "");
      });
      const result = await turso.execute({ sql: query, args: values });
      return result.rows as Record<string, any>[];
    }
  : null;
