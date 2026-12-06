import { NextRequest } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { handleTursoSync, type TursoSyncEnv } from "../../../lib/turso-sync";

export const runtime = "edge";
export const dynamic = "force-dynamic";

/**
 * Read Pages secrets from the request's Cloudflare runtime context.
 * Do not use process.env here: Pages runtime secrets are bindings on env.
 */
function getRuntimeTursoEnv(): TursoSyncEnv {
  const { env } = getRequestContext();
  const bindings = env as unknown as {
    TURSO_DATABASE_URL?: string;
    TURSO_AUTH_TOKEN?: string;
    AUTH_SESSION_SECRET?: string;
  };

  return {
    TURSO_DATABASE_URL: bindings.TURSO_DATABASE_URL,
    TURSO_AUTH_TOKEN: bindings.TURSO_AUTH_TOKEN,
    AUTH_SESSION_SECRET: bindings.AUTH_SESSION_SECRET,
  };
}

export async function GET(request: NextRequest) {
  return handleTursoSync(request, getRuntimeTursoEnv());
}

export async function POST(request: NextRequest) {
  return handleTursoSync(request, getRuntimeTursoEnv());
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Cache-Control": "no-store",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
