/**
 * Cloudflare Pages Function — sinkronisasi state Fast Absensi Pro
 * Path wajib di GitHub: functions/api/sync.ts
 *
 * Binding di Cloudflare Pages → Settings → Functions → KV namespace bindings:
 *   Variable name: ABSENSI_KV
 *   KV namespace  : (pilih namespace Anda)
 *
 * Endpoint: GET/POST /api/sync
 */

type KvLike = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
};

type PagesContext = {
  request: Request;
  env: {
    ABSENSI_KV?: KvLike;
  };
};

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

export async function onRequest(context: PagesContext): Promise<Response> {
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
      let state: unknown = null;
      try {
        state = JSON.parse(raw);
      } catch {
        state = null;
      }
      return Response.json({ ok: true, state }, { headers: CORS });
    }

    if (request.method === "POST") {
      let body: { state?: unknown } | null = null;
      try {
        body = (await request.json()) as { state?: unknown };
      } catch {
        body = null;
      }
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
