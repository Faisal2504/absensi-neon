import { getRequestContext } from "@cloudflare/next-on-pages";
import { AuthEnv, AuthSession, getSessionFromRequest } from "@/lib/auth-session";

export type RuntimeAuthEnv = AuthEnv & Record<string, string | undefined>;

export function getRuntimeAuthEnv(): RuntimeAuthEnv {
  let cloudflareEnv: Record<string, string | undefined> = {};
  let cloudflareContextAvailable = false;

  try {
    const context = getRequestContext();
    cloudflareEnv = context.env as Record<string, string | undefined>;
    cloudflareContextAvailable = true;
  } catch (error) {
    // Local development may not have a Cloudflare request context.
    // Keep the reason in server logs so production configuration failures
    // can be diagnosed without exposing any secret values.
    console.error(
      "[auth-runtime] Cloudflare request context unavailable",
      error instanceof Error ? error.message : "Unknown context error",
    );
  }

  const env = { ...process.env, ...cloudflareEnv } as RuntimeAuthEnv;
  const cloudflareSecret = cloudflareEnv.AUTH_SESSION_SECRET?.trim() || "";
  const processSecret = process.env.AUTH_SESSION_SECRET?.trim() || "";
  const effectiveSecret = env.AUTH_SESSION_SECRET?.trim() || "";

  if (effectiveSecret.length < 32) {
    console.error("[auth-runtime] AUTH_SESSION_SECRET missing or too short", {
      cloudflareContextAvailable,
      cloudflareSecretPresent: cloudflareSecret.length > 0,
      cloudflareSecretLengthValid: cloudflareSecret.length >= 32,
      processSecretPresent: processSecret.length > 0,
      processSecretLengthValid: processSecret.length >= 32,
    });
  }

  return env;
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
