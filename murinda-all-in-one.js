/* ==========================================================================
   MURINDA ALL-IN-ONE ENGINE (SINGLE FILE - ZERO DESIGN CHANGE - ERROR SAFE)
   ========================================================================== */
(function (global) {
  'use strict';

  if (global.MurindaSystem && global.MurindaSystem.__initialized) {
    return;
  }

  var CFG = {
    LOGO_KEY: 'murinda_logo_img_v1',
    EMP_KEY: 'murinda_emp_data_v1',
    SESSION_KEY: 'murinda_emp_session_v1',
    CHANNEL: 'murinda_sync_bus_v1',
    API_LOGO: '/api/settings/logo',
    API_EMP: '/api/employees',
    API_QR_LOGIN: '/api/auth/qr-login',
    QR_LIB_URL: 'https://cdn.jsdelivr.net/npm/qrcode@1.5.4/build/qrcode.min.js'
  };

  var handlers = [];
  var bus = null;

  try {
    if (typeof global.BroadcastChannel !== 'undefined') {
      bus = new global.BroadcastChannel(CFG.CHANNEL);
      bus.onmessage = function (ev) {
        if (ev && ev.data && ev.data.type) {
          fireLocal(ev.data.type, ev.data.payload);
        }
      };
    }
  } catch (_) {
    bus = null;
  }

  function fireLocal(type, payload) {
    var eventObj = { type: type, payload: payload, time: Date.now() };
    for (var i = 0; i < handlers.length; i++) {
      try {
        handlers[i](eventObj);
      } catch (_) {}
    }
  }

  function emitSync(type, payload) {
    fireLocal(type, payload);
    if (bus) {
      try {
        bus.postMessage({ type: type, payload: payload, time: Date.now() });
      } catch (_) {}
    }
  }

  function onSync(cb) {
    if (typeof cb !== 'function') return function () {};
    handlers.push(cb);
    return function () {
      var idx = handlers.indexOf(cb);
      if (idx !== -1) handlers.splice(idx, 1);
    };
  }

  function getLs(key) {
    try {
      return global.localStorage ? global.localStorage.getItem(key) || '' : '';
    } catch (_) {
      return '';
    }
  }

  function setLs(key, val) {
    try {
      if (!global.localStorage) return false;
      global.localStorage.setItem(key, String(val));
      return true;
    } catch (_) {
      return false;
    }
  }

  function readJson(key, fallback) {
    var raw = getLs(key);
    if (!raw) return fallback;
    try {
      var data = JSON.parse(raw);
      return data === null || data === undefined ? fallback : data;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try {
      return setLs(key, JSON.stringify(val));
    } catch (_) {
      return false;
    }
  }

  function encodeSafe(str) {
    var input = String(str || '');
    try {
      if (typeof global.TextEncoder !== 'undefined') {
        var bytes = new global.TextEncoder().encode(input);
        var bin = '';
        for (var i = 0; i < bytes.length; i++) {
          bin += String.fromCharCode(bytes[i]);
        }
        return global.btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      }
    } catch (_) {}
    try {
      return global
        .btoa(unescape(encodeURIComponent(input)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    } catch (_) {
      return '';
    }
  }

  function decodeSafe(b64) {
    var norm = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
    while (norm.length % 4) norm += '=';
    try {
      var bin = global.atob(norm);
      if (typeof global.TextDecoder !== 'undefined') {
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) {
          bytes[i] = bin.charCodeAt(i);
        }
        return new global.TextDecoder().decode(bytes);
      }
      return decodeURIComponent(escape(bin));
    } catch (_) {
      return '';
    }
  }

  function safePost(url, bodyObj) {
    if (!url || typeof global.fetch !== 'function') {
      return Promise.resolve(null);
    }
    return global
      .fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyObj || {})
      })
      .then(function (res) {
        if (!res || !res.ok) return null;
        var ct = res.headers.get('content-type') || '';
        return ct.indexOf('application/json') !== -1 ? res.json() : null;
      })
      .catch(function () {
        return null;
      });
  }

  function safeGet(url) {
    if (!url || typeof global.fetch !== 'function') {
      return Promise.resolve(null);
    }
    return global
      .fetch(url, { method: 'GET' })
      .then(function (res) {
        if (!res || !res.ok) return null;
        var ct = res.headers.get('content-type') || '';
        return ct.indexOf('application/json') !== -1 ? res.json() : null;
      })
      .catch(function () {
        return null;
      });
  }

  function ensureQrLibrary(cb) {
    if (global.QRCode && typeof global.QRCode.toCanvas === 'function') {
      if (typeof cb === 'function') cb(true);
      return;
    }
    if (!global.document) {
      if (typeof cb === 'function') cb(false);
      return;
    }
    var existing = global.document.querySelector('script[data-murinda-qr-lib="1"]');
    if (existing) {
      existing.addEventListener('load', function () {
        if (typeof cb === 'function') cb(Boolean(global.QRCode && global.QRCode.toCanvas));
      });
      existing.addEventListener('error', function () {
        if (typeof cb === 'function') cb(false);
      });
      return;
    }
    var s = global.document.createElement('script');
    s.src = CFG.QR_LIB_URL;
    s.async = true;
    s.setAttribute('data-murinda-qr-lib', '1');
    s.onload = function () {
      if (typeof cb === 'function') cb(Boolean(global.QRCode && global.QRCode.toCanvas));
    };
    s.onerror = function () {
      if (typeof cb === 'function') cb(false);
    };
    global.document.head.appendChild(s);
  }

  function applyLogo(dataUrl) {
    if (!dataUrl || !global.document) return;
    var imgs = global.document.querySelectorAll(
      '[data-murinda-logo], #murinda-logo, #murinda-logo-preview, .murinda-logo, img[alt*="murinda" i], img[src*="murinda" i]'
    );
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      if (img && img.tagName === 'IMG') {
        img.src = dataUrl;
        if (!img.style.objectFit) img.style.objectFit = 'contain';
      }
    }
  }

  function setLogoFromFile(file, apiUrl) {
    return new Promise(function (resolve, reject) {
      if (!file) {
        reject(new Error('Pilih file logo terlebih dahulu.'));
        return;
      }
      var validTypes = [
        'image/png',
        'image/jpeg',
        'image/jpg',
        'image/webp',
        'image/gif',
        'image/svg+xml'
      ];
      var extOk = /\.(png|jpe?g|webp|gif|svg)$/i.test(String(file.name || ''));
      if (validTypes.indexOf(file.type) === -1 && !extOk) {
        reject(new Error('Gunakan file PNG, JPG, JPEG, WEBP, GIF, atau SVG.'));
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        reject(new Error('Ukuran logo maksimal 2 MB agar sinkronisasi tetap cepat.'));
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        var result = String(reader.result || '');
        if (!result) {
          reject(new Error('Gagal membaca isi file logo.'));
          return;
        }
        setLs(CFG.LOGO_KEY, result);
        applyLogo(result);
        emitSync('LOGO_UPDATED', { logoUrl: result, name: file.name || 'logo' });
        safePost(apiUrl || CFG.API_LOGO, {
          logo_url: result,
          logo: result,
          updated_at: new Date().toISOString()
        });
        resolve(result);
      };
      reader.onerror = function () {
        reject(new Error('Terjadi kesalahan saat membaca file.'));
      };
      reader.readAsDataURL(file);
    });
  }

  function getLogo() {
    return getLs(CFG.LOGO_KEY);
  }

  function mountLogoInput(containerOrInputId, previewId, statusId) {
    if (!global.document) return;
    var host =
      typeof containerOrInputId === 'string'
        ? global.document.getElementById(containerOrInputId)
        : containerOrInputId;

    var fileInput = null;
    var previewImg = previewId ? global.document.getElementById(previewId) : null;
    var statusEl = statusId ? global.document.getElementById(statusId) : null;

    if (host && host.tagName === 'INPUT' && host.type === 'file') {
      fileInput = host;
    } else if (host) {
      fileInput = host.querySelector('input[type="file"]');
      if (!previewImg) previewImg = host.querySelector('img');
      if (!statusEl) statusEl = host.querySelector('[data-murinda-logo-status]');

      if (!fileInput) {
        var wrap = global.document.createElement('div');
        wrap.style.display = 'inline-flex';
        wrap.style.alignItems = 'center';
        wrap.style.gap = '8px';
        wrap.style.flexWrap = 'wrap';

        fileInput = global.document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = '.png,.jpg,.jpeg,.webp,.gif,.svg,image/*';
        fileInput.setAttribute('aria-label', 'Upload Logo Murinda');

        statusEl = global.document.createElement('span');
        statusEl.style.fontSize = '12px';

        wrap.appendChild(fileInput);
        wrap.appendChild(statusEl);
        host.appendChild(wrap);
      }
    }

    var saved = getLogo();
    if (saved) {
      applyLogo(saved);
      if (previewImg && previewImg.tagName === 'IMG') previewImg.src = saved;
    }

    if (fileInput && !fileInput.__murindaBound) {
      fileInput.__murindaBound = true;
      fileInput.addEventListener('change', function (e) {
        var f = e.target && e.target.files ? e.target.files[0] : null;
        if (!f) return;
        if (statusEl) statusEl.textContent = 'Menyimpan logo...';
        setLogoFromFile(f)
          .then(function (url) {
            if (previewImg && previewImg.tagName === 'IMG') previewImg.src = url;
            if (statusEl) statusEl.textContent = 'Logo tersimpan & tersinkron.';
          })
          .catch(function (err) {
            if (statusEl) statusEl.textContent = err && err.message ? err.message : 'Gagal upload logo.';
          });
      });
    }

    onSync(function (ev) {
      if (ev && ev.type === 'LOGO_UPDATED' && ev.payload && ev.payload.logoUrl) {
        applyLogo(ev.payload.logoUrl);
        if (previewImg && previewImg.tagName === 'IMG') previewImg.src = ev.payload.logoUrl;
      }
    });
  }

  function normalizeEmp(item, index) {
    var r = item || {};
    var id = String(r.id || r.employee_id || r.nik || 'K-' + (index + 1)).trim();
    var nik = String(r.nik || r.employee_id || id).trim();
    var name = String(r.name || r.nama || r.full_name || '').trim();
    var email = String(r.email || '').trim();
    var role = String(r.role || r.jabatan || 'karyawan').trim();
    var shift = String(r.shift || '').trim();
    var active = r.active !== false && r.is_active !== false && r.status !== 'nonaktif';
    var updatedAt = String(r.updatedAt || r.updated_at || new Date().toISOString());
    var token = String(
      r.token || r.authToken || encodeSafe(JSON.stringify({ id: id, nik: nik, u: updatedAt }))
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
    var list = readJson(CFG.EMP_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function syncEmployees(list, apiUrl) {
    if (!Array.isArray(list)) return [];
    var clean = [];
    for (var i = 0; i < list.length; i++) {
      clean.push(normalizeEmp(list[i], i));
    }
    writeJson(CFG.EMP_KEY, clean);
    emitSync('EMPLOYEES_UPDATED', clean);
    safePost(apiUrl || CFG.API_EMP, { employees: clean, synced_at: new Date().toISOString() });
    return clean;
  }

  function upsertEmployee(empObj, apiUrl) {
    var current = getEmployees();
    var norm = normalizeEmp(empObj, current.length);
    norm.updatedAt = new Date().toISOString();
    norm.token = encodeSafe(JSON.stringify({ id: norm.id, nik: norm.nik, u: norm.updatedAt }));

    var found = -1;
    for (var i = 0; i < current.length; i++) {
      if (
        String(current[i].id) === String(norm.id) ||
        (norm.nik && String(current[i].nik) === String(norm.nik))
      ) {
        found = i;
        break;
      }
    }
    if (found !== -1) {
      current[found] = norm;
    } else {
      current.push(norm);
    }
    return syncEmployees(current, apiUrl);
  }

  function resolveLatestEmp(candidate) {
    var norm = normalizeEmp(candidate, 0);
    var list = getEmployees();
    for (var i = 0; i < list.length; i++) {
      if (
        String(list[i].id) === String(norm.id) ||
        (norm.nik && String(list[i].nik) === String(norm.nik))
      ) {
        return list[i];
      }
    }
    return norm;
  }

  function buildQrUrl(employee, targetPageUrl) {
    var latest = resolveLatestEmp(employee);
    var base =
      targetPageUrl ||
      (global.location ? global.location.origin + global.location.pathname : '');
    var url = new URL(base);
    var payload = {
      id: latest.id,
      nik: latest.nik,
      name: latest.name,
      role: latest.role,
      shift: latest.shift,
      active: latest.active,
      token: latest.token,
      ts: latest.updatedAt
    };
    url.searchParams.set('murinda_qr_auth', encodeSafe(JSON.stringify(payload)));
    return url.toString();
  }

  function renderEmployeeQr(container, employee, options) {
    if (!container || !employee || !global.document) return;
    var opts = options || {};
    var size = Number(opts.size) || 148;
    var qrUrl = buildQrUrl(employee, opts.targetPageUrl);

    container.innerHTML = '';
    var canvas = global.document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    container.appendChild(canvas);

    ensureQrLibrary(function (hasLib) {
      if (hasLib && global.QRCode && typeof global.QRCode.toCanvas === 'function') {
        global.QRCode.toCanvas(
          canvas,
          qrUrl,
          { width: size, margin: 1, errorCorrectionLevel: 'M' },
          function (err) {
            if (err) renderFallbackQrImg(container, size, qrUrl, employee);
          }
        );
      } else {
        renderFallbackQrImg(container, size, qrUrl, employee);
      }
    });
  }

  function renderFallbackQrImg(container, size, qrUrl, employee) {
    if (!container || !global.document) return;
    var img = global.document.createElement('img');
    img.width = size;
    img.height = size;
    img.alt = 'QR ' + (employee && employee.name ? employee.name : 'Karyawan');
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

  function autoLoginFromQr(options) {
    if (!global.location) return null;
    var opts = options || {};
    var params = new URLSearchParams(global.location.search);
    var encoded = params.get('murinda_qr_auth') || params.get('murinda_login_qr') || params.get('murinda_qr');
    if (!encoded) return null;

    var rawJson = decodeSafe(encoded);
    if (!rawJson) return null;

    var parsed = null;
    try {
      parsed = JSON.parse(rawJson);
    } catch (_) {
      return null;
    }

    if (!parsed || (!parsed.id && !parsed.nik)) return null;
    var user = resolveLatestEmp(parsed);
    if (user.active === false) return null;

    var sessionObj = {
      loggedIn: true,
      method: 'QR_DIRECT_NO_PIN',
      employee: user,
      loginAt: new Date().toISOString()
    };

    writeJson(CFG.SESSION_KEY, sessionObj);
    writeJson('murinda_active_user', user);

    try {
      if (global.sessionStorage) {
        global.sessionStorage.setItem(CFG.SESSION_KEY, JSON.stringify(sessionObj));
        global.sessionStorage.setItem('murinda_active_user', JSON.stringify(user));
      }
    } catch (_) {}

    safePost(opts.apiUrl || CFG.API_QR_LOGIN, {
      id: user.id,
      nik: user.nik,
      token: user.token
    });

    try {
      var cleanUrl = new URL(global.location.href);
      cleanUrl.searchParams.delete('murinda_qr_auth');
      cleanUrl.searchParams.delete('murinda_login_qr');
      cleanUrl.searchParams.delete('murinda_qr');
      global.history.replaceState({}, global.document.title, cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    } catch (_) {}

    emitSync('EMPLOYEE_LOGGED_IN', user);
    if (typeof opts.onSuccess === 'function') {
      try {
        opts.onSuccess(user);
      } catch (_) {}
    }
    if (opts.redirectTo && global.location.href !== opts.redirectTo) {
      global.location.replace(opts.redirectTo);
    }
    return user;
  }

  function getSession() {
    var s = readJson(CFG.SESSION_KEY, null);
    if (s && s.loggedIn && s.employee) return s;
    try {
      if (global.sessionStorage) {
        var raw = global.sessionStorage.getItem(CFG.SESSION_KEY);
        if (raw) {
          var p = JSON.parse(raw);
          if (p && p.loggedIn && p.employee) return p;
        }
      }
    } catch (_) {}
    return null;
  }

  if (global.addEventListener) {
    global.addEventListener('storage', function (ev) {
      if (!ev || !ev.key) return;
      if (ev.key === CFG.LOGO_KEY && ev.newValue) {
        applyLogo(ev.newValue);
        fireLocal('LOGO_UPDATED', { logoUrl: ev.newValue, source: 'storage' });
      } else if (ev.key === CFG.EMP_KEY && ev.newValue) {
        try {
          fireLocal('EMPLOYEES_UPDATED', JSON.parse(ev.newValue));
        } catch (_) {}
      }
    });

    global.addEventListener('DOMContentLoaded', function () {
      var logo = getLogo();
      if (logo) {
        applyLogo(logo);
      } else {
        safeGet(CFG.API_LOGO).then(function (d) {
          var url = d && (d.logo_url || d.logoUrl || d.logo || (d.data && d.data.logo_url));
          if (url) {
            setLs(CFG.LOGO_KEY, url);
            applyLogo(url);
            fireLocal('LOGO_UPDATED', { logoUrl: url, source: 'server' });
          }
        });
      }

      safeGet(CFG.API_EMP).then(function (d) {
        var arr = Array.isArray(d) ? d : d && (d.employees || d.data);
        if (Array.isArray(arr) && arr.length > 0) {
          var clean = [];
          for (var i = 0; i < arr.length; i++) {
            clean.push(normalizeEmp(arr[i], i));
          }
          writeJson(CFG.EMP_KEY, clean);
          fireLocal('EMPLOYEES_UPDATED', clean);
        }
      });

      autoLoginFromQr();
    });
  }

  global.MurindaSystem = {
    __initialized: true,
    onSync: onSync,
    applyLogo: applyLogo,
    setLogoFromFile: setLogoFromFile,
    getLogo: getLogo,
    mountLogoInput: mountLogoInput,
    getEmployees: getEmployees,
    syncEmployees: syncEmployees,
    upsertEmployee: upsertEmployee,
    buildQrUrl: buildQrUrl,
    renderEmployeeQr: renderEmployeeQr,
    autoLoginFromQr: autoLoginFromQr,
    getSession: getSession
  };
})(typeof window !== 'undefined' ? window : this);
