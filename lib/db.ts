// Koneksi langsung ke Turso HTTP Pipeline API (cepat, stabil di serverless Vercel, bebas error driver)

export interface SqlArg {
  type: "text" | "integer" | "float" | "null";
  value?: string | number;
}

export interface SqlResult {
  rows: Record<string, string | number | null>[];
}

function getTursoEndpoint() {
  const rawUrl = (process.env.TURSO_DATABASE_URL || "").trim();
  const authToken = (process.env.TURSO_AUTH_TOKEN || "").trim();

  if (!rawUrl) {
    throw new Error(
      "TURSO_DATABASE_URL belum diatur di Environment Variables Vercel."
    );
  }

  const httpUrl = rawUrl
    .replace(/^libsql:\/\//i, "https://")
    .replace(/^wss:\/\//i, "https://")
    .replace(/^ws:\/\//i, "http://")
    .replace(/\/+$/, "");

  return {
    endpoint: `${httpUrl}/v2/pipeline`,
    authToken,
  };
}

function toTursoArg(val: unknown): SqlArg {
  if (val === null || val === undefined) return { type: "null" };
  if (typeof val === "number") {
    return Number.isInteger(val)
      ? { type: "integer", value: String(val) }
      : { type: "float", value: val };
  }
  return { type: "text", value: String(val) };
}

export async function executeSql(
  sql: string,
  args: unknown[] = []
): Promise<SqlResult> {
  const { endpoint, authToken } = getTursoEndpoint();

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    body: JSON.stringify({
      requests: [
        {
          type: "execute",
          stmt: {
            sql,
            args: args.map(toTursoArg),
          },
        },
        { type: "close" },
      ],
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Turso HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const json = await res.json();
  const firstResult = json?.results?.[0];

  if (firstResult?.type === "error") {
    throw new Error(
      firstResult?.error?.message || "Turso SQL execution error"
    );
  }

  const resultObj = firstResult?.response?.result;
  const cols: string[] = (resultObj?.cols || []).map(
    (c: { name: string }) => c.name
  );
  const rawRows: Array<Array<{ type: string; value?: string }>> =
    resultObj?.rows || [];

  const rows = rawRows.map((rowCells) => {
    const obj: Record<string, string | number | null> = {};
    cols.forEach((colName, idx) => {
      const cell = rowCells[idx];
      if (!cell || cell.type === "null") {
        obj[colName] = null;
      } else if (cell.type === "integer" || cell.type === "float") {
        obj[colName] = Number(cell.value);
      } else {
        obj[colName] = cell.value ?? "";
      }
    });
    return obj;
  });

  return { rows };
}

export const db = {
  execute: async (
    query: string | { sql: string; args?: unknown[] }
  ): Promise<SqlResult> => {
    if (typeof query === "string") {
      return executeSql(query, []);
    }
    return executeSql(query.sql, query.args || []);
  },
};

let initialized = false;

export async function ensureDbInitialized(): Promise<void> {
  if (initialized) return;

  await executeSql(`
    CREATE TABLE IF NOT EXISTS absensi_mfr_state (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL DEFAULT '{}',
      version INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT ''
    )
  `);

  // Migrasi otomatis data lama dari tabel absensi_app_state jika ada
  try {
    const checkNew = await executeSql(
      "SELECT id FROM absensi_mfr_state WHERE id = ?",
      ["main"]
    );

    if (checkNew.rows.length === 0) {
      const legacy = await executeSql(
        "SELECT * FROM absensi_app_state LIMIT 1"
      );
      if (legacy.rows.length > 0) {
        const row = legacy.rows[0];
        let recoveredJson = "";

        for (const val of Object.values(row)) {
          if (typeof val === "string" && val.trim().startsWith("{")) {
            try {
              const parsed = JSON.parse(val);
              if (parsed && typeof parsed === "object") {
                recoveredJson = val;
                break;
              }
            } catch {
              // lanjut cek kolom berikutnya
            }
          }
        }

        if (recoveredJson) {
          await executeSql(
            "INSERT OR IGNORE INTO absensi_mfr_state (id, data, version, updated_at) VALUES (?, ?, ?, ?)",
            ["main", recoveredJson, 1, new Date().toISOString()]
          );
        }
      }
    }
  } catch {
    // Abaikan jika tabel lama tidak ada
  }

  initialized = true;
}
