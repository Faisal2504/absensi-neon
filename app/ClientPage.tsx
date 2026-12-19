"use client";

import { useEffect, useState } from "react";

export interface MonitorService {
  ok?: boolean;
  detail?: string;
  latencyMs?: number | null;
  stateBytes?: number | null;
}

export interface AdminMonitorQuota {
  detail?: string;
}

export interface AdminMonitorHealth {
  ok?: boolean;
  error?: string;
  checkedAt?: string | number;
  deployment?: MonitorService;
  turso?: MonitorService;
  tidb?: MonitorService;
  imagekit?: MonitorService;
  resend?: MonitorService;
  quota?: AdminMonitorQuota | null;
}

interface MonitorReportResponse {
  ok?: boolean;
  error?: string;
  emailStatus?: string;
}

type MonitorWindow = Window & {
  __mfrMonitorAlert?: string;
};

type ServiceEntry = [string, MonitorService | undefined];

function formatCheckedAt(value?: string | number): string {
  if (value == null || value === "") return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleTimeString("id-ID");
}

function getCheckedServices(health: AdminMonitorHealth): ServiceEntry[] {
  return [
    ["Cloudflare Pages", health.deployment],
    ["Turso", health.turso],
    ["TiDB", health.tidb],
    ["ImageKit", health.imagekit],
    ["Resend", health.resend],
  ];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function AdminServiceMonitor() {
  const [health, setHealth] = useState<AdminMonitorHealth | null>(null);
  const [error, setError] = useState("");
  const [emailStatus, setEmailStatus] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const dashboard = document.getElementById("admin-dashboard");
    if (!dashboard) return;

    let active = true;
    let running = false;
    let lastAlertSignature = "";
    let currentController: AbortController | null = null;

    const setGlobalMonitorStatus = (msg: string) => {
      if (!active) return;
      (window as MonitorWindow).__mfrMonitorAlert = msg;
      try {
        window.dispatchEvent(
          new CustomEvent<string>("mfr:monitor-status", { detail: msg })
        );
      } catch {
        // Abaikan jika environment membatasi CustomEvent
      }
    };

    const readJsonSafe = async <T extends object>(
      res: Response,
      label: string
    ): Promise<T> => {
      const rawText = await res.text();
      const trimmed = rawText.trim();
      const contentType = (res.headers.get("content-type") || "").toLowerCase();
      const isJsonHeader = contentType.includes("json");
      const looksLikeJson = trimmed.startsWith("{") || trimmed.startsWith("[");

      if (!isJsonHeader && !looksLikeJson) {
        const snippet = rawText.replace(/\s+/g, " ").slice(0, 80);
        const isHtml = /^\s*<!doctype|^\s*<html/i.test(rawText);
        throw new Error(
          isHtml
            ? `${label} mengembalikan HTML (HTTP ${res.status}). Periksa status deploy / Functions log di Cloudflare Pages.`
            : `${label} mengembalikan non-JSON (HTTP ${res.status}): ${snippet || "kosong"}`
        );
      }

      if (!trimmed) {
        throw new Error(
          `${label} mengembalikan respons kosong (HTTP ${res.status}).`
        );
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        throw new Error(
          `${label} mengirim JSON tidak valid (HTTP ${res.status}).`
        );
      }

      if (!isRecord(parsed)) {
        throw new Error(
          `${label} mengirim format JSON tidak sesuai (HTTP ${res.status}).`
        );
      }

      return parsed as unknown as T;
    };

    const fetchWithTimeout = async (
      input: string,
      init: RequestInit,
      timeoutMs = 15_000
    ): Promise<Response> => {
      const controller = new AbortController();
      currentController = controller;
      const timer = window.setTimeout(() => controller.abort(), timeoutMs);
      try {
        return await fetch(input, { ...init, signal: controller.signal });
      } finally {
        window.clearTimeout(timer);
        if (currentController === controller) {
          currentController = null;
        }
      }
    };

    const check = async () => {
      if (!active || dashboard.classList.contains("hidden") || running) return;
      running = true;
      setLoading(true);
      try {
        const response = await fetchWithTimeout("/api/admin/monitor", {
          cache: "no-store",
          credentials: "same-origin",
        });
        const data = await readJsonSafe<AdminMonitorHealth>(
          response,
          "Endpoint /api/admin/monitor"
        );
        if (!response.ok || !data.ok) {
          throw new Error(data.error || `Monitor gagal (${response.status}).`);
        }
        if (!active) return;

        setHealth(data);
        setError("");

        const checkedServices = getCheckedServices(data);
        const unhealthy = checkedServices.filter(([, service]) => !service?.ok);
        const signature = unhealthy
          .map(
            ([name, service]) =>
              `${name}: ${service?.detail || "tidak tersedia"}`
          )
          .join("\n");
        const sizeMb =
          typeof data.turso?.stateBytes === "number" &&
          Number.isFinite(data.turso.stateBytes)
            ? data.turso.stateBytes / 1024 / 1024
            : 0;

        if (signature) {
          setGlobalMonitorStatus(signature);
        } else if (sizeMb > 2) {
          setGlobalMonitorStatus(
            `Ukuran data Turso besar (${sizeMb.toFixed(2)} MB). Cek apakah ada sisa data import rusak.`
          );
        } else {
          setGlobalMonitorStatus("");
        }

        if (signature && signature !== lastAlertSignature) {
          lastAlertSignature = signature;
          try {
            const report = await fetchWithTimeout("/api/admin/monitor", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "report-error",
                source: "Monitor Layanan",
                code: "SERVICE_UNAVAILABLE",
                detail: signature,
                fixHint:
                  "Periksa koneksi/konfigurasi layanan pada Cloudflare dan provider terkait.",
              }),
            });
            const result = await readJsonSafe<MonitorReportResponse>(
              report,
              "Laporan email monitor"
            );
            if (!report.ok || !result.ok) {
              throw new Error(result.error || "Laporan email gagal.");
            }
            if (active) {
              setEmailStatus(`Email: ${result.emailStatus || "terkirim"}`);
            }
          } catch (reportError) {
            if (!active) return;
            if (
              reportError instanceof Error &&
              reportError.name === "AbortError"
            ) {
              setEmailStatus("Email gagal: waktu permintaan habis (timeout).");
            } else {
              setEmailStatus(
                reportError instanceof Error
                  ? `Email gagal: ${reportError.message}`
                  : "Email gagal dikirim."
              );
            }
          }
        } else if (!signature) {
          lastAlertSignature = "";
          if (active) setEmailStatus("");
        }
      } catch (monitorError) {
        if (!active) return;
        const msg =
          monitorError instanceof Error && monitorError.name === "AbortError"
            ? "Monitor layanan timeout (tidak merespons dalam 15 detik)."
            : monitorError instanceof Error
              ? monitorError.message
              : "Monitor layanan gagal.";
        setError(msg);
        setGlobalMonitorStatus(msg);
      } finally {
        running = false;
        if (active) setLoading(false);
      }
    };

    const observer = new MutationObserver(() => {
      if (!dashboard.classList.contains("hidden")) void check();
    });
    observer.observe(dashboard, { attributes: true, attributeFilter: ["class"] });
    const interval = window.setInterval(() => void check(), 60_000);
    void check();

    return () => {
      active = false;
      currentController?.abort();
      observer.disconnect();
      window.clearInterval(interval);
    };
  }, []);

  const services: ServiceEntry[] = health ? getCheckedServices(health) : [];

  return (
    <section
      className="gold-4k-card rounded-2xl p-3.5 sm:p-4 space-y-3"
      aria-label="Monitoring layanan"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-black text-amber-200">
            Monitoring Layanan
          </h2>
          <p className="text-[10px] text-zinc-400">
            Status koneksi dan penyimpanan; bukan pembacaan kuota paket.
          </p>
        </div>
        <span className="text-[10px] text-zinc-400">
          {loading
            ? "Memeriksa..."
            : health
              ? formatCheckedAt(health.checkedAt)
              : "Menunggu Admin"}
        </span>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-rose-950/60 p-2 text-[11px] text-rose-200"
        >
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {services.map(([name, service]) => (
          <div
            key={name}
            className="rounded-xl bg-zinc-950/80 border border-white/10 p-2"
          >
            <p className="text-[10px] text-zinc-400">{name}</p>
            <p
              className={`mt-1 text-[11px] font-black ${
                service?.ok ? "text-emerald-300" : "text-rose-300"
              }`}
            >
              {service ? (service.ok ? "TERSEDIA" : "GANGGUAN") : "—"}
            </p>
            {service?.detail && (
              <p className="mt-1 text-[9px] leading-snug text-zinc-400 break-words">
                {service.detail}
              </p>
            )}
            {name === "Turso" &&
              service &&
              (service.latencyMs != null || service.stateBytes != null) && (
                <>
                  <p className="text-[9px] text-zinc-500">
                    {service.latencyMs == null
                      ? "— ms"
                      : `${service.latencyMs} ms`}{" "}
                    ·{" "}
                    {service.stateBytes == null
                      ? "ukuran data —"
                      : `${(service.stateBytes / 1024 / 1024).toFixed(2)} MB`}
                  </p>
                  {service.stateBytes != null &&
                    service.stateBytes > 2 * 1024 * 1024 && (
                      <p className="mt-1 text-[9px] font-bold text-amber-300">
                        ⚠️ State besar — bersihkan data sampah di panel jadwal
                      </p>
                    )}
                </>
              )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap justify-between gap-2 text-[10px] text-zinc-400">
        <span>
          {health?.quota?.detail || "Informasi kuota tidak tersedia."}
        </span>
        <span>{emailStatus}</span>
      </div>
    </section>
  );
}
