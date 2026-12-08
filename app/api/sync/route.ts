import { NextRequest, NextResponse } from "next/server";

export const runtime = "edge";
export const dynamic = "force-dynamic";

function getTursoConfig() {
  const rawUrl = (process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  const token = (process.env.TURSO_AUTH_TOKEN || process.env.TURSO_TOKEN || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  const httpUrl = rawUrl.replace(/^libsql:\/\//i, "https://").replace(/\/+$/, "");
  return { httpUrl, token, configured: Boolean(httpUrl && token) };
}

async function tursoPipeline(statements: Array<{ sql: string; args?: any[] }>) {
  const { httpUrl, token, configured } = getTursoConfig();
  if (!configured) {
    throw new Error("TURSO_DATABASE_URL atau TURSO_AUTH_TOKEN belum diatur di Cloudflare Pages.");
  }

  const requests: any[] = statements.map((st) => ({
    type: "execute",
    stmt: {
      sql: st.sql,
      args: (st.args || []).map((v) => {
        if (v === null || v === undefined) return { type: "null" };
        if (typeof v === "number") {
          return Number.isInteger(v)
            ? { type: "integer", value: String(v) }
            : { type: "float", value: v };
        }
        return { type: "text", value: String(v) };
      }),
    },
  }));
  requests.push({ type: "close" });

  const res = await fetch(`${httpUrl}/v2/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ requests }),
    cache: "no-store",
  });

  const json: any = await res.json().catch(() => null);
  if (!res.ok || !json) {
    throw new Error(`Turso HTTP ${res.status}: ${JSON.stringify(json || {})}`);
  }
  const errItem = (json.results || []).find((r: any) => r.type === "error");
  if (errItem) {
    throw new Error(`Turso SQL Error: ${errItem.error?.message || "Unknown"}`);
  }
  return json.results || [];
}

let _schemaChecked = false;
let _legacyNotNullCols: string[] = [];

async function ensureTursoSchema() {
  if (_schemaChecked) return;

  await tursoPipeline([
    {
      sql: `CREATE TABLE IF NOT EXISTS app_state (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL DEFAULT '{}',
        updated_at INTEGER NOT NULL DEFAULT 0
      )`,
    },
  ]);

  const infoRes = await tursoPipeline([{ sql: "PRAGMA table_info(app_state)" }]);
  const rows = infoRes[0]?.response?.result?.rows || [];
  const colMeta = rows.map((r: any) => ({
    name: String(r[1]?.value || "").toLowerCase(),
    rawName: String(r[1]?.value || ""),
    notNull: Number(r[3]?.value || 0) === 1,
  }));
  const cols = colMeta.map((c: any) => c.name);

  if (!cols.includes("data")) {
    await tursoPipeline([
      { sql: "ALTER TABLE app_state ADD COLUMN data TEXT NOT NULL DEFAULT '{}'" },
    ]);
    const legacyCandidate = ["state_json", "payload", "state", "json", "value", "content"].find(
      (c) => cols.includes(c)
    );
    if (legacyCandidate) {
      await tursoPipeline([
        {
          sql: `UPDATE app_state SET data = ${legacyCandidate} WHERE ${legacyCandidate} IS NOT NULL AND ${legacyCandidate} != ''`,
        },
      ]);
    }
  }

  if (!cols.includes("updated_at")) {
    await tursoPipeline([
      { sql: "ALTER TABLE app_state ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0" },
    ]);
  }

  _legacyNotNullCols = colMeta
    .filter(
      (c: any) =>
        c.notNull &&
        !["id", "data", "updated_at"].includes(c.name) &&
        /^[a-zA-Z0-9_]+$/.test(c.rawName)
    )
    .map((c: any) => c.rawName);

  _schemaChecked = true;
}

function mergeArrayServer(
  baseArr: any[],
  inArr: any[],
  deletedIds: Set<string>,
  deletedPhotoKeys: Set<string>
) {
  const map = new Map<string, any>();
  for (const item of Array.isArray(baseArr) ? baseArr : []) {
    if (item?.id && !deletedIds.has(String(item.id))) map.set(String(item.id), item);
  }
  for (const item of Array.isArray(inArr) ? inArr : []) {
    if (!item?.id || deletedIds.has(String(item.id))) continue;
    const prev = map.get(String(item.id));
    if (!prev) {
      map.set(String(item.id), item);
    } else {
      const merged = { ...prev, ...item };
      for (const [field, side] of [
        ["photoIn", "in"],
        ["photoOut", "out"],
        ["izinPhoto", "izin"],
      ] as const) {
        const key = `${item.id}:${side}`;
        if (
          deletedPhotoKeys.has(key) ||
          item[`_photo${side[0].toUpperCase()}${side.slice(1)}Deleted`]
        ) {
          merged[field] = "";
        } else {
          const pStr = typeof prev[field] === "string" ? prev[field] : "";
          const nStr = typeof item[field] === "string" ? item[field] : "";
          merged[field] = nStr.length >= pStr.length ? nStr || pStr : pStr;
        }
      }
      map.set(String(item.id), merged);
    }
  }
  return Array.from(map.values());
}

export async function GET(req: NextRequest) {
  try {
    await ensureTursoSchema();
    const since = Number(req.nextUrl.searchParams.get("since") || "0");

    if (since > 0) {
      const meta = await tursoPipeline([
        { sql: "SELECT updated_at FROM app_state WHERE id = ?", args: ["main"] },
      ]);
      const row = meta[0]?.response?.result?.rows?.[0];
      const dbUpdatedAt = row ? Number(row[0]?.value || 0) : 0;
      if (dbUpdatedAt > 0 && dbUpdatedAt <= since) {
        return NextResponse.json({ ok: true, unchanged: true, updatedAt: dbUpdatedAt });
      }
    }

    const res = await tursoPipeline([
      { sql: "SELECT data, updated_at FROM app_state WHERE id = ?", args: ["main"] },
    ]);
    const row = res[0]?.response?.result?.rows?.[0];
    if (!row) {
      return NextResponse.json({ ok: true, state: null, updatedAt: 0 });
    }
    const rawData = row[0]?.value || "{}";
    const updatedAt = Number(row[1]?.value || Date.now());
    const parsed = JSON.parse(rawData);
    return NextResponse.json({ ok: true, state: parsed, updatedAt });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso GET failed" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureTursoSchema();
    const body = await req.json();
    const incoming = body?.state;
    const forceReplace = Boolean(body?.forceReplace);

    if (!incoming || typeof incoming !== "object") {
      return NextResponse.json({ ok: false, error: "Payload state tidak valid" }, { status: 400 });
    }

    const existingRes = await tursoPipeline([
      { sql: "SELECT data FROM app_state WHERE id = ?", args: ["main"] },
    ]);
    const existingRow = existingRes[0]?.response?.result?.rows?.[0];
    const current = existingRow ? JSON.parse(existingRow[0]?.value || "{}") : {};

    const deletedRecs = new Set<string>([
      ...(Array.isArray(current.deletedRecordIds) ? current.deletedRecordIds : []).map(String),
      ...(Array.isArray(incoming.deletedRecordIds) ? incoming.deletedRecordIds : []).map(String),
    ]);
    const deletedLates = new Set<string>([
      ...(Array.isArray(current.deletedLateAlertIds) ? current.deletedLateAlertIds : []).map(String),
      ...(Array.isArray(incoming.deletedLateAlertIds) ? incoming.deletedLateAlertIds : []).map(String),
    ]);
    const deletedPhotos = new Set<string>([
      ...(Array.isArray(current.deletedPhotoKeys) ? current.deletedPhotoKeys : []).map(String),
      ...(Array.isArray(incoming.deletedPhotoKeys) ? incoming.deletedPhotoKeys : []).map(String),
    ]);

    const finalSettings = {
      ...(current.settings || {}),
      ...(incoming.settings || {}),
      cooldownHours: 0,
      systemMasterLock: false,
    };

    const finalState = forceReplace
      ? {
          ...incoming,
          settings: finalSettings,
          records: (incoming.records || []).filter((r: any) => r?.id && !deletedRecs.has(String(r.id))),
          lateAlerts: (incoming.lateAlerts || []).filter((a: any) => a?.id && !deletedLates.has(String(a.id))),
          deletedRecordIds: Array.from(deletedRecs).slice(-800),
          deletedLateAlertIds: Array.from(deletedLates).slice(-800),
          deletedPhotoKeys: Array.from(deletedPhotos).slice(-800),
        }
      : {
          ...current,
          ...incoming,
          employees:
            Array.isArray(incoming.employees) && incoming.employees.length > 0
              ? incoming.employees
              : current.employees || [],
          settings: finalSettings,
          records: mergeArrayServer(current.records || [], incoming.records || [], deletedRecs, deletedPhotos),
          lateAlerts: mergeArrayServer(current.lateAlerts || [], incoming.lateAlerts || [], deletedLates, deletedPhotos),
          departureBoards:
            (Number(incoming.departureBoardsUpdatedAt) || 0) >= (Number(current.departureBoardsUpdatedAt) || 0)
              ? incoming.departureBoards || current.departureBoards || []
              : current.departureBoards || [],
          departureBoardsUpdatedAt: Math.max(
            Number(current.departureBoardsUpdatedAt) || 0,
            Number(incoming.departureBoardsUpdatedAt) || 0
          ),
          deletedRecordIds: Array.from(deletedRecs).slice(-800),
          deletedLateAlertIds: Array.from(deletedLates).slice(-800),
          deletedPhotoKeys: Array.from(deletedPhotos).slice(-800),
        };

    const now = Date.now();
    const serialized = JSON.stringify(finalState);
    const extraCols = _legacyNotNullCols.map((c) => `, ${c}`).join("");
    const extraVals = _legacyNotNullCols.map(() => ", ?").join("");
    const extraUpdates = _legacyNotNullCols.map((c) => `, ${c} = excluded.${c}`).join("");
    const extraArgs = _legacyNotNullCols.map(() => serialized);

    await tursoPipeline([
      {
        sql: `INSERT INTO app_state (id, data, updated_at${extraCols}) VALUES (?, ?, ?${extraVals})
              ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at${extraUpdates}`,
        args: ["main", serialized, now, ...extraArgs],
      },
    ]);

    return NextResponse.json({ ok: true, state: finalState, updatedAt: now });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Turso POST failed" },
      { status: 500 }
    );
  }
}
