"use client";

import { useEffect, useRef } from "react";
import {
  resolveDynamicBaseUrl,
  syncDeviceRuntimeConfig,
  STORAGE_LAST_REV,
} from "@/lib/url-canonical-sync";

export default function TurboSyncEngine() {
  const syncingRef = useRef(false);

  useEffect(() => {
    let alive = true;
    let authenticated = false;

    async function pullFullStateIfNeeded(force = false) {
      if (syncingRef.current || !alive) return;
      syncingRef.current = true;

      try {
        const meta = await syncDeviceRuntimeConfig();

        if (meta.codeChanged) {
          if ("caches" in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          }
          window.location.reload();
          return;
        }

        const localRev = Number(localStorage.getItem(STORAGE_LAST_REV) || "0");
        if (force || meta.rev > localRev) {
          const base = resolveDynamicBaseUrl();
          const res = await fetch(`${base}/api/all-in?rev=${meta.rev}&t=${Date.now()}`, {
            cache: "no-store",
            headers: { "Cache-Control": "no-store" },
          });

          if (res.ok) {
            const payload = await res.json();
            if (payload?.ok && payload?.state) {
              localStorage.setItem(STORAGE_LAST_REV, String(payload.rev || meta.rev));
              if (Array.isArray(payload.state.hukumanList)) {
                localStorage.setItem("mfr_hukuman_v1", JSON.stringify(payload.state.hukumanList));
              }
              if (Array.isArray(payload.state.patroliTerlambatList)) {
                localStorage.setItem("mfr_patroli_v1", JSON.stringify(payload.state.patroliTerlambatList));
              }
              window.dispatchEvent(
                new CustomEvent("mfr:cloud-state-updated", { detail: payload })
              );
            }
          }
        }
      } catch {
        // Retry otomatis di siklus berikutnya
      } finally {
        syncingRef.current = false;
      }
    }

    const onSessionUpdated = (event: Event) => {
      authenticated = (event as CustomEvent<boolean>).detail === true;
      if (authenticated) pullFullStateIfNeeded(true);
    };

    const timer = window.setInterval(() => {
      if (authenticated && document.visibilityState === "visible") {
        pullFullStateIfNeeded(false);
      }
    }, 5000);

    const onWake = () => {
      if (authenticated) pullFullStateIfNeeded(true);
    };
    window.addEventListener("mfr:session-updated", onSessionUpdated);
    window.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    window.addEventListener("online", onWake);
    window.addEventListener("mfr:force-sync", onWake);

    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("mfr:session-updated", onSessionUpdated);
      window.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
      window.removeEventListener("online", onWake);
      window.removeEventListener("mfr:force-sync", onWake);
    };
  }, []);

  return null;
}
