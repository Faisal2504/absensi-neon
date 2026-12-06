/**
 * Cloudflare Pages Function — sinkronisasi state Fast Absensi Pro
 *
 * Letakkan file ini di: functions/api/sync.ts
 *
 * Binding KV (wrangler.toml / Cloudflare Dashboard):
 *   [[kv_namespaces]]
 *   binding = "ABSENSI_KV"
 *   id = "<kv_namespace_id>"
 *
 * Endpoint yang dipanggil app:
 *   GET  /api/sync  → { ok: true, state: object|null }
 *   POST /api/sync  → body { state: object } → { ok: true }
 */

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

export async function onRequest(context: {
  request: Request;
  env: { ABSENSI_KV?: KVNamespace };
}): Promise<Response> {
  const { request, env } = context;

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }

  const kv = env.ABSENSI_KV;
  if (!kv) {
    return Response.json(
      { ok: false, error: "ABSENSI_KV binding belum diset di Cloudflare" },
      { status: 500, headers: CORS }
    );
  }

  try {
    if (request.method === "GET") {
      const raw = await kv.get("state");
      if (!raw) {
        return Response.json({ ok: true, state: null }, { headers: CORS });
      }
      let state = null;
      try {
        state = JSON.parse(raw);
      } catch {
        state = null;
      }
      return Response.json({ ok: true, state }, { headers: CORS });
    }

    if (request.method === "POST") {
      const body = (await request.json().catch(() => null)) as { state?: unknown } | null;
      if (!body || typeof body !== "object" || !body.state) {
        return Response.json(
          { ok: false, error: "body.state wajib" },
          { status: 400, headers: CORS }
        );
      }
      await kv.put("state", JSON.stringify(body.state));
      await kv.put("updatedAt", String(Date.now()));
      return Response.json({ ok: true }, { headers: CORS });
    }

    return new Response("Method not allowed", { status: 405, headers: CORS });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ ok: false, error: message }, { status: 500, headers: CORS });
  }
}
