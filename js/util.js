/* ==========================================================================
   RAYA Web — utilities
   ========================================================================== */
(function () {
  'use strict';
  const R = (window.RAYA = window.RAYA || {});

  /* ---------------- DOM ---------------- */
  R.$ = (sel, root) => (root || document).querySelector(sel);
  R.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  R.on = (root, ev, sel, fn) => {
    root.addEventListener(ev, (e) => {
      const t = e.target.closest(sel);
      if (t && root.contains(t)) fn(e, t);
    });
  };
  R.esc = (v) =>
    String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  /* ---------------- numbers ---------------- */
  const nf = new Intl.NumberFormat('id-ID');
  R.fmtNum = (n, digits) => {
    const v = Number(n) || 0;
    if (digits == null) return nf.format(Math.round(v));
    return new Intl.NumberFormat('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
  };
  R.rp = (n) => 'Rp ' + R.fmtNum(n);
  R.rpShort = (n) => {
    const v = Math.abs(Number(n) || 0);
    if (v >= 1e9) return 'Rp ' + R.fmtNum(v / 1e9, 2).replace(/,00$/, '') + ' M';
    if (v >= 1e6) return 'Rp ' + R.fmtNum(v / 1e6, 2).replace(/,00$/, '') + ' jt';
    if (v >= 1e3) return 'Rp ' + R.fmtNum(v / 1e3, 1).replace(/,0$/, '') + ' rb';
    return 'Rp ' + R.fmtNum(v);
  };
  R.pct = (n, d) => R.fmtNum(Number(n) || 0, d == null ? 2 : d) + '%';

  R.parseNum = function (input) {
    if (input == null) return 0;
    if (typeof input === 'number') return isFinite(input) ? input : 0;
    let s = String(input).replace(/[^\d.,\-]/g, '').trim();
    if (!s || s === '-' || s === '.' || s === ',') return 0;
    const neg = s.startsWith('-');
    s = s.replace(/-/g, '');
    const hasC = s.includes(','), hasD = s.includes('.');
    let out;
    if (hasC && hasD) {
      const lastC = s.lastIndexOf(','), lastD = s.lastIndexOf('.');
      if (lastC > lastD) out = s.replace(/\./g, '').replace(',', '.');
      else out = s.replace(/,/g, '');
    } else if (hasC) {
      const m = s.match(/^\d{1,3}(,\d{3})+$/);
      out = m ? s.replace(/,/g, '') : s.replace(',', '.');
    } else if (hasD) {
      const m = s.match(/^\d{1,3}(\.\d{3})+$/);
      out = m ? s.replace(/\./g, '') : s;
    } else out = s;
    const n = parseFloat(out);
    if (!isFinite(n)) return 0;
    return neg ? -n : n;
  };

  R.clampPct = (n) => Math.max(0, Math.min(100, Number(n) || 0));

  /* ---------------- CSV ---------------- */
  R.parseCsv = function (text) {
    const rows = [];
    let row = [], field = '', inQ = false;
    const s = String(text || '').replace(/^\uFEFF/, '');
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (inQ) {
        if (c === '"') {
          if (s[i + 1] === '"') { field += '"'; i++; }
          else inQ = false;
        } else field += c;
      } else if (c === '"') inQ = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (c === '\r') { /* skip */ }
      else field += c;
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows;
  };

  /* ---------------- dates ---------------- */
  const MONTHS_ID = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const DAYS_ID = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
  R.MONTHS_ID = MONTHS_ID;
  R.DAYS_ID = DAYS_ID;

  R.parseDateAny = function (v) {
    if (!v) return null;
    if (v instanceof Date) return v;
    const s = String(v).trim();
    let m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) {
      const d = new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
      if (!isNaN(d)) return d;
    }
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) {
      const d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
      if (!isNaN(d)) return d;
    }
    const d = new Date(s);
    return isNaN(d) ? null : d;
  };
  R.fmtDate = function (v, opts) {
    const d = R.parseDateAny(v);
    if (!d) return String(v || '');
    const o = opts || {};
    if (o.iso) return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    if (o.time) return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (o.short) return d.getDate() + ' ' + MONTHS_ID[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear();
    if (o.day) return DAYS_ID[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS_ID[d.getMonth()] + ' ' + d.getFullYear();
    if (o.month) return MONTHS_ID[d.getMonth()] + ' ' + d.getFullYear();
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
  };
  R.timeAgo = function (v) {
    const d = R.parseDateAny(v);
    if (!d) return '';
    const sec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (sec < 45) return 'baru saja';
    if (sec < 3600) return Math.floor(sec / 60) + ' menit lalu';
    if (sec < 86400) return Math.floor(sec / 3600) + ' jam lalu';
    if (sec < 604800) return Math.floor(sec / 86400) + ' hari lalu';
    return R.fmtDate(v, { short: true });
  };
  R.todayIso = () => R.fmtDate(new Date(), { iso: true });
  R.todayDisplay = () => R.fmtDate(new Date());
  R.nowStamp = function () {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') +
      ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0');
  };
  R.todayKey = () => {
    const d = new Date();
    return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  };
  R.greeting = function () {
    const h = new Date().getHours();
    if (h < 11) return 'Selamat pagi';
    if (h < 15) return 'Selamat siang';
    if (h < 18) return 'Selamat sore';
    return 'Selamat malam';
  };
  R.weekday = () => new Date().getDay();
  R.rayonToday = () => {
    const map = { 1: 'R01', 2: 'R02', 3: 'R03', 4: 'R04', 5: 'R05', 6: 'R06' };
    return map[new Date().getDay()] || '';
  };
  R.weekOfYear = (d) => {
    const date = new Date(Date.UTC((d || new Date()).getFullYear(), (d || new Date()).getMonth(), (d || new Date()).getDate()));
    const dayNum = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    return Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
  };
  R.cycleToday = () => (R.weekOfYear() % 2 !== 0 ? 'M2C24' : 'M2C13');
  R.cycles = () => ['M2C24', 'M2C13', 'M1'];

  /* ---------------- misc ---------------- */
  R.initials = function (name) {
    const clean = String(name || '').replace(/^(GDKDA|AEPDA|ASSDA|SAE|GDK|AEP|ASS)[\-\s]+/i, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (!parts.length) return 'R';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };
  R.debounce = function (fn, ms) {
    let t;
    return function (...args) { clearTimeout(t); t = setTimeout(() => fn.apply(this, args), ms || 220); };
  };
  R.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  R.uid = () => Math.random().toString(36).slice(2, 10);
  R.clip = async function (text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
  };
  R.normDepo = (v) => String(v || '').replace(/^PMA\s+/i, '').trim();
  R.normLevel = (v) => String(v || '').toUpperCase();

  /* ---------------- storage ---------------- */
  R.store = {
    get(k, d) {
      try { const v = localStorage.getItem('raya.' + k); return v == null ? d : JSON.parse(v); }
      catch (e) { return d; }
    },
    set(k, v) { try { localStorage.setItem('raya.' + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem('raya.' + k); } catch (e) {} }
  };

  /* ---------------- icons ---------------- */
  const P = {
    home: 'M12 3 2 12h3v9h6v-6h2v6h6v-9h3L12 3Z',
    chart: 'M4 20h16v2H2V2h2v18Zm3-8h3v6H7v-6Zm5-5h3v11h-3V7Zm5-4h3v15h-3V3Z',
    bars: 'M5 21V9h4v12H5Zm5 0V3h4v18h-4Zm5 0v-7h4v7h-4Z',
    user: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.4 0-8 2.4-8 5.3V22h16v-2.7c0-2.9-3.6-5.3-8-5.3Z',
    users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7 1a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM9 13c-3.3 0-6 1.8-6 4v3h12v-3c0-2.2-2.7-4-6-4Zm7 .5c2.6.4 4.5 2 4.5 3.9V20H17v-3.4c0-1.2-.4-2.3-1-3.1Z',
    back: 'M15 5l-7 7 7 7',
    chevron: 'M9 6l6 6-6 6',
    down: 'm6 9 6 6 6-6',
    up: 'm18 15-6-6-6 6',
    bell: 'M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22Zm7-6-1.5-1.7V9.5A5.5 5.5 0 0 0 13.5 4V3h-3v1A5.5 5.5 0 0 0 6.5 9.5v4.8L5 16v2h14v-2Z',
    chat: 'M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8l-4 4V5a2 2 0 0 1 2-2Zm3 5v2h10V8H7Zm0 4v2h7v-2H7Z',
    search: 'M10 4a6 6 0 1 0 3.7 10.7l4.3 4.3 1.4-1.4-4.3-4.3A6 6 0 0 0 10 4Zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z',
    plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6V5Z',
    send: 'm2 21 20-9L2 3v7l14 2-14 2v7Z',
    location: 'M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z',
    map: 'M20.5 3 15 5 9 3 3.3 5.2A1 1 0 0 0 3 6.1V20a1 1 0 0 0 1.4.9L9 19l6 2 5.7-2.2a1 1 0 0 0 .3-.9V4a1 1 0 0 0-1.5-.9ZM15 17l-6-2V7l6 2v8Z',
    store: 'M4 4h16l2 6a4 4 0 0 1-4 4 4 4 0 0 1-3.5-2A4 4 0 0 1 12 14a4 4 0 0 1-2.5-2A4 4 0 0 1 6 14a4 4 0 0 1-4-4l2-6Zm1 11.5V22h14v-6.5a5.9 5.9 0 0 1-3 .8 6 6 0 0 1-4-1.6A6 6 0 0 1 8 16.3c-1.1 0-2.1-.3-3-.8Z',
    edit: 'M3 17.2V21h3.8L18 9.8 14.2 6 3 17.2ZM20.7 7.1a1 1 0 0 0 0-1.4l-2.4-2.4a1 1 0 0 0-1.4 0l-1.9 1.9L18.8 9l1.9-1.9Z',
    trash: 'M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12Zm3.5-8h1.5v7H9.5v-7Zm4.5 0h1.5v7H14v-7ZM15.5 2h-7L7 4H3v2h18V4h-4l-1.5-2Z',
    camera: 'M20 5h-3.2L15 3H9L7.2 5H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Zm-8 13a5 5 0 1 1 0-10 5 5 0 0 1 0 10Zm0-2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
    refresh: 'M17.6 6.4A8 8 0 1 0 20 12h-2a6 6 0 1 1-1.8-4.2L13 11h8V3l-3.4 3.4Z',
    check: 'm9 16.2-3.5-3.5L4 14.2 9 19 20 8l-1.5-1.5L9 16.2Z',
    checkCircle: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-2 15-5-5 1.4-1.4L10 14.2l7.6-7.6L19 8l-9 9Z',
    x: 'M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7l1.4-1.4L10.6 10.6 16.9 4.3l1.4 1.4Z',
    alert: 'M12 2 1 21h22L12 2Zm1 15h-2v2h2v-2Zm0-7h-2v5h2V10Z',
    info: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-6h2v6Zm0-8h-2V7h2v2Z',
    lock: 'M17 9V7a5 5 0 0 0-10 0v2H5v12h14V9h-2Zm-8-2a3 3 0 0 1 6 0v2H9V7Z',
    eye: 'M12 5c-5 0-9 4.5-9 7s4 7 9 7 9-4.5 9-7-4-7-9-7Zm0 11.5A4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 0 1 0 9Zm0-7.3a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z',
    calendar: 'M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 16H5V10h14v10ZM7 12h5v5H7v-5Z',
    clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 10.6 4 2.4-1 1.6-5-3V6h2v6.6Z',
    wallet: 'M21 7H5a1 1 0 0 1 0-2h15V3H5a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h16V7Zm-3 7a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z',
    box: 'M12 2 3 7v10l9 5 9-5V7l-9-5Zm0 2.3L18.5 8 12 11.7 5.5 8 12 4.3ZM5 9.7l6 3.3v6.7l-6-3.3V9.7Zm8 10v-6.7l6-3.3v6.7l-6 3.3Z',
    truck: 'M20 8h-3V4H1v13h2a3 3 0 0 0 6 0h6a3 3 0 0 0 6 0h2v-6l-3-3ZM6 19a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm12 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm-1-7V9.5h2.6l1.4 1.5v1H17Z',
    star: 'm12 17.3 6.2 3.7-1.7-7L22 9.2l-7.2-.6L12 2 9.2 8.6 2 9.2l5.5 4.8-1.7 7L12 17.3Z',
    trophy: 'M18 3h3v4a5 5 0 0 1-4 4.9V13h3v3H9v-3h3v-1.1A5 5 0 0 1 8 7V3h10ZM6 3H2v4a5 5 0 0 0 4 4.9V7H6V3Zm12 0h-2v4h2v3.9A3 3 0 0 0 19 7V3Z',
    target: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12Zm0 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
    bolt: 'M13 2 4 14h6l-1 8 9-12h-6l1-8Z',
    filter: 'M3 5h18v2l-7 7v6l-4-2v-4L3 7V5Z',
    share: 'M18 16a3 3 0 0 0-2.4 1.2L8.9 13a3 3 0 0 0 0-2l6.7-4.2A3 3 0 1 0 15 5a3 3 0 0 0 .1.7L8.4 9.9a3 3 0 1 0 0 4.2l6.7 4.2a3 3 0 1 0 2.9-2.3Z',
    whatsapp: 'M19.05 4.95A9.9 9.9 0 0 0 12.02 2C6.5 2 2 6.5 2 12.05c0 1.77.46 3.5 1.35 5.03L2 22l5.05-1.32A10 10 0 0 0 12.02 22C17.5 22 22 17.5 22 11.95c0-2.67-1.04-5.17-2.95-7ZM12 20.2a8.2 8.2 0 0 1-4.2-1.15l-.3-.18-3 .78.8-2.93-.2-.3a8.2 8.2 0 1 1 6.9 3.78Zm4.5-6.15c-.25-.13-1.47-.72-1.7-.8-.23-.09-.4-.13-.57.13-.17.25-.65.8-.8.97-.15.17-.3.19-.55.06-.25-.12-1.05-.39-2-1.23a7.5 7.5 0 0 1-1.38-1.72c-.15-.25-.02-.39.1-.52.12-.11.25-.29.38-.43.12-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.12-.57-1.37-.78-1.87-.2-.5-.41-.42-.57-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1s.9 2.43 1.03 2.6c.13.17 1.77 2.7 4.28 3.78.6.26 1.06.4 1.42.52.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.2-.58.2-1.07.14-1.18-.06-.1-.23-.16-.48-.29Z',
    phone: 'M6.6 10.8a15.5 15.5 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.6a1 1 0 0 1-.25 1l-2.22 2.2Z',
    history: 'M13 3a9 9 0 0 0-9 9H1l4 4 4-4H6a7 7 0 1 1 2.05 4.95l-1.42 1.42A9 9 0 1 0 13 3Zm-1 5v5l4.25 2.5.75-1.23-3.5-2.07V8H12Z',
    doc: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm-1 7V3.5L18.5 9H13ZM8 13h8v2H8v-2Zm0 4h8v2H8v-2Z',
    analytics: 'M3 3h18v18H3V3Zm4 12h2V9H7v6Zm4 0h2V6h-2v9Zm4 0h2v-4h-2v4Z',
    calc: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 3v3h10V6H7Zm0 6v2h2v-2H7Zm4 0v2h2v-2h-2Zm4 0v2h2v-2h-2Zm-8 4v2h2v-2H7Zm4 0v2h2v-2h-2Zm4 0v2h2v-2h-2Z',
    addHome: 'M12 3 3 9.5V21h7v-5h4v5h7V9.5L12 3Zm6 9h-3v3h-2v-3H9v-2h4V7h2v3h3v2Z',
    personOff: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm-2.8 2C5.6 14 2 16.4 2 19.3V22h10.3l2.2-2.2-1.4-1.4-1.3 1.3-1.4-1.4 1.3-1.3L12.5 14h-.3ZM21 17.6 19.4 16 17 18.4 14.6 16 13 17.6 15.4 20 13 22.6 14.6 24 17 21.6 19.4 24 21 22.6 18.6 20 21 17.6Z',
    eventBusy: 'M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 16H5V10h14v10Zm-2.6-7.6L15 11l-2 2-2-2-1.4 1.4 2 2-2 2L11 17.8l2-2 2 2 1.4-1.4-2-2 2-2Z',
    postAdd: 'M3 5h18v4H3V5Zm0 6h10v2H3v-2Zm0 4h10v2H3v-2Zm0 4h10v2H3v-2Zm14-8h2v3h3v2h-3v3h-2v-3h-3v-2h3v-3Z',
    place: 'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z',
    barChart: 'M3 21h18v-2H3v2ZM5 17h3V9H5v8Zm5.5 0h3V5h-3v12Zm5.5 0h3v-6h-3v6Z',
    cloudOff: 'M3.3 2 2 3.3 5 6.3A6 6 0 0 0 6 18h11.7l2 2 1.3-1.3L3.3 2ZM19 15.8A4.5 4.5 0 0 0 17.5 7h-1.1A6.5 6.5 0 0 0 8.4 4L19 14.6v1.2Z',
    invite: 'M15 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8-2V7H5v3H2v2h3v3h2v-3h3v-2H7Zm8 4c-3.3 0-6 1.8-6 4v2h12v-2c0-2.2-2.7-4-6-4Z',
    award: 'm12 2 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 16.8 6.2 19.9l1.1-6.5L2.6 8.8l6.5-.9L12 2Z',
    gift: 'M20 7h-1.2A3 3 0 0 0 13 4.2 3 3 0 0 0 5.2 7H4v4h1v11h14V11h1V7ZM8 7a1 1 0 1 1 2 0c0 .3-.1.7-.3 1H8V7Zm6 0v1h-1.7A2 2 0 0 1 14 6a1 1 0 1 1 0 1Zm-4 13H7v-9h3v9Zm6 0h-3v-9h3v9Z',
    upload: 'M12 3 6 9h4v8h4V9h4l-6-6ZM4 19v2h16v-2H4Z',
    download: 'M12 16 6 10h4V3h4v7h4l-6 6ZM4 19v2h16v-2H4Z',
    more: 'M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
    logout: 'M10 3H4v18h6v-2H6V5h4V3Zm9.6 7.6L22 12l-2.4 1.4L16 16V13H10v-2h6V8l3.6 2.6Z',
    guide: 'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm1 4v2h10V6H7Zm0 4v2h10v-2H7Zm0 4v2h6v-2H7Z',
    shield: 'M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3Zm-2 13-3-3 1.4-1.4L10 12.2l4.6-4.6L16 9l-6 6Z',
    target2: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16Zm0 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z',
    download2: 'M12 2v12.2l-3.6-3.6L7 12l5 5 5-5-1.4-1.4L12 14.2V2h0ZM4 20h16v2H4v-2Z',
    copy: 'M8 2h10a2 2 0 0 1 2 2v12h-2V4H8V2ZM6 6h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm0 2v12h10V8H6Z',
    navigation: 'm2 21 19-9L2 3l4 9-4 9Z',
    route: 'M19 15a3 3 0 0 0-2.8 2H10a2 2 0 0 1 0-4h4a4 4 0 0 0 0-8H7.8A3 3 0 1 0 7 7h7a2 2 0 0 1 0 4h-4a4 4 0 0 0 0 8h6.2a3 3 0 1 0 2.8-4Z',
    wifiOff: 'M3.3 2 2 3.3 5.3 6.6A16 16 0 0 0 1 9l2 2a12 12 0 0 1 4.3-2.3l2.6 2.6A8 8 0 0 0 5 14l2 2a6 6 0 0 1 3.6-1.7l7.1 7.1 1.3-1.3L3.3 2ZM12 4c4.1 0 7.9 1.5 11 4l-2 2a14 14 0 0 0-6-2.7L12 4Zm4.7 7.4A14 14 0 0 1 21 13l-2 2a12 12 0 0 0-3.5-1.6l1.2-2ZM12 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
    sparkle: 'm12 2 2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2L12 2Zm7 12 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z',
    inbox: 'M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Zm0 12h-4a3 3 0 0 1-6 0H5V5h14v10Z',
    key: 'M12.6 10a6 6 0 1 0-1.2 3.8L13 15.6V19h3v-3h2v-3h-3.2l-1-1A6 6 0 0 0 12.6 10ZM6 9a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z'
  };
  R.icon = function (name, cls) {
    const d = P[name] || P.info;
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
  };
  R.iconSvg = (name, cls) =>
    '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="' + (P[name] || P.info) + '" fill="none"/></svg>';
  R.PATHS = P;

  /* ---------------- toast ---------------- */
  R.toast = function (msg, type) {
    const root = R.$('#toastRoot');
    if (!root) return;
    const t = document.createElement('div');
    t.className = 'toast ' + (type || '');
    t.innerHTML = '<span class="t-ic">' + R.icon(type === 'error' ? 'alert' : type === 'gold' ? 'star' : 'checkCircle') + '</span><span class="t-msg">' + R.esc(msg) + '</span><button class="t-x" aria-label="Tutup">×</button>';
    root.appendChild(t);
    const kill = () => { t.classList.add('is-out'); setTimeout(() => t.remove(), 320); };
    t.querySelector('.t-x').onclick = kill;
    setTimeout(kill, type === 'error' ? 5200 : 3400);
  };

  /* ---------------- modal / sheet ---------------- */
  R.sheet = function (html, opts) {
    const o = opts || {};
    const back = document.createElement('div');
    back.className = 'modal-back' + (o.center ? ' center' : '');
    back.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' +
      (o.center ? '' : '<div class="sheet-handle"></div>') + html + '</div>';
    const root = R.$('#modalRoot');
    root.innerHTML = '';
    root.appendChild(back);
    const close = () => { back.style.animation = 'fadeIn .2s reverse both'; setTimeout(() => { if (back.parentNode) back.remove(); }, 200); if (o.onClose) o.onClose(); };
    back.addEventListener('click', (e) => { if (e.target === back) close(); });
    R.$$('[data-close]', back).forEach((b) => (b.onclick = close));
    document.body.style.overflow = 'hidden';
    const mo = new MutationObserver(() => {
      if (!document.body.contains(back)) { document.body.style.overflow = ''; mo.disconnect(); }
    });
    mo.observe(root, { childList: true });
    return { el: back, close, body: back.querySelector('.modal') };
  };

  R.confirm = function (opts) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (val) => { if (settled) return; settled = true; resolve(val); };
      const m = R.sheet(
        '<div class="modal-head"><div><h3>' + R.esc(opts.title || 'Konfirmasi') + '</h3><p>' + R.esc(opts.message || '') + '</p></div>' +
        '<button class="modal-x" data-close aria-label="Tutup">' + R.iconSvg('x') + '</button></div>' +
        '<div class="modal-actions"><button class="btn btn-ghost" data-no>Tidak</button>' +
        '<button class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-yes>' + R.esc(opts.yes || 'Ya') + '</button></div>',
        { center: true, onClose: () => finish(false) }
      );
      m.body.querySelector('[data-yes]').onclick = () => { finish(true); m.close(); };
      m.body.querySelector('[data-no]').onclick = () => { finish(false); m.close(); };
    });
  };

  R.detailSheet = function (title, subtitle, rows, footerHtml) {
    const body = rows.map((r) =>
      '<div class="detail-row"><span class="dk">' + R.esc(r[0]) + '</span><span class="dv">' + (r[2] ? r[1] : R.esc(r[1])) + '</span></div>'
    ).join('');
    return R.sheet(
      '<div class="modal-head"><div><h3>' + R.esc(title) + '</h3>' + (subtitle ? '<p>' + R.esc(subtitle) + '</p>' : '') + '</div>' +
      '<button class="modal-x" data-close aria-label="Tutup">' + R.iconSvg('x') + '</button></div>' +
      '<div class="detail-rows">' + body + '</div>' + (footerHtml || ''),
      {}
    );
  };

  /* ---------------- maps ---------------- */
  R.mapUrl = function (lat, lon, w, h) {
    const c = lon + ',' + lat;
    return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/export?bbox=' +
      (lon - 0.006) + ',' + (lat - 0.004) + ',' + (lon + 0.006) + ',' + (lat + 0.004) +
      '&bboxSR=4326&imageSR=4326&size=' + (w || 300) + ',' + (h || 220) + '&format=png&f=image';
  };
  R.mapFallback = function (lat, lon, w, h) {
    return 'https://a.tile.opentopomap.org/15/' + Math.floor((lon + 180) / 360 * 32768) + '/' + Math.floor((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * 32768) + '.png';
  };
  R.gpsOf = function (s) {
    if (!s) return null;
    const m = String(s).match(/(-?\d+(?:[.,]\d+)?)\s*[,;]\s*(-?\d+(?:[.,]\d+)?)/);
    if (!m) return null;
    const lat = parseFloat(m[1].replace(',', '.'));
    const lon = parseFloat(m[2].replace(',', '.'));
    if (!isFinite(lat) || !isFinite(lon)) return null;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    return { lat, lon };
  };
  R.mapsLink = function (lat, lon, label) {
    return 'https://www.google.com/maps/search/?api=1&query=' + lat + ',' + lon + (label ? '&query_place_id=' : '');
  };
  R.waLink = function (phone, text) {
    let p = String(phone || '').replace(/[^\d]/g, '');
    if (!p) return '';
    if (p.startsWith('0')) p = '62' + p.slice(1);
    if (!p.startsWith('62')) p = '62' + p;
    return 'https://wa.me/' + p + '?text=' + encodeURIComponent(text || '');
  };

  R.skeletonCard = (h) =>
    '<div class="skeleton sk-card" style="height:' + (h || 96) + 'px"></div>';

  /* ---------------- photo picker / compressor ---------------- */
  R.pickPhoto = function (opts) {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      if (opts && opts.camera) input.setAttribute('capture', 'environment');
      input.style.display = 'none';
      document.body.appendChild(input);
      input.onchange = async () => {
        const file = input.files && input.files[0];
        input.remove();
        if (!file) return resolve(null);
        try {
          const data = await R.compressImage(file, (opts && opts.max) || 1280, (opts && opts.quality) || 0.66);
          resolve(data);
        } catch (e) { resolve(null); }
      };
      input.click();
    });
  };
  R.compressImage = function (file, maxDim, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          let { width, height } = img;
          const scale = Math.min(1, maxDim / Math.max(width, height));
          width = Math.round(width * scale); height = Math.round(height * scale);
          const canvas = document.createElement('canvas');
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  };

  /* ---------------- autocomplete ---------------- */
  R.attachAutocomplete = function (wrap, input, loader, opts) {
    const o = opts || {};
    let listEl = null;
    let items = [];
    let activeIdx = -1;
    const renderList = () => {
      close();
      if (!items.length) {
        if (o.emptyText && input.value.trim()) {
          listEl = document.createElement('div');
          listEl.className = 'ac-list';
          listEl.innerHTML = '<div class="ac-empty">' + R.esc(o.emptyText) + '</div>';
          wrap.appendChild(listEl);
        }
        return;
      }
      listEl = document.createElement('div');
      listEl.className = 'ac-list';
      listEl.innerHTML = items.map((it, i) =>
        '<div class="ac-item" data-i="' + i + '"><div><div class="ac-t">' + R.esc(it.title) +
        '</div><div class="ac-s">' + R.esc(it.sub || '') + '</div></div>' +
        (it.code ? '<span class="ac-c">' + R.esc(it.code) + '</span>' : '') + '</div>'
      ).join('');
      wrap.appendChild(listEl);
      R.$$('.ac-item', listEl).forEach((el) => {
        el.addEventListener('mousedown', (e) => e.preventDefault());
        el.addEventListener('click', () => {
          const it = items[+el.dataset.i];
          input.value = o.inputValue ? o.inputValue(it) : (it.title || '');
          close();
          if (o.onPick) o.onPick(it);
        });
      });
    };
    function close() {
      if (listEl && listEl.parentNode) listEl.remove();
      listEl = null;
      activeIdx = -1;
    }
    const search = R.debounce(async () => {
      const q = input.value.trim();
      if (!q) { items = []; close(); return; }
      try {
        items = (await loader(q)) || [];
      } catch (e) { items = []; }
      renderList();
    }, 160);
    input.addEventListener('input', search);
    input.addEventListener('focus', () => { if (input.value.trim()) search(); });
    input.addEventListener('keydown', (e) => {
      if (!listEl) return;
      const nodes = R.$$('.ac-item', listEl);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        activeIdx += e.key === 'ArrowDown' ? 1 : -1;
        if (activeIdx < 0) activeIdx = nodes.length - 1;
        if (activeIdx >= nodes.length) activeIdx = 0;
        nodes.forEach((n, i) => n.classList.toggle('is-active', i === activeIdx));
      } else if (e.key === 'Enter' && activeIdx >= 0) {
        e.preventDefault();
        nodes[activeIdx].click();
      } else if (e.key === 'Escape') close();
    });
    document.addEventListener('click', (e) => {
      if (!wrap.contains(e.target)) close();
    });
    return { close };
  };

  /* ---------------- misc UI ---------------- */
  R.statusChip = function (status) {
    const s = String(status || 'PENDING').toUpperCase();
    if (s.includes('VALID') && !s.includes('TIDAK') && !s.includes('BELUM')) return '<span class="badge-status st-valid">TERVALIDASI</span>';
    if (s.includes('TOLAK') || s.includes('REJECT')) return '<span class="badge-status st-reject">DITOLAK</span>';
    return '<span class="badge-status st-pending">' + R.esc(s || 'PENDING') + '</span>';
  };
  R.waText = function (title, lines) {
    return '*' + title + '*\n' + lines.join('\n');
  };

  R.photoUrl = function (v) {
    const s = String(v || '').trim();
    if (!s) return '';
    if (s.startsWith('http')) return s;
    return '';
  };
  /* Foto profil: foto lokal (dipilih pengguna) diutamakan, lalu foto server. */
  R.photoFor = function (user) {
    if (!user) return '';
    const local = R.store.get('foto.' + user.kode, '');
    if (local) return local;
    return R.photoUrl(user.foto || '');
  };
})();
