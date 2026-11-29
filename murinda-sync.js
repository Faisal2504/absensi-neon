(function (global) {
  'use strict';
  if (global.MurindaApp && global.MurindaApp.__ok) return;

  var KEY_LOGO = 'murinda_logo_v1';
  var KEY_EMP = 'murinda_emp_v1';
  var KEY_SES = 'murinda_ses_v1';
  var BUS_NAME = 'murinda_bus_v1';

  var subs = [];
  var bc = null;
  try {
    if (typeof global.BroadcastChannel !== 'undefined') {
      bc = new global.BroadcastChannel(BUS_NAME);
      bc.onmessage = function (e) {
        if (e && e.data && e.data.type) notify(e.data.type, e.data.payload);
      };
    }
  } catch (_) {}

  function notify(type, payload) {
    for (var i = 0; i < subs.length; i++) {
      try { subs[i]({ type: type, payload: payload }); } catch (_) {}
    }
  }

  function broadcast(type, payload) {
    notify(type, payload);
    if (bc) {
      try { bc.postMessage({ type: type, payload: payload }); } catch (_) {}
    }
  }

  function onUpdate(fn) {
    if (typeof fn !== 'function') return;
    subs.push(fn);
  }

  function readLs(k) {
    try { return global.localStorage ? global.localStorage.getItem(k) || '' : ''; } catch (_) { return ''; }
  }

  function writeLs(k, v) {
    try {
      if (!global.localStorage) return false;
      global.localStorage.setItem(k, String(v));
      return true;
    } catch (_) { return false; }
  }

  function toB64(str) {
    try {
      var bytes = new TextEncoder().encode(String(str || ''));
      var bin = '';
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return global.btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch (_) {
      try {
        return global.btoa(unescape(encodeURIComponent(String(str || '')))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      } catch (__) { return ''; }
    }
  }

  function fromB64(b64) {
    var s = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    try {
      var bin = global.atob(s);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    } catch (_) {
      try { return decodeURIComponent(escape(global.atob(s))); } catch (__) { return ''; }
    }
  }

  function postJson(url, data) {
    if (!url || typeof global.fetch !== 'function') return;
    try {
      global.fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data || {})
      }).catch(function () {});
    } catch (_) {}
  }

  function getJson(url, cb) {
    if (!url || typeof global.fetch !== 'function') return;
    try {
      global.fetch(url, { method: 'GET' })
        .then(function (r) { return r && r.ok ? r.json() : null; })
        .then(function (d) { if (d && typeof cb === 'function') cb(d); })
        .catch(function () {});
    } catch (_) {}
  }

  function ensureQrLib(cb) {
    if (global.QRCode && typeof global.QRCode.toCanvas === 'function') { cb(true); return; }
    if (!global.document) { cb(false); return; }
    var old = global.document.querySelector('script[data-qr-murinda="1"]');
    if (old) {
      old.addEventListener('load', function () { cb(Boolean(global.QRCode && global.QRCode.toCanvas)); });
      old.addEventListener('error', function () { cb(false); });
      return;
    }
    var el = global.document.createElement('script');
    el.src = 'https://cdn.jsdelivr.net/npm/qrcode@1.5.4/build/qrcode.min.js';
    el.async = true;
    el.setAttribute('data-qr-murinda', '1');
    el.onload = function () { cb(Boolean(global.QRCode && global.QRCode.toCanvas)); };
    el.onerror = function () { cb(false); };
    global.document.head.appendChild(el);
  }

  /* ---- LOGO MURINDA ---- */
  function terapkanLogo(url) {
    if (!url || !global.document) return;
    var list = global.document.querySelectorAll(
      '[data-murinda-logo], #murinda-logo, #murinda-logo-preview, .murinda-logo, img[alt*="murinda" i], img[src*="murinda" i]'
    );
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].tagName === 'IMG') {
        list[i].src = url;
        if (!list[i].style.objectFit) list[i].style.objectFit = 'contain';
      }
    }
  }

  function uploadLogoFile(file, onDone, onErr) {
    if (!file) {
      if (onErr) onErr('Pilih file logo dulu.');
      return;
    }
    var okMime = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif', 'image/svg+xml'];
    var okExt = /\.(png|jpe?g|webp|gif|svg)$/i.test(String(file.name || ''));
    if (okMime.indexOf(file.type) === -1 && !okExt) {
      if (onErr) onErr('Format harus PNG, JPG, JPEG, WEBP, GIF, atau SVG.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      if (onErr) onErr('Ukuran maksimal 2 MB.');
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var dataUrl = String(reader.result || '');
      if (!dataUrl) {
        if (onErr) onErr('File logo kosong.');
        return;
      }
      writeLs(KEY_LOGO, dataUrl);
      terapkanLogo(dataUrl);
      broadcast('LOGO', dataUrl);
      postJson('/api/settings/logo', { logo_url: dataUrl, updated_at: new Date().toISOString() });
      if (onDone) onDone(dataUrl);
    };
    reader.onerror = function () {
      if (onErr) onErr('Gagal membaca file.');
    };
    reader.readAsDataURL(file);
  }

  function pasangInputLogo(targetId) {
    if (!global.document) return;
    var box = typeof targetId === 'string' ? global.document.getElementById(targetId) : targetId;
    if (!box) return;

    var input = box.querySelector('input[type="file"]');
    var info = box.querySelector('[data-logo-info]');
    if (!input) {
      var wrap = global.document.createElement('div');
      wrap.style.display = 'inline-flex';
      wrap.style.alignItems = 'center';
      wrap.style.gap = '8px';
      wrap.style.flexWrap = 'wrap';

      input = global.document.createElement('input');
      input.type = 'file';
      input.accept = '.png,.jpg,.jpeg,.webp,.gif,.svg,image/*';

      info = global.document.createElement('span');
      info.setAttribute('data-logo-info', '1');
      info.style.fontSize = '12px';

      wrap.appendChild(input);
      wrap.appendChild(info);
      box.appendChild(wrap);
    }

    var tersimpan = readLs(KEY_LOGO);
    if (tersimpan) terapkanLogo(tersimpan);

    if (!input.__siap) {
      input.__siap = true;
      input.addEventListener('change', function (e) {
        var f = e.target && e.target.files ? e.target.files[0] : null;
        if (!f) return;
        if (info) info.textContent = 'Menyimpan...';
        uploadLogoFile(
          f,
          function () { if (info) info.textContent = 'Logo tersimpan.'; },
          function (pesan) { if (info) info.textContent = pesan; }
        );
      });
    }
  }

  /* ---- DATA KARYAWAN & QR DINAMIS ---- */
  function rapikanKaryawan(raw, idx) {
    var r = raw || {};
    var id = String(r.id || r.employee_id || r.nik || 'K-' + (idx + 1)).trim();
    var nik = String(r.nik || r.employee_id || id).trim();
    var nama = String(r.name || r.nama || '').trim();
    var jabatan = String(r.role || r.jabatan || 'karyawan').trim();
    var shift = String(r.shift || '').trim();
    var aktif = r.active !== false && r.status !== 'nonaktif';
    var waktu = String(r.updatedAt || r.updated_at || new Date().toISOString());
    var token = String(r.token || toB64(JSON.stringify({ id: id, nik: nik, t: waktu })));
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
    var raw = readLs(KEY_EMP);
    if (!raw) return [];
    try {
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
  }

  function simpanDaftarKaryawan(list) {
    if (!Array.isArray(list)) return [];
    var bersih = [];
    for (var i = 0; i < list.length; i++) bersih.push(rapikanKaryawan(list[i], i));
    writeLs(KEY_EMP, JSON.stringify(bersih));
    broadcast('EMP', bersih);
    postJson('/api/employees', { employees: bersih, synced_at: new Date().toISOString() });
    return bersih;
  }

  function simpanKaryawan(dataBaru) {
    var list = ambilSemuaKaryawan();
    var item = rapikanKaryawan(dataBaru, list.length);
    item.updatedAt = new Date().toISOString();
    item.token = toB64(JSON.stringify({ id: item.id, nik: item.nik, t: item.updatedAt }));
    var ketemu = -1;
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(item.id) || (item.nik && String(list[i].nik) === String(item.nik))) {
        ketemu = i;
        break;
      }
    }
    if (ketemu !== -1) list[ketemu] = item;
    else list.push(item);
    return simpanDaftarKaryawan(list);
  }

  function cariDataTerbaru(data) {
    var norm = rapikanKaryawan(data, 0);
    var list = ambilSemuaKaryawan();
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(norm.id) || (norm.nik && String(list[i].nik) === String(norm.nik))) {
        return list[i];
      }
    }
    return norm;
  }

  function buatLinkQr(karyawan, halamanTujuan) {
    var emp = cariDataTerbaru(karyawan);
    var base = halamanTujuan || (global.location ? global.location.origin + '/karyawan.html' : '');
    var u = new URL(base);
    u.searchParams.set('murinda_qr_login', toB64(JSON.stringify(emp)));
    return u.toString();
  }

  function tampilkanQr(wadah, karyawan, ukuran, halamanTujuan) {
    var el = typeof wadah === 'string' && global.document ? global.document.getElementById(wadah) : wadah;
    if (!el || !karyawan || !global.document) return;
    var px = Number(ukuran) || 150;
    var link = buatLinkQr(karyawan, halamanTujuan);

    el.innerHTML = '';
    var canvas = global.document.createElement('canvas');
    canvas.width = px;
    canvas.height = px;
    el.appendChild(canvas);

    ensureQrLib(function (siap) {
      if (siap && global.QRCode && typeof global.QRCode.toCanvas === 'function') {
        global.QRCode.toCanvas(canvas, link, { width: px, margin: 1 }, function (err) {
          if (err) gambarQrCadangan(el, px, link);
        });
      } else {
        gambarQrCadangan(el, px, link);
      }
    });
  }

  function gambarQrCadangan(el, px, link) {
    if (!el || !global.document) return;
    var img = global.document.createElement('img');
    img.width = px;
    img.height = px;
    img.alt = 'QR Karyawan';
    img.src = 'https://api.qrserver.com/v1/create-qr-code/?size=' + px + 'x' + px + '&data=' + encodeURIComponent(link);
    el.innerHTML = '';
    el.appendChild(img);
  }

  /* ---- LOGIN LANGSUNG SAAT QR DI-SCAN (TANPA POP-UP & PIN CHROME) ---- */
  function prosesLoginQrOtomatis() {
    if (!global.location) return null;
    var q = new URLSearchParams(global.location.search);
    var kode = q.get('murinda_qr_login');
    if (!kode) return null;

    var jsonStr = fromB64(kode);
    if (!jsonStr) return null;

    var parsed = null;
    try { parsed = JSON.parse(jsonStr); } catch (_) { return null; }
    if (!parsed || (!parsed.id && !parsed.nik)) return null;

    var user = cariDataTerbaru(parsed);
    if (user.active === false) return null;

    var sesi = {
      loggedIn: true,
      method: 'QR_DIRECT',
      employee: user,
      loginAt: new Date().toISOString()
    };

    writeLs(KEY_SES, JSON.stringify(sesi));
    writeLs('murinda_active_user', JSON.stringify(user));
    try {
      if (global.sessionStorage) {
        global.sessionStorage.setItem(KEY_SES, JSON.stringify(sesi));
        global.sessionStorage.setItem('murinda_active_user', JSON.stringify(user));
      }
    } catch (_) {}

    postJson('/api/auth/qr-login', { id: user.id, nik: user.nik, token: user.token });

    try {
      var bersih = new URL(global.location.href);
      bersih.searchParams.delete('murinda_qr_login');
      global.history.replaceState({}, global.document.title, bersih.pathname + bersih.search + bersih.hash);
    } catch (_) {}

    notify('LOGIN', user);
    return user;
  }

  if (global.addEventListener) {
    global.addEventListener('storage', function (e) {
      if (!e || !e.key) return;
      if (e.key === KEY_LOGO && e.newValue) {
        terapkanLogo(e.newValue);
        notify('LOGO', e.newValue);
      } else if (e.key === KEY_EMP && e.newValue) {
        try { notify('EMP', JSON.parse(e.newValue)); } catch (_) {}
      }
    });

    global.addEventListener('DOMContentLoaded', function () {
      var logo = readLs(KEY_LOGO);
      if (logo) terapkanLogo(logo);
      else {
        getJson('/api/settings/logo', function (d) {
          var u = d && (d.logo_url || d.logo);
          if (u) { writeLs(KEY_LOGO, u); terapkanLogo(u); notify('LOGO', u); }
        });
      }

      getJson('/api/employees', function (d) {
        var arr = Array.isArray(d) ? d : (d && d.employees);
        if (Array.isArray(arr) && arr.length > 0) {
          var clean = [];
          for (var i = 0; i < arr.length; i++) clean.push(rapikanKaryawan(arr[i], i));
          writeLs(KEY_EMP, JSON.stringify(clean));
          notify('EMP', clean);
        }
      });

      prosesLoginQrOtomatis();
    });
  }

  global.MurindaApp = {
    __ok: true,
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
