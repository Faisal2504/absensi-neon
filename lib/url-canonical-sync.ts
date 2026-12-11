export const STORAGE_CANONICAL_URL = "mfr_dynamic_canonical_url";
export const STORAGE_SERVER_CODE = "mfr_dynamic_server_code";
export const STORAGE_BUILD_VERSION = "mfr_dynamic_build_version";
export const STORAGE_LAST_REV = "mfr_dynamic_last_rev";

export function resolveDynamicBaseUrl(): string {
  if (typeof window === "undefined") {
    return process.env.NEXT_PUBLIC_CANONICAL_URL || "https://absensi-neon.pages.dev";
  }

  const origin = window.location.origin;
  if (
    origin.includes("localhost") ||
    origin.includes("127.0.0.1") ||
    origin === "https://absensi-neon.pages.dev"
  ) {
    return "";
  }

  const savedCanonical = localStorage.getItem(STORAGE_CANONICAL_URL);
  if (savedCanonical) {
    try {
      const savedHost = new URL(savedCanonical).hostname.toLowerCase();
      if (
        savedHost === "localhost" ||
        savedHost === "127.0.0.1" ||
        savedHost.endsWith(".app.github.dev") ||
        savedHost === "trycloudflare.com" ||
        savedHost.endsWith(".trycloudflare.com")
      ) {
        localStorage.removeItem(STORAGE_CANONICAL_URL);
        return "";
      }
    } catch {
      localStorage.removeItem(STORAGE_CANONICAL_URL);
    }
  }
  if (savedCanonical && savedCanonical.startsWith("http") && savedCanonical !== origin) {
    return savedCanonical.replace(/\/+$/, "");
  }

  return "";
}

export async function syncDeviceRuntimeConfig(): Promise<{
  rev: number;
  serverCode: string;
  canonicalUrl: string;
  buildVersion: string;
  codeChanged: boolean;
}> {
  const base = resolveDynamicBaseUrl();
  const res = await fetch(`${base}/api/version?t=${Date.now()}`, {
    cache: "no-store",
    headers: { "Cache-Control": "no-store" },
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const meta = await res.json();
  if (typeof window !== "undefined" && meta?.ok) {
    const incomingBuild = String(meta.buildVersion || meta.buildId || "");
    const prevBuild = localStorage.getItem(STORAGE_BUILD_VERSION);
    const codeChanged = Boolean(prevBuild && incomingBuild && prevBuild !== incomingBuild);

    if (meta.canonicalUrl) localStorage.setItem(STORAGE_CANONICAL_URL, meta.canonicalUrl);
    if (meta.serverCode) localStorage.setItem(STORAGE_SERVER_CODE, meta.serverCode);
    if (incomingBuild) localStorage.setItem(STORAGE_BUILD_VERSION, incomingBuild);

    return {
      rev: Number(meta.rev || 1),
      serverCode: String(meta.serverCode || "MFR-V2-2026"),
      canonicalUrl: String(meta.canonicalUrl || "https://absensi-neon.pages.dev"),
      buildVersion: incomingBuild,
      codeChanged,
    };
  }

  return {
    rev: 1,
    serverCode: "MFR-V2-2026",
    canonicalUrl: "https://absensi-neon.pages.dev",
    buildVersion: "",
    codeChanged: false,
  };
}

export async function initCanonicalUrlAndDynamicSync(_opts?: any) {
  try {
    const meta = await syncDeviceRuntimeConfig();
    if (typeof window !== "undefined") {
      (window as any).__MFR_CANONICAL_URL__ = meta.canonicalUrl;
      (window as any).__MFR_SERVER_CODE__ = meta.serverCode;
      (window as any).__MFR_BUILD_VERSION__ = meta.buildVersion;
    }
    return { ok: true, ...meta };
  } catch (err: any) {
    return {
      ok: false,
      canonicalUrl: resolveDynamicBaseUrl() || "https://absensi-neon.pages.dev",
      serverCode: "MFR-V2-2026",
      error: err?.message || "Sync config offline fallback",
    };
  }
}

export const getCanonicalUrl = resolveDynamicBaseUrl;
export const syncCanonicalUrl = syncDeviceRuntimeConfig;
export const ensureCanonicalUrl = resolveDynamicBaseUrl;
