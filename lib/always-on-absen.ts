export function initAlwaysOnAttendanceAndNoBanners() {
  if (typeof window === "undefined" || (window as any).__mfrAlwaysOnReady) return;
  (window as any).__mfrAlwaysOnReady = true;

  const styleId = "mfr-permanent-no-banner-style";
  if (!document.getElementById(styleId)) {
    const st = document.createElement("style");
    st.id = styleId;
    st.textContent = `
      #emp-absen-cooldown-info,
      #set-cooldown-hours,
      label[for="set-cooldown-hours"],
      [id*="cooldown"],
      [class*="cooldown"],
      #btn-force-new-server,
      #force-update-server-btn,
      #server-version-mismatch-box,
      #login-server-update-banner,
      [id*="force-new-server"],
      [id*="hapus-data-lama"],
      [id*="server-update-banner"],
      [id*="update-banner"],
      [id*="sync-warning"],
      [id*="turso-warning"],
      [id*="grok-assist"],
      [id*="grok_assist"],
      [data-grok-assist] {
        display: none !important;
        visibility: hidden !important;
        height: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
        overflow: hidden !important;
        pointer-events: none !important;
      }
      #btn-absen-masuk,
      #btn-absen-keluar,
      [id*="btn-absen"],
      [id*="absen-masuk"],
      button[data-absen-action] {
        opacity: 1 !important;
        pointer-events: auto !important;
        filter: none !important;
        cursor: pointer !important;
      }
    `;
    document.head.appendChild(st);
  }

  const enforceAlwaysOnAndCleanBanners = () => {
    try {
      document.querySelectorAll("button").forEach((el) => {
        const b = el as HTMLButtonElement;
        const idCls = `${b.id || ""} ${b.className || ""}`.toLowerCase();
        const txt = (b.textContent || "").trim();
        const isAbsenBtn =
          /absen|masuk|keluar|check.?in|check.?out/i.test(idCls) ||
          /^(absen masuk|absen keluar|check in|check out|kirim absen)/i.test(txt);
        if (isAbsenBtn && !/hapus|delete|batal|cancel|keluar server|logout/i.test(txt)) {
          if (b.disabled) b.disabled = false;
          if (b.hasAttribute("disabled")) b.removeAttribute("disabled");
          if (b.getAttribute("aria-disabled") === "true") b.setAttribute("aria-disabled", "false");
          b.style.pointerEvents = "auto";
          b.style.opacity = "1";
        }
      });

      document.querySelectorAll("div, p, span, section, aside").forEach((el) => {
        const h = el as HTMLElement;
        if (h.children.length > 4) return;
        const t = (h.textContent || "").trim();
        if (!t || t.length > 260) return;
        const isBanner =
          /cooldown|jeda absen|tunggu\s+\d+\s*(jam|menit|detik)|perbarui ke server baru|hapus data lama|sinkron turso sementara gagal|mencoba ulang otomatis|kode server harus sama|grok assist/i.test(
            t
          );
        if (isBanner && !/galeri|riwayat|karyawan/i.test(h.id || "")) {
          h.style.setProperty("display", "none", "important");
        }
      });
    } catch (_) {}
  };

  enforceAlwaysOnAndCleanBanners();
  if (document.body) {
    const obs = new MutationObserver(() => enforceAlwaysOnAndCleanBanners());
    obs.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "style", "class"],
    });
  }
  setInterval(enforceAlwaysOnAndCleanBanners, 700);
}
