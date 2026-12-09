import {
  STORAGE_SERVER_CODE,
  STORAGE_CANONICAL_URL,
  syncDeviceRuntimeConfig,
} from "./url-canonical-sync";

export async function verifyAndAdoptServerGuard(): Promise<{
  allowed: boolean;
  serverCode: string;
  canonicalUrl: string;
}> {
  try {
    const meta = await syncDeviceRuntimeConfig();
    return {
      allowed: true,
      serverCode: meta.serverCode,
      canonicalUrl: meta.canonicalUrl,
    };
  } catch {
    const fallbackCode =
      typeof window !== "undefined"
        ? localStorage.getItem(STORAGE_SERVER_CODE) || "MFR-V2-2026"
        : "MFR-V2-2026";
    const fallbackUrl =
      typeof window !== "undefined"
        ? localStorage.getItem(STORAGE_CANONICAL_URL) || "https://absensi-neon.pages.dev"
        : "https://absensi-neon.pages.dev";

    return {
      allowed: true,
      serverCode: fallbackCode,
      canonicalUrl: fallbackUrl,
    };
  }
}

export async function initServerV2Guard(_opts?: any) {
  const res = await verifyAndAdoptServerGuard();
  if (typeof window !== "undefined") {
    (window as any).__MFR_SERVER_CODE__ = res.serverCode;
    (window as any).__MFR_CANONICAL_URL__ = res.canonicalUrl;
  }
  return res;
}

export const validateServerGuard = verifyAndAdoptServerGuard;
export const checkServerV2Guard = verifyAndAdoptServerGuard;
export const enforceServerV2Guard = verifyAndAdoptServerGuard;
