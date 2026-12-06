import { NextRequest } from "next/server";
import { handleTursoSync } from "../../../lib/turso-sync";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleTursoSync(request, {
    TURSO_DATABASE_URL: process.env.TURSO_DATABASE_URL,
    TURSO_AUTH_TOKEN: process.env.TURSO_AUTH_TOKEN,
  });
}

export async function POST(request: NextRequest) {
  return handleTursoSync(request, {
    TURSO_DATABASE_URL: process.env.TURSO_DATABASE_URL,
    TURSO_AUTH_TOKEN: process.env.TURSO_AUTH_TOKEN,
  });
}

export async function OPTIONS(request: NextRequest) {
  return handleTursoSync(request, {
    TURSO_DATABASE_URL: process.env.TURSO_DATABASE_URL,
    TURSO_AUTH_TOKEN: process.env.TURSO_AUTH_TOKEN,
  });
}
