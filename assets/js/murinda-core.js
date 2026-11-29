/* ==========================================================================
   MURINDA CORE SYNC, LOGO & DYNAMIC QR (NON-INTRUSIVE / DESIGN-SAFE)
   ========================================================================== */
(function (global) {
  'use strict';

  const KEYS = {
    LOGO: 'murinda_logo_data_url_v2',
    EMPLOYEES: 'murinda_employees_db_v2',
    SESSION: 'murinda_employee_session_v2',
    CHANNEL: 'murinda_sync_channel_v2'
  };

  const listeners = new Set();
  let broadcast = null;

  try {
    if (typeof global.BroadcastChannel !== 'undefined') {
      broadcast = new global.BroadcastChannel(KEYS.CHANNEL);
      broadcast.onmessage = function (ev) {
        if (ev && ev.data && ev.data.type) {
          notifyLocal(ev.data.type, ev.data.payload);
        }
      };
    }
  } catch (_) {
    broadcast = null;
  }

  function notifyLocal(type, payload) {
    const packet = { type: type, payload: payload, ts: Date.now() };
    listeners.forEach(function (fn) {
      try {
        fn(packet);
      } catch (err) {
        if (global.console) console.error('[MurindaCore]', err);
      }
    });
  }

  function emit(type, payload) {
    notifyLocal(type, payload);
    if (broadcast) {
      try {
        broadcast.postMessage({ type: type, payload: payload, ts: Date.now() });
      } catch (_) {}
    }
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.add(fn);
    return function () {
      listeners.delete(fn);
    };
  }

  function safeReadStorage(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function safeWriteStorage(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function safeReadRaw(key) {
    try {
      return global.localStorage.getItem(key) || '';
    } catch (_) {
      return '';
    }
  }

  function safeWriteRaw(key, val) {
    try {
      global.localStorage.setItem(key, val);
      return true;
    } catch (_) {
      return false;
    }
  }

  function toBase64Utf8(str) {
    try {
      const bytes = new TextEncoder().encode(String(str));
      let bin = '';
      for (let i = 0; i < bytes.length; i++) {
        bin += String.fromCharCode(bytes[i]);
      }
      return global.btoa(bin);
    } catch (_) {
      return global.btoa(unescape(encodeURIComponent(String(str))));
    }
  }

  function fromBase64Utf8(b64) {
    try {
      const bin = global.atob(String(b64));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      return new TextDecoder().decode(bytes);
    } catch (_) {
      return decodeURIComponent(escape(global.atob(String(b64))));
    }
  }

  /* ---------------- LOGO MURINDA (PNG, JPG, DLL.) ---------------- */

  function applyLogo(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string') return;
    const selector = [
      '[data-murinda-logo]',
      '#murinda-logo',
      '#murinda-logo-preview',
      '.murinda-logo',
      'img[alt*="murinda" i]',
      'img[src*="murinda" i]'
    ].join(',');

    const nodes = global.document ? global.document.querySelectorAll(selector) : [];
    nodes.forEach(function (el) {
      if (el && el.tagName === 'IMG') {
        el.src = dataUrl;
        if (!el.style.objectFit) {
          el.style.objectFit = 'contain';
        }
      }
    });
  }

  function readLogoFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file) {
        reject(new Error('Pilih file logo terlebih dahulu.'));
        return;
      }
      const allowed = [
        'image/png',
        'image/jpeg',
        'image/jpg',
        'image/webp',
        'image/gif',
        'image/svg+xml'
      ];
      if (allowed.indexOf(file.type) === -1) {
        reject(new Error('Format file harus PNG, JPG, JPEG, WEBP, GIF, atau SVG.'));
        return;
      }
      const maxSize = 2 * 1024 * 1024; // 2 MB agar tetap ringan & tanpa lag
      if (file.size > maxSize) {
        reject(new Error('Ukuran logo maksimal 2 MB agar sinkronisasi cepat.'));
        return;
      }

      const reader = new FileReader();
      reader.onload = function () {
        resolve(String(reader.result || ''));
      };
      reader.onerror = function () {
        reject(new Error('Gagal membaca file gambar logo.'));
      };
      reader.readAsDataURL(file);
    });
  }

  async function saveLogoFile(file, endpoint) {
    const dataUrl = await readLogoFile(file);
    safeWriteRaw(KEYS.LOGO, dataUrl);
    applyLogo(dataUrl);
    emit('LOGO_UPDATED', { logoDataUrl: dataUrl });

    if (endpoint) {
      try {
        await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ logo_data_url: dataUrl, updated_at: new Date().toISOString() })
        });
      } catch (_) {}
    }
    return dataUrl;
  }

  function getLogo() {
    return safeReadRaw(KEYS.LOGO);
  }

  /* ---------------- DATA KARYAWAN & SINKRONISASI ---------------- */

  function normalizeEmployee(emp, idx) {
    const item = emp || {};
    const id = String(item.id || item.employee_id || item.nik || 'EMP-' + (idx + 1));
    const nik = String(item.nik || item.employee_id || id);
    const name = String(item.name || item.nama || '').trim();
    const email = String(item.email || '').trim();
    const role = String(item.role || item.jabatan || item.divisi || 'karyawan').trim();
    const shift = String(item.shift || '').trim();
    const active = item.active !== false && item.status !== 'nonaktif';
    const updatedAt = item.updatedAt || item.updated_at || new Date().toISOString();
    const token = String(
      item.token ||
        item.authToken ||
        toBase64Utf8(id + '|' + nik + '|' + name + '|' + updatedAt)
    );

    return {
      id: id,
      nik: nik,
      name: name,
      email: email,
      role: role,
      shift: shift,
      active: active,
      token: token,
      updatedAt: updatedAt
    };
  }

  function getEmployees() {
    const list = safeReadStorage(KEYS.EMPLOYEES, []);
    return Array.isArray(list) ? list : [];
  }

  async function setEmployees(rawList, endpoint) {
    if (!Array.isArray(rawList)) return [];
    const normalized = rawList.map(normalizeEmployee);
    safeWriteStorage(KEYS.EMPLOYEES, normalized);
    emit('EMPLOYEES_UPDATED', normalized);

    if (endpoint) {
      try {
        await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ employees: normalized, synced_at: new Date().toISOString() })
        });
      } catch (_) {}
    }
    return normalized;
  }

  async function upsertEmployee(empData, endpoint) {
    const current = getEmployees();
    const normalized = normalizeEmployee(empData, current.length);
    const idx = current.findIndex(function (row) {
      return String(row.id) === String(normalized.id);
    });
    if (idx >= 0) {
      current[idx] = normalized;
    } else {
      current.push(normalized);
    }
    return await setEmployees(current, endpoint);
  }

  /* ---------------- QR CODE DINAMIS LOGIN LANGSUNG ---------------- */

  function buildQrLoginUrl(employee, targetPageUrl) {
    const norm = normalizeEmployee(employee, 0);
    const baseUrl =
      targetPageUrl ||
      (global.location ? global.location.origin + global.location.pathname : '');

    const urlObj = new URL(baseUrl);
    const encoded = toBase64Utf8(JSON.stringify(norm));
    urlObj.searchParams.set('murinda_qr', encoded);
    return urlObj.toString();
  }

  async function renderQrToElement(container, employee, options) {
    if (!container || !employee) return '';
    const opts = options || {};
    const size = Number(opts.size) || 148;
    const qrUrl = buildQrLoginUrl(employee, opts.targetPageUrl);

    container.innerHTML = '';
    const canvas = global.document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    canvas.setAttribute('data-qr-employee-id', String(employee.id || employee.nik || ''));
    container.appendChild(canvas);

    if (global.QRCode && typeof global.QRCode.toCanvas === 'function') {
      await global.QRCode.toCanvas(canvas, qrUrl, {
        width: size,
        margin: 1,
        errorCorrectionLevel: 'M'
      });
    } else {
      const img = global.document.createElement('img');
      img.width = size;
      img.height = size;
      img.alt = 'QR Karyawan ' + (employee.name || employee.id || '');
      img.src =
        'https://api.qrserver.com/v1/create-qr-code/?size=' +
        size +
        'x' +
        size +
        '&data=' +
        encodeURIComponent(qrUrl);
      container.innerHTML = '';
      container.appendChild(img);
    }

    return qrUrl;
  }

  function autoSyncQrList(getItemsCallback) {
    return subscribe(function (msg) {
      if (msg && msg.type === 'EMPLOYEES_UPDATED' && typeof getItemsCallback === 'function') {
        const items = getItemsCallback(msg.payload || []) || [];
        items.forEach(function (entry) {
          if (entry && entry.container && entry.employee) {
            renderQrToElement(entry.container, entry.employee, entry.options);
          }
        });
      }
    });
  }

  /* ---------------- AUTO-LOGIN INSTAN TANPA POP-UP / PIN CHROME ---------------- */

  function resolveLatestEmployee(decoded) {
    const cached = getEmployees();
    if (!Array.isArray(cached) || cached.length === 0) return decoded;
    const found = cached.find(function (item) {
      return (
        String(item.id) === String(decoded.id) ||
        (decoded.nik && String(item.nik) === String(decoded.nik))
      );
    });
    return found ? Object.assign({}, decoded, found) : decoded;
  }

  function loginFromUrlIfPresent(options) {
    const opts = options || {};
    if (!global.location) return null;

    const params = new URLSearchParams(global.location.search);
    const rawQr = params.get('murinda_qr');
    if (!rawQr) return null;

    let decoded = null;
    try {
      decoded = JSON.parse(fromBase64Utf8(rawQr));
    } catch (_) {
      return null;
    }

    if (!decoded || !decoded.id) return null;
    const latest = resolveLatestEmployee(decoded);
    if (latest.active === false) return null;

    const sessionPayload = {
      authenticated: true,
      method: 'MURINDA_QR_INSTANT',
      user: latest,
      loginAt: new Date().toISOString()
    };

    safeWriteStorage(KEYS.SESSION, sessionPayload);
    safeWriteStorage('murinda_active_employee', latest);

    try {
      global.sessionStorage.setItem(KEYS.SESSION, JSON.stringify(sessionPayload));
    } catch (_) {}

    // Hapus parameter query QR dari address bar agar bersih
    try {
      const cleanUrl = new URL(global.location.href);
      cleanUrl.searchParams.delete('murinda_qr');
      global.history.replaceState({}, global.document.title, cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    } catch (_) {}

    emit('EMPLOYEE_QR_LOGIN', latest);
    if (typeof opts.onSuccess === 'function') {
      try {
        opts.onSuccess(latest);
      } catch (_) {}
    }

    if (opts.redirectTo) {
      global.location.replace(opts.redirectTo);
    }

    return latest;
  }

  // Sinkronisasi lintas tab & saat halaman dimuat
  if (global.addEventListener) {
    global.addEventListener('storage', function (ev) {
      if (!ev || !ev.key) return;
      if (ev.key === KEYS.LOGO && ev.newValue) {
        applyLogo(ev.newValue);
        notifyLocal('LOGO_UPDATED', { logoDataUrl: ev.newValue });
      } else if (ev.key === KEYS.EMPLOYEES && ev.newValue) {
        try {
          notifyLocal('EMPLOYEES_UPDATED', JSON.parse(ev.newValue));
        } catch (_) {}
      }
    });

    global.addEventListener('DOMContentLoaded', function () {
      const savedLogo = getLogo();
      if (savedLogo) applyLogo(savedLogo);
      loginFromUrlIfPresent();
    });
  }

  global.MurindaCore = {
    subscribe: subscribe,
    applyLogo: applyLogo,
    readLogoFile: readLogoFile,
    saveLogoFile: saveLogoFile,
    getLogo: getLogo,
    getEmployees: getEmployees,
    setEmployees: setEmployees,
    upsertEmployee: upsertEmployee,
    buildQrLoginUrl: buildQrLoginUrl,
    renderQrToElement: renderQrToElement,
    autoSyncQrList: autoSyncQrList,
    loginFromUrlIfPresent: loginFromUrlIfPresent
  };
})(typeof window !== 'undefined' ? window : this);
