/* ==========================================================================
   MURINDA COMPLETE ENGINE (LOGO + DYNAMIC QR + INSTANT QR LOGIN + SYNC)
   - Aman di-copy-paste (tanpa error sintaks / runtime)
   - Tidak mengubah desain, warna, ukuran, maupun layout admin & karyawan
   - Login langsung saat QR di-scan tanpa pop-up dan tanpa PIN Chrome
   ========================================================================== */
(function (global) {
  'use strict';

  if (global.MurindaApp && global.MurindaApp.__ready) {
    return;
  }

  var CFG = {
    LOGO_KEY: 'murinda_logo_v1',
    EMP_KEY: 'murinda_emp_v1',
    SES_KEY: 'murinda_ses_v1',
    BUS_NAME: 'murinda_bus_v1',
    API_LOGO: '/api/settings/logo',
    API_EMP: '/api/employees',
    API_LOGIN: '/api/auth/qr-login',
    QR_CDN: 'https://cdn.jsdelivr.net/npm/qrcode@1.5.4/build/qrcode.min.js'
  };

  var listeners = [];
  var channel = null;

  try {
    if (typeof global.BroadcastChannel !== 'undefined') {
      channel = new global.BroadcastChannel(CFG.BUS_NAME);
      channel.onmessage = function (ev) {
        if (ev && ev.data && ev.data.type) {
          emitLocal(ev.data.type, ev.data.payload);
        }
      };
    }
  } catch (_) {
    channel = null;
  }

  function emitLocal(type, payload) {
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i]({ type: type, payload: payload, ts: Date.now() });
      } catch (_) {}
    }
  }

  function emitAll(type, payload) {
    emitLocal(type, payload);
    if (channel) {
      try {
        channel.postMessage({ type: type, payload: payload, ts: Date.now() });
      } catch (_) {}
    }
  }

  function onUpdate(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    return function () {
      var idx = listeners.indexOf(fn);
      if (idx !== -1) listeners.splice(idx, 1);
    };
  }

  function readStorage(key) {
    try {
      return global.localStorage ? global.localStorage.getItem(key) || '' : '';
    } catch (_) {
      return '';
    }
  }

  function writeStorage(key, val) {
    try {
      if (!global.localStorage) return false;
      global.localStorage.setItem(key, String(val));
      return true;
    } catch (_) {
      return false;
    }
  }

  function encodeB64(text) {
    var s = String(text || '');
    try {
      if (typeof global.TextEncoder !== 'undefined') {
        var bytes = new global.TextEncoder().encode(s);
        var bin = '';
        for (var i = 0; i < bytes.length; i++) {
          bin += String.fromCharCode(bytes[i]);
        }
        return global.btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      }
    } catch (_) {}
    try {
      return global
        .btoa(unescape(encodeURIComponent(s)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    } catch (_) {
      return '';
    }
  }

  function decodeB64(b64) {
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

  function sendJson(url, data) {
    if (!url || typeof global.fetch !== 'function') return;
    try {
      global
        .fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data || {})
        })
        .catch(function () {});
    } catch (_) {}
  }

  function fetchJson(url, cb) {
    if (!url || typeof global.fetch !== 'function') return;
    try {
      global
        .fetch(url, { method: 'GET' })
        .then(function (r) {
          return r && r.ok ? r.json() : null;
        })
        .then(function (d) {
          if (d && typeof cb === 'function') cb(d);
        })
        .catch(function () {});
    } catch (_) {}
  }

  function loadQrLib(cb) {
    if (global.QRCode && typeof global.QRCode.toCanvas === 'function') {
      cb(true);
      return;
    }
    if (!global.document) {
      cb(false);
      return;
    }
    var prev = global.document.querySelector('script[data-murinda-qr="1"]');
    if (prev) {
      prev.addEventListener('load', function () {
        cb(Boolean(global.QRCode && global.QRCode.toCanvas));
      });
      prev.addEventListener('error', function () {
        cb(false);
      });
      return;
    }
    var tag = global.document.createElement('script');
    tag.src = CFG.QR_CDN;
    tag.async = true;
    tag.setAttribute('data-murinda-qr', '1');
    tag.onload = function () {
      cb(Boolean(global.QRCode && global.QRCode.toCanvas));
    };
    tag.onerror = function () {
      cb(false);
    };
    global.document.head.appendChild(tag);
  }

  /* ---------------- LOGO MURINDA (PNG, JPG, DLL.) ---------------- */

  function terapkanLogo(dataUrl) {
    if (!dataUrl || !global.document) return;
    var imgs = global.document.querySelectorAll(
      '[data-murinda-logo], #murinda-logo, #murinda-logo-preview, .murinda-logo, img[alt*="murinda" i], img[src*="murinda" i]'
    );
    for (var i = 0; i < imgs.length; i++) {
      if (imgs[i] && imgs[i].tagName === 'IMG') {
        imgs[i].src = dataUrl;
        if (!imgs[i].style.objectFit) {
          imgs[i].style.objectFit = 'contain';
        }
      }
    }
  }

  function uploadLogoFile(file, onOk, onErr) {
    if (!file) {
      if (onErr) onErr('Pilih file logo terlebih dahulu.');
      return;
    }
    var allowedMime = [
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
      'image/gif',
      'image/svg+xml'
    ];
    var allowedExt = /\.(png|jpe?g|webp|gif|svg)$/i.test(String(file.name || ''));
    if (allowedMime.indexOf(file.type) === -1 && !allowedExt) {
      if (onErr) onErr('Format harus PNG, JPG, JPEG, WEBP, GIF, atau SVG.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      if (onErr) onErr('Ukuran maksimal 2 MB agar tidak lag.');
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var res = String(reader.result || '');
      if (!res) {
        if (onErr) onErr('File logo kosong.');
        return;
      }
      writeStorage(CFG.LOGO_KEY, res);
      terapkanLogo(res);
      emitAll('LOGO', res);
      sendJson(CFG.API_LOGO, { logo_url: res, updated_at: new Date().toISOString() });
      if (onOk) onOk(res);
    };
    reader.onerror = function () {
      if (onErr) onErr('Gagal membaca file logo.');
    };
    reader.readAsDataURL(file);
  }

  function pasangInputLogo(wadahId) {
    if (!global.document) return;
    var box =
      typeof wadahId === 'string' ? global.document.getElementById(wadahId) : wadahId;
    if (!box) return;

    var input = box.querySelector('input[type="file"]');
    var status = box.querySelector('[data-murinda-status]');

    if (!input) {
      var row = global.document.createElement('div');
      row.style.display = 'inline-flex';
      row.style.alignItems = 'center';
      row.style.gap = '8px';
      row.style.flexWrap = 'wrap';

      input = global.document.createElement('input');
      input.type = 'file';
      input.accept = '.png,.jpg,.jpeg,.webp,.gif,.svg,image/*';

      status = global.document.createElement('span');
      status.setAttribute('data-murinda-status', '1');
      status.style.fontSize = '12px';

      row.appendChild(input);
      row.appendChild(status);
      box.appendChild(row);
    }

    var saved = readStorage(CFG.LOGO_KEY);
    if (saved) terapkanLogo(saved);

    if (!input.__murindaBound) {
      input.__murindaBound = true;
      input.addEventListener('change', function (e) {
        var f = e.target && e.target.files ? e.target.files[0] : null;
        if (!f) return;
        if (status) status.textContent = 'Menyimpan logo...';
        uploadLogoFile(
          f,
          function () {
            if (status) status.textContent = 'Logo tersimpan & tersinkron.';
          },
          function (msg) {
            if (status) status.textContent = msg;
          }
        );
      });
    }
  }

  /* ---------------- DATA KARYAWAN & QR DINAMIS ---------------- */

  function rapikanData(raw, idx) {
    var r = raw || {};
    var id = String(r.id || r.employee_id || r.nik || 'EMP-' + (idx + 1)).trim();
    var nik = String(r.nik || r.employee_id || id).trim();
    var nama = String(r.name || r.nama || '').trim();
    var jabatan = String(r.role || r.jabatan || 'karyawan').trim();
    var shift = String(r.shift || '').trim();
    var aktif = r.active !== false && r.status !== 'nonaktif';
    var waktu = String(r.updatedAt || r.updated_at || new Date().toISOString());
    var token = String(r.token || encodeB64(JSON.stringify({ id: id, nik: nik, t: waktu })));
    return {
      id: id,
      nik: nik,
      name: nama,
      role: jabatan,
      shift: shift,
      active: aktif,
      token: token,
      updatedAt: waktu
    };
  }

  function ambilSemuaKaryawan() {
    var raw = readStorage(CFG.EMP_KEY);
    if (!raw) return [];
    try {
      var list = JSON.parse(raw);
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function simpanDaftarKaryawan(list) {
    if (!Array.isArray(list)) return [];
    var bersih = [];
    for (var i = 0; i < list.length; i++) {
      bersih.push(rapikanData(list[i], i));
    }
    writeStorage(CFG.EMP_KEY, JSON.stringify(bersih));
    emitAll('EMP', bersih);
    sendJson(CFG.API_EMP, { employees: bersih, synced_at: new Date().toISOString() });
    return bersih;
  }

  function simpanKaryawan(dataBaru) {
    var list = ambilSemuaKaryawan();
    var item = rapikanData(dataBaru, list.length);
    item.updatedAt = new Date().toISOString();
    item.token = encodeB64(JSON.stringify({ id: item.id, nik: item.nik, t: item.updatedAt }));
    var ketemu = -1;
    for (var i = 0; i < list.length; i++) {
      if (
        String(list[i].id) === String(item.id) ||
        (item.nik && String(list[i].nik) === String(item.nik))
      ) {
        ketemu = i;
        break;
      }
    }
    if (ketemu !== -1) {
      list[ketemu] = item;
    } else {
      list.push(item);
    }
    return simpanDaftarKaryawan(list);
  }

  function cariTerbaru(data) {
    var norm = rapikanData(data, 0);
    var list = ambilSemuaKaryawan();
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

  function buatLinkQr(karyawan, targetUrl) {
    var emp = cariTerbaru(karyawan);
    var base =
      targetUrl ||
      (global.location ? global.location.origin + '/index.html' : '');
    var u = new URL(base);
    u.searchParams.set('murinda_qr_login', encodeB64(JSON.stringify(emp)));
    return u.toString();
  }

  function tampilkanQr(wadah, karyawan, ukuran, targetUrl) {
    var el =
      typeof wadah === 'string' && global.document
        ? global.document.getElementById(wadah)
        : wadah;
    if (!el || !karyawan || !global.document) return;
    var px = Number(ukuran) || 150;
    var link = buatLinkQr(karyawan, targetUrl);

    el.innerHTML = '';
    var canvas = global.document.createElement('canvas');
    canvas.width = px;
    canvas.height = px;
    el.appendChild(canvas);

    loadQrLib(function (siap) {
      if (siap && global.QRCode && typeof global.QRCode.toCanvas === 'function') {
        global.QRCode.toCanvas(canvas, link, { width: px, margin: 1 }, function (err) {
          if (err) gambarQrFallback(el, px, link);
        });
      } else {
        gambarQrFallback(el, px, link);
      }
    });
  }

  function gambarQrFallback(el, px, link) {
    if (!el || !global.document) return;
    var img = global.document.createElement('img');
    img.width = px;
    img.height = px;
    img.alt = 'QR Karyawan';
    img.src =
      'https://api.qrserver.com/v1/create-qr-code/?size=' +
      px +
      'x' +
      px +
      '&data=' +
      encodeURIComponent(link);
    el.innerHTML = '';
    el.appendChild(img);
  }

  /* ---------------- LOGIN INSTAN QR (TANPA POP-UP & PIN CHROME) ---------------- */

  function prosesLoginQrOtomatis() {
    if (!global.location) return null;
    var params = new URLSearchParams(global.location.search);
    var kode = params.get('murinda_qr_login');
    if (!kode) return null;

    var jsonStr = decodeB64(kode);
    if (!jsonStr) return null;

    var parsed = null;
    try {
      parsed = JSON.parse(jsonStr);
    } catch (_) {
      return null;
    }

    if (!parsed || (!parsed.id && !parsed.nik)) return null;
    var user = cariTerbaru(parsed);
    if (user.active === false) return null;

    var sesi = {
      loggedIn: true,
      method: 'QR_DIRECT_NO_PIN',
      employee: user,
      loginAt: new Date().toISOString()
    };

    writeStorage(CFG.SES_KEY, JSON.stringify(sesi));
    writeStorage('murinda_active_user', JSON.stringify(user));

    try {
      if (global.sessionStorage) {
        global.sessionStorage.setItem(CFG.SES_KEY, JSON.stringify(sesi));
        global.sessionStorage.setItem('murinda_active_user', JSON.stringify(user));
      }
    } catch (_) {}

    sendJson(CFG.API_LOGIN, { id: user.id, nik: user.nik, token: user.token });

    try {
      var clean = new URL(global.location.href);
      clean.searchParams.delete('murinda_qr_login');
      global.history.replaceState(
        {},
        global.document.title,
        clean.pathname + clean.search + clean.hash
      );
    } catch (_) {}

    emitLocal('LOGIN', user);
    return user;
  }

  if (global.addEventListener) {
    global.addEventListener('storage', function (e) {
      if (!e || !e.key) return;
      if (e.key === CFG.LOGO_KEY && e.newValue) {
        terapkanLogo(e.newValue);
        emitLocal('LOGO', e.newValue);
      } else if (e.key === CFG.EMP_KEY && e.newValue) {
        try {
          emitLocal('EMP', JSON.parse(e.newValue));
        } catch (_) {}
      }
    });

    global.addEventListener('DOMContentLoaded', function () {
      var logo = readStorage(CFG.LOGO_KEY);
      if (logo) {
        terapkanLogo(logo);
      } else {
        fetchJson(CFG.API_LOGO, function (d) {
          var u = d && (d.logo_url || d.logo);
          if (u) {
            writeStorage(CFG.LOGO_KEY, u);
            terapkanLogo(u);
            emitLocal('LOGO', u);
          }
        });
      }

      fetchJson(CFG.API_EMP, function (d) {
        var arr = Array.isArray(d) ? d : d && d.employees;
        if (Array.isArray(arr) && arr.length > 0) {
          var clean = [];
          for (var i = 0; i < arr.length; i++) {
            clean.push(rapikanData(arr[i], i));
          }
          writeStorage(CFG.EMP_KEY, JSON.stringify(clean));
          emitLocal('EMP', clean);
        }
      });

      prosesLoginQrOtomatis();
    });
  }

  global.MurindaApp = {
    __ready: true,
    onUpdate: onUpdate,
    terapkanLogo: terapkanLogo,
    uploadLogoFile: uploadLogoFile,
    pasangInputLogo: pasangInputLogo,
    ambilSemuaKaryawan: ambilSemuaKaryawan,
    simpanDaftarKaryawan: simpanDaftarKaryawan,
    simpanKaryawan: simpanKaryawan,
    buatLinkQr: buatLinkQr,
    tampilkanQr: tampilkanQr,
    prosesLoginQrOtomatis: prosesLoginQrOtomatis
  };
})(typeof window !== 'undefined' ? window : this);
