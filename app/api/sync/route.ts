import { NextRequest, NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { AuthEnv, getSessionFromRequest } from "@/lib/auth-session";
import { mergeEmployeeState } from "@/lib/turso-unified";
export const runtime = "edge";
export const dynamic = "force-dynamic";

const cleanUrl = (v: any) => {
  if (!v || typeof v !== "object") return v;
  const s = JSON.stringify(v)
    .replace(/https?:\\\/\\\/[a-zA-Z0-9-]+\.(app\.github\.dev|trycloudflare\.com)\\\/?/g, "https://absensi-neon.pages.dev")
    .replace(/https?:\/\/[a-zA-Z0-9-]+\.(app\.github\.dev|trycloudflare\.com)\/?/g, "https://absensi-neon.pages.dev");
  try { return JSON.parse(s); } catch { return v; }
};

const NO_CACHE = { "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0" };

function publicState(state: any, empId: string) {
  const safe = { ...state };
  delete safe.deletedEmployeeIds;
  delete safe.restoredEmployeeIds;
  for (const key of ["employees", "karyawan"]) {
    if (Array.isArray(state?.[key])) {
      safe[key] = state[key]
        .filter((employee: any) => String(employee?.id || employee?.empId || "") === empId)
        .map((employee: any) => {
      const copy = { ...employee };
      delete copy.pin;
      delete copy.pinCode;
      delete copy.password;
      delete copy.passcode;
      return copy;
        });
    }
  }
  delete safe.departureBoards;
  delete safe.departureBoardsUpdatedAt;
  if (safe.settings && typeof safe.settings === "object") {
    safe.settings = { ...safe.settings };
    delete safe.settings.adminPin;
    delete safe.settings.adminPassword;
    delete safe.settings.adminPinVerifier;
    delete safe.settings.boardAnnouncement;
    delete safe.settings.mpiQrToken;
    delete safe.settings.qrAttendanceEnabled;
  }
  return safe;
}

function adminState(state: any) {
  const safe = { ...state };
  if (safe.settings && typeof safe.settings === "object") {
    safe.settings = { ...safe.settings };
    delete safe.settings.adminPinVerifier;
  }
  return safe;
}

async function turso(stmts: Array<{ sql: string; args?: any[] }>, env: AuthEnv) {
  const url = String(env.TURSO_DATABASE_URL || process.env.TURSO_DATABASE_URL || "").trim().replace(/^libsql:\/\//i, "https://").replace(/\/+$/, "");
  const tok = String(env.TURSO_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN || "").trim();
  if (!url || !tok) throw new Error("TURSO_DATABASE_URL / TURSO_AUTH_TOKEN kosong");
  const requests: any[] = stmts.map((st) => ({
    type: "execute",
    stmt: {
      sql: st.sql,
      args: (st.args || []).map((a) => typeof a === "number" ? { type: "integer", value: String(Math.trunc(a)) } : { type: "text", value: String(a ?? "") }),
    },
  }));
  requests.push({ type: "close" });
  const r = await fetch(url + "/v2/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" },
    body: JSON.stringify({ requests }),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.results) throw new Error(j?.message || "Turso HTTP " + r.status);
  for (const x of j.results) if (x?.type === "error") throw new Error(x?.error?.message || "Turso SQL error");
  return j.results;
}

const merge = (a: any[] = [], b: any[] = [], del: string[] = []) => {
  const d = new Set((del || []).map(String));
  const m = new Map<string, any>();
  for (const x of Array.isArray(a) ? a : []) if (x?.id && !d.has(String(x.id))) m.set(String(x.id), x);
  for (const x of Array.isArray(b) ? b : []) if (x?.id && !d.has(String(x.id))) m.set(String(x.id), { ...(m.get(String(x.id)) || {}), ...x });
  return Array.from(m.values());
};

export async function GET(req: NextRequest) {
  try {
    const env = getRequestContext().env as unknown as AuthEnv;
    const secret = env.AUTH_SESSION_SECRET?.trim();
    if (!secret || secret.length < 32) {
      return NextResponse.json(
        { ok: false, error: "Secret sesi server belum dikonfigurasi dengan benar." },
        { status: 503, headers: NO_CACHE },
      );
    }
    const session = await getSessionFromRequest(req, secret);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Sesi login diperlukan." }, { status: 401, headers: NO_CACHE });
    }
    const since = Number(req.nextUrl.searchParams.get("since") || 0);
    const res = await turso([
      { sql: "SELECT data, updated_at FROM app_state WHERE id = 'primary' LIMIT 1" },
    ], env);
    const rows = res[0]?.response?.result?.rows || [];
    if (!rows.length) return NextResponse.json({ ok: true, state: null, updatedAt: 0 }, { headers: NO_CACHE });
    const raw = rows[0][0]?.value ?? rows[0][0] ?? "{}";
    const updatedAt = Number(rows[0][1]?.value ?? rows[0][1] ?? Date.now());
    if (since > 0 && updatedAt > 0 && updatedAt <= since) return NextResponse.json({ ok: true, unchanged: true, updatedAt }, { headers: NO_CACHE });
    const state = cleanUrl(typeof raw === "string" ? JSON.parse(raw) : raw);
    const visibleState = session.role === "admin" ? adminState(state) : publicState(state, session.empId || "");
    if (session.role === "employee") {
      const isOwnRecord = (record: any) =>
        String(record?.empId ?? record?.id_karyawan ?? record?.employeeId ?? "") === session.empId;
      if (Array.isArray(visibleState?.records)) visibleState.records = visibleState.records.filter(isOwnRecord);
      if (Array.isArray(visibleState?.lateAlerts)) visibleState.lateAlerts = visibleState.lateAlerts.filter(isOwnRecord);
      if (Array.isArray(visibleState?.absensi)) visibleState.absensi = visibleState.absensi.filter(isOwnRecord);
    }
    return NextResponse.json({
      ok: true,
      state: visibleState,
      updatedAt,
    }, { headers: NO_CACHE });
  } catch (error: any) {
    return NextResponse.json({ ok: false, error: String(error?.message || error) }, { status: 500, headers: NO_CACHE });
  }
}

export async function POST(req: NextRequest) {
  try {
    const env = getRequestContext().env as unknown as AuthEnv;
    const secret = env.AUTH_SESSION_SECRET?.trim();
    if (!secret || secret.length < 32) {
      return NextResponse.json(
        { ok: false, error: "Secret sesi server belum dikonfigurasi dengan benar." },
        { status: 503, headers: NO_CACHE },
      );
    }
    const session = await getSessionFromRequest(req, secret);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Sesi login diperlukan untuk menyimpan sinkronisasi." }, {
        status: 401,
        headers: NO_CACHE,
      });
    }

    const body = await req.json();
    const inc = cleanUrl(body?.state);
    if (!inc || typeof inc !== "object" || Array.isArray(inc)) {
      return NextResponse.json({ ok: false, error: "Invalid state" }, { status: 400, headers: NO_CACHE });
    }
    const res = await turso([
      { sql: "SELECT data FROM app_state WHERE id = 'primary' LIMIT 1" },
    ], env);
    const rows = res[0]?.response?.result?.rows || [];
    let cur: any = null;
    if (rows.length) {
      const raw = rows[0][0]?.value ?? rows[0][0] ?? "{}";
      cur = cleanUrl(typeof raw === "string" ? JSON.parse(raw) : raw);
    }

    let out: any;
    if (session.role === "employee") {
      const isOwnRecord = (record: any) =>
        String(record?.empId ?? record?.id_karyawan ?? record?.employeeId ?? "") === session.empId;
      const ownRecords = Array.isArray(inc.records) ? inc.records.filter(isOwnRecord) : [];
      const ownAlerts = Array.isArray(inc.lateAlerts) ? inc.lateAlerts.filter(isOwnRecord) : [];
      out = {
        ...(cur || {}),
        records: merge(cur?.records || [], ownRecords),
        lateAlerts: merge(cur?.lateAlerts || [], ownAlerts),
      };
    } else if (cur && !body?.forceReplace) {
      const delR = Array.from(new Set([...(cur.deletedRecordIds || []), ...(inc.deletedRecordIds || [])].map(String)));
      const delL = Array.from(new Set([...(cur.deletedLateAlertIds || []), ...(inc.deletedLateAlertIds || [])].map(String)));
      const delP = Array.from(new Set([
        ...(Array.isArray(cur.deletedPhotoKeys) ? cur.deletedPhotoKeys : []),
        ...(Array.isArray(inc.deletedPhotoKeys) ? inc.deletedPhotoKeys : []),
      ].map(String)));
      const useIncB = Number(inc.departureBoardsUpdatedAt || 0) >= Number(cur.departureBoardsUpdatedAt || 0);
      const records = merge(cur.records, inc.records, delR).map((record: any) => {
        const next = { ...record };
        for (const [side, field] of [["in", "photoIn"], ["out", "photoOut"], ["izin", "izinPhoto"]]) {
          if (delP.includes(`${record.id}:${side}`)) {
            next[field] = "";
            next[`${field}FileId`] = "";
            next[`_${field}Deleted`] = true;
          }
        }
        return next;
      });
      out = cleanUrl({
        ...cur, ...inc,
        employees: Array.isArray(inc.employees) && inc.employees.length ? inc.employees : cur.employees || [],
        settings: { ...(cur.settings || {}), ...(inc.settings || {}), cooldownHours: 0 },
        records,
        lateAlerts: merge(cur.lateAlerts, inc.lateAlerts, delL),
        departureBoards: useIncB ? inc.departureBoards || [] : cur.departureBoards || [],
        departureBoardsUpdatedAt: Math.max(Number(cur.departureBoardsUpdatedAt || 0), Number(inc.departureBoardsUpdatedAt || 0)),
        bugLogs: merge(cur.bugLogs, inc.bugLogs, []),
        deletedRecordIds: delR.slice(-1000),
        deletedLateAlertIds: delL.slice(-500),
        deletedPhotoKeys: delP.slice(-5000),
        purgedPhotoUrls: Array.from(new Set([
          ...(Array.isArray(cur.purgedPhotoUrls) ? cur.purgedPhotoUrls : []),
          ...(Array.isArray(inc.purgedPhotoUrls) ? inc.purgedPhotoUrls : []),
        ].map(String))).slice(-5000),
      });
    } else {
      out = inc;
    }
    if (session.role === "admin") {
      Object.assign(out, mergeEmployeeState(cur || {}, inc));
      delete out.restoredEmployeeIds;
    }
    if (cur && Array.isArray(out.records)) {
      const deletedPhotoKeys = Array.from(new Set([
        ...(Array.isArray(cur.deletedPhotoKeys) ? cur.deletedPhotoKeys : []),
        ...(Array.isArray(out.deletedPhotoKeys) ? out.deletedPhotoKeys : []),
      ].map(String)));
      const deletedPhotoSet = new Set(deletedPhotoKeys);
      out.records = out.records.map((record: any) => {
        const next = { ...record };
        for (const [side, field] of [["in", "photoIn"], ["out", "photoOut"], ["izin", "izinPhoto"]]) {
          if (record?.id && deletedPhotoSet.has(`${record.id}:${side}`)) {
            next[field] = "";
            next[`${field}FileId`] = "";
            next[`_${field}Deleted`] = true;
          }
        }
        return next;
      });
      out.deletedPhotoKeys = deletedPhotoKeys.slice(-5000);
      out.purgedPhotoUrls = Array.from(new Set([
        ...(Array.isArray(cur.purgedPhotoUrls) ? cur.purgedPhotoUrls : []),
        ...(Array.isArray(out.purgedPhotoUrls) ? out.purgedPhotoUrls : []),
      ].map(String))).slice(-5000);
    }
    const now = Date.now();
    await turso([{
      sql: "INSERT INTO app_state (id, data, updated_at) VALUES ('primary', ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
      args: [JSON.stringify(out), now],
    }], env);
    return NextResponse.json({
      ok: true,
      state: session.role === "admin" ? adminState(out) : publicState(out, session.empId || ""),
      updatedAt: now,
    }, { headers: NO_CACHE });
  } catch (error: any) {
    return NextResponse.json({ ok: false, error: String(error?.message || error) }, { status: 500, headers: NO_CACHE });
  }
}
