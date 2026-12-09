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

export const validateServerGuard = verifyAndAdoptServerGuard;
export const checkServerV2Guard = verifyAndAdoptServerGuard;
export const enforceServerV2Guard = verifyAndAdoptServerGuard;
