import { getRequestContext } from "@cloudflare/next-on-pages";
import { AuthEnv, AuthSession, getSessionFromRequest } from "@/lib/auth-session";

export type RuntimeAuthEnv = AuthEnv & Record<string, string | undefined>;

export function getRuntimeAuthEnv(): RuntimeAuthEnv {
  let cloudflareEnv: Record<string, string | undefined> = {};
  try {
    cloudflareEnv = getRequestContext().env as Record<string, string | undefined>;
  } catch {
    // Local development uses process.env.
  }
  return { ...process.env, ...cloudflareEnv } as RuntimeAuthEnv;
}

export async function getRequestSession(
  request: Request,
): Promise<{ env: RuntimeAuthEnv; session: AuthSession | null }> {
  const env = getRuntimeAuthEnv();
  const secret = env.AUTH_SESSION_SECRET?.trim() || "";
  if (secret.length < 32) return { env, session: null };
  return { env, session: await getSessionFromRequest(request, secret) };
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}
