function AdminServiceMonitor() {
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

    const setGlobalMonitorStatus = (msg: string) => {
      (window as any).__mfrMonitorAlert = msg;
      try {
        window.dispatchEvent(new CustomEvent("mfr:monitor-status", { detail: msg }));
      } catch {}
    };

    const readJsonSafe = async (res: Response, label: string) => {
      const rawText = await res.text();
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        const snippet = rawText.replace(/\s+/g, " ").slice(0, 80);
        const isHtml = /^\s*<!doctype|^\s*<html/i.test(rawText);
        throw new Error(
          isHtml
            ? `${label} mengembalikan HTML (HTTP ${res.status}). Periksa status deploy / Functions log di Cloudflare Pages.`
            : `${label} mengembalikan non-JSON (HTTP ${res.status}): ${snippet || "kosong"}`
        );
      }
      try {
        return JSON.parse(rawText);
      } catch {
        throw new Error(`${label} mengirim JSON tidak valid (HTTP ${res.status}).`);
      }
    };

    const check = async () => {
      if (!active || dashboard.classList.contains("hidden") || running) return;
      running = true;
      setLoading(true);
      try {
        const response = await fetch("/api/admin/monitor", {
          cache: "no-store",
          credentials: "same-origin",
        });
        const data = await readJsonSafe(response, "Endpoint /api/admin/monitor");
        if (!response.ok || !data?.ok) {
          throw new Error(data?.error || `Monitor gagal (${response.status}).`);
        }
        if (!active) return;

        const nextHealth = data as AdminMonitorHealth;
        setHealth(nextHealth);
        setError("");

        const checkedServices: Array<[string, MonitorService | undefined]> = [
          ["Cloudflare Pages", nextHealth.deployment],
          ["Turso", nextHealth.turso],
          ["TiDB", nextHealth.tidb],
          ["ImageKit", nextHealth.imagekit],
          ["Resend", nextHealth.resend],
        ];
        const unhealthy = checkedServices.filter(([, service]) => !service?.ok);
        const signature = unhealthy.map(([name, service]) => `${name}: ${service?.detail || "tidak tersedia"}`).join("\n");
        const sizeMb = nextHealth.turso?.stateBytes != null ? nextHealth.turso.stateBytes / 1024 / 1024 : 0;

        if (signature) {
          setGlobalMonitorStatus(signature);
        } else if (sizeMb > 2) {
          setGlobalMonitorStatus(`Ukuran data Turso besar (${sizeMb.toFixed(2)} MB). Cek apakah ada sisa data import rusak.`);
        } else {
          setGlobalMonitorStatus("");
        }

        if (signature && signature !== lastAlertSignature) {
          lastAlertSignature = signature;
          try {
            const report = await fetch("/api/admin/monitor", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "report-error",
                source: "Monitor Layanan",
                code: "SERVICE_UNAVAILABLE",
                detail: signature,
                fixHint: "Periksa koneksi/konfigurasi layanan pada Cloudflare dan provider terkait.",
              }),
            });
            const result = await readJsonSafe(report, "Laporan email monitor");
            if (!report.ok || !result?.ok) throw new Error(result?.error || "Laporan email gagal.");
            if (active) setEmailStatus(`Email: ${result.emailStatus}`);
          } catch (reportError) {
            if (active) setEmailStatus(reportError instanceof Error ? `Email gagal: ${reportError.message}` : "Email gagal dikirim.");
          }
        } else if (!signature) {
          lastAlertSignature = "";
          setEmailStatus("");
        }
      } catch (monitorError) {
        const msg = monitorError instanceof Error ? monitorError.message : "Monitor layanan gagal.";
        if (active) setError(msg);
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
      observer.disconnect();
      window.clearInterval(interval);
    };
  }, []);

  const services: Array<[string, MonitorService | undefined]> = health
    ? [
        ["Cloudflare Pages", health.deployment],
        ["Turso", health.turso],
        ["TiDB", health.tidb],
        ["ImageKit", health.imagekit],
        ["Resend", health.resend],
      ]
    : [];

  return (
    <section className="gold-4k-card rounded-2xl p-3.5 sm:p-4 space-y-3" aria-label="Monitoring layanan">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-black text-amber-200">Monitoring Layanan</h2>
          <p className="text-[10px] text-zinc-400">Status koneksi dan penyimpanan; bukan pembacaan kuota paket.</p>
        </div>
        <span className="text-[10px] text-zinc-400">{loading ? "Memeriksa..." : health ? new Date(health.checkedAt).toLocaleTimeString("id-ID") : "Menunggu Admin"}</span>
      </div>
      {error && <p role="alert" className="rounded-lg bg-rose-950/60 p-2 text-[11px] text-rose-200">{error}</p>}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {services.map(([name, service]) => (
          <div key={name} className="rounded-xl bg-zinc-950/80 border border-white/10 p-2">
            <p className="text-[10px] text-zinc-400">{name}</p>
            <p className={`mt-1 text-[11px] font-black ${service?.ok ? "text-emerald-300" : "text-rose-300"}`}>
              {service ? service.ok ? "TERSEDIA" : "GANGGUAN" : "—"}
            </p>
            {service?.detail && (
              <p className="mt-1 text-[9px] leading-snug text-zinc-400 break-words">{service.detail}</p>
            )}
            {name === "Turso" && service?.latencyMs != null && (
              <>
                <p className="text-[9px] text-zinc-500">
                  {service.latencyMs} ms · {service.stateBytes == null ? "ukuran data —" : `${(service.stateBytes / 1024 / 1024).toFixed(2)} MB`}
                </p>
                {service.stateBytes != null && service.stateBytes > 2 * 1024 * 1024 && (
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
        <span>{health?.quota.detail || "Informasi kuota tidak tersedia."}</span>
        <span>{emailStatus}</span>
      </div>
    </section>
  );
}
