/* ==========================================================================
   RAYA Web — data layer (Google Sheets CSV + Apps Script)
   ========================================================================== */
(function () {
  'use strict';
  const R = (window.RAYA = window.RAYA || {});
  const D = (R.data = {});
  const API = (R.API = {
    USERS: '1-wUSyltN8btGHxBM8ANncGWr_xgPoNAtyhJlRBRSVwo',
    USERS_GID: '0',
    REALTIME: '1ssi1n1H2UhSGsQsBG-dV1lcaWchBSKL9FLNrkpluDOM',
    REALTIME_GID: '1648257239',
    MISI_GID: '1879198446',
    SCORECARD: '1N0AB8WHFEOSVlwlaRpwljucGOrBXDGSxnjLjS1s6xgI',
    SCORECARD_GID: '1339176422',
    TREND: '1ScmXq4WYJU0umExeF82AncFomajXz_is0rmHk2wyBvI',
    TREND_GID: '2080043440',
    RANKING_GID: '1391726201',
    ROA: '1gC5XIbtA5SCrxKTYoEPuYL0Y-RzY5GYjqoyNxJjg64Q',
    ROA_GID: '0',
    PROMO: '10DeXHLzJWrchCxwe-5T9QFtR1bki2Hc0jAVHbkStrAg',
    PROMO_GID: '0',
    PENGAJUAN: '19ubFPaIp1ZPeUukWUkarl0lwHfabsQnoNQnqOr9nyL0',
    NOO_GID: '1906718403',
    BS_GID: '932209069',
    INACTIVE_GID: '0',
    ABSENSI_GID: '568054987',
    LAPORAN_GID: '1343605242',
    PENGAJUAN_ENDPOINT: 'https://script.google.com/macros/s/AKfycbwwUq9zfOa-7BjOz0xNhhVd1iIbgisUUdVMcHvs69NcEVrg87sFcQorVFbn24NOQ-B3qw/exec',
    LEGACY: 'https://script.google.com/macros/s/AKfycbyToqjIvWhtP135-MCC1EzT75euJaoqY1BMeMOs7NSpb2D5q0CunX8ZPkuLjDavNtVybg/exec',
    LOYALTY: '1-wUSyltN8btGHxBM8ANncGWr_xgPoNAtyhJlRBRSVwo',
    LOYALTY_PENCAPAIAN_GID: '875842074',
    LOYALTY_PLAN_GID: '1802038375',
    LOYALTY_NON_GID: '2024625768',
    NABATI: '1aW0Ccr9jujcDtRqgldRrqdtmeN4gw1bM6VVUubyOzsM',
    NABATI_GID: '248207488',
    INSENTIF: '1O4gIP5d78NmVDWzQ_aGOCoadBx79vgPjsX1uZUR4Tp8',
    INSENTIF_HELLO_GID: '2127133764',
    INSENTIF_SIMBA_GID: '271515604'
  });
  R.csvUrl = (id, gid) => 'https://docs.google.com/spreadsheets/d/' + id + '/export?format=csv&gid=' + gid;

  /* ---------------- network ---------------- */
  const cache = new Map();
  const pending = new Map();

  async function fetchText(url, ttl) {
    const now = Date.now();
    const hit = cache.get(url);
    if (hit && now - hit.at < (ttl == null ? 45000 : ttl)) return hit.text;
    if (pending.has(url)) return pending.get(url);
    const job = (async () => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 25000);
      try {
        const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const text = await res.text();
        cache.set(url, { at: Date.now(), text });
        return text;
      } finally {
        clearTimeout(timer);
        pending.delete(url);
      }
    })();
    pending.set(url, job);
    return job;
  }
  D.fetchCsv = async function (id, gid, ttl) {
    const text = await fetchText(R.csvUrl(id, gid), ttl);
    return R.parseCsv(text);
  };
  D.clearCache = () => { cache.clear(); };

  async function postForm(url, params) {
    const body = new URLSearchParams();
    Object.keys(params).forEach((k) => {
      if (params[k] != null) body.append(k, String(params[k]));
    });
    const res = await fetch(url, {
      method: 'POST',
      body,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      redirect: 'follow'
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch (e) {}
    return { ok: res.ok, status: res.status, text, json };
  }

  R.api = {
    post: async function (action, params) {
      try {
        const r = await postForm(API.PENGAJUAN_ENDPOINT, Object.assign({ action }, params));
        if (r.json) return Object.assign({ success: !!r.json.success, message: r.json.message || '' }, r.json);
        if (r.ok) return { success: true, message: 'Permintaan terkirim.', raw: r.text };
        return { success: false, message: 'Server mengembalikan HTTP ' + r.status };
      } catch (e) {
        return { success: false, message: 'Gagal menghubungi server: ' + (e.message || e) };
      }
    },
    legacy: async function (params) {
      try {
        const r = await postForm(API.LEGACY, params);
        return { ok: r.ok, status: r.status, text: r.text, json: r.json };
      } catch (e) {
        return { ok: false, status: 0, text: '', error: e.message || String(e) };
      }
    },
    chatFetch: async function (kode) {
      try {
        const r = await postForm(API.PENGAJUAN_ENDPOINT, { action: 'chat_fetch', userKode: kode });
        if (r.json) return Array.isArray(r.json) ? r.json : (r.json.data || []);
        return [];
      } catch (e) { return []; }
    },
    chatSend: async function (from, to, message, name) {
      return R.api.post('chat_send', { from, to, message, name });
    },
    uploadPhoto: async function (base64, prefix) {
      const r = await R.api.post('photo_upload', { foto: base64, prefix: prefix || 'RAYA' });
      return r && r.success ? (r.url || r.fileUrl || '') : '';
    }
  };

  /* ---------------- users ---------------- */
  function normWa(raw) {
    let d = String(raw || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.startsWith('0')) d = '62' + d.slice(1);
    else if (d.startsWith('8')) d = '62' + d;
    else if (!d.startsWith('62')) d = '62' + d;
    return d;
  }
  function driveImage(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    if (!s.includes('drive.google.com')) return s;
    const m = s.match(/\/d\/([^/]+)/);
    return m ? 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w400' : s;
  }
  D.parseUsers = function (rows) {
    let h = rows.findIndex((r) => r.some((c) => String(c).trim().toUpperCase() === 'KODE SALES'));
    if (h < 0) h = 0;
    const header = rows[h].map((c) => String(c).trim().toUpperCase());
    const idx = (name) => header.findIndex((c) => c === name);
    const iDepo = idx('DEPO'), iKode = idx('KODE SALES'), iNama = idx('NAMA SALES'),
      iPass = idx('PASSWORD'), iLevel = idx('LEVEL'), iFoto = idx('FOTO PROFIL'),
      iWa = header.findIndex((c) => c.includes('WHATSAPP') || c === 'WA' || c.includes('NO WA'));
    return rows.slice(h + 1).map((c) => {
      const kode = String(c[iKode] || '').trim();
      if (!kode) return null;
      const level = String(c[iLevel] || '').trim();
      const levelU = level.toUpperCase();
      const special = kode === 'BM0001' || kode === 'BM001';
      const isAss = levelU.includes('ASS') || special;
      const isManager = levelU.includes('MANAGER') || special;
      const isSpv = levelU.includes('SPV') || levelU.includes('SUPERVISOR') || special;
      return {
        kode, nama: String(c[iNama] || '').trim(), pass: String(c[iPass] || '').trim(),
        level, depo: String(c[iDepo] || '').trim(), foto: driveImage(c[iFoto]),
        wa: iWa >= 0 ? normWa(c[iWa]) : '',
        isAss, isManager, isSpv, canValidate: isAss || isManager || isSpv
      };
    }).filter(Boolean);
  };
  D.users = async function (force) {
    if (!force && D._users) return D._users;
    const rows = await D.fetchCsv(API.USERS, API.USERS_GID, 120000);
    D._users = D.parseUsers(rows);
    return D._users;
  };
  D.waForDepo = function (users, user) {
    const depo = R.normDepo(user.depo).toUpperCase();
    const own = users.find((u) => u.kode === user.kode && u.wa);
    if (own) return own.wa;
    const isSup = (u) => u.isAss || u.isSpv || u.isManager;
    const sup = users.find((u) => R.normDepo(u.depo).toUpperCase() === depo && isSup(u) && u.wa);
    if (sup) return sup.wa;
    const any = users.find((u) => R.normDepo(u.depo).toUpperCase() === depo && u.wa);
    return any ? any.wa : '';
  };

  /* ---------------- realtime ---------------- */
  D.parseRealtime = function (rows) {
    if (!rows || !rows.length) return [];
    let h = rows.findIndex((r) => r.some((c) => String(c).trim().toUpperCase().includes('KODE SALES')));
    if (h < 0) h = 0;
    const out = [];
    for (let i = h + 1; i < rows.length; i++) {
      const c = rows[i];
      if (!c || !c.length) continue;
      const kode = String(c[3] || '').trim();
      if (!kode || /kode sales/i.test(kode)) continue;
      const target = R.parseNum(c[5]), real = R.parseNum(c[6]);
      const tEc = Math.round(R.parseNum(c[8])), rEc = Math.round(R.parseNum(c[9]));
      out.push({
        waktu: String(c[0] || '').trim(),
        depo: String(c[1] || '').trim(),
        div: String(c[2] || '').trim(),
        kode, nama: String(c[4] || '').trim(),
        target, real,
        pct: target > 0 ? (real / target) * 100 : 0,
        targetEc: tEc, realEc: rEc,
        pctEc: tEc > 0 ? (rEc / tEc) * 100 : 0
      });
    }
    return out;
  };
  D.realtime = async function (force) {
    const rows = await D.fetchCsv(API.REALTIME, API.REALTIME_GID, force ? 0 : 60000);
    return D.parseRealtime(rows);
  };
  D.findRealtime = (rows, kode) =>
    rows.find((r) => String(r.kode).trim().replace(/\.0$/, '') === String(kode).trim()) || null;

  D.unitFor = (row) => {
    if (!row) return '';
    const m = String(row.nama || '').match(/^([A-Z]+)[-\s]/);
    return m ? m[1] : (row.div || '');
  };

  /* ---------------- trend ---------------- */
  D.parseTrend = function (rows, user, depoKodes) {
    const map = new Map();
    for (let i = 1; i < rows.length; i++) {
      const c = rows[i];
      if (!c || c.length < 5) continue;
      const kode = String(c[1] || '').trim().replace(/\.0$/, '');
      if (!kode) continue;
      let match;
      if (user.isManager) match = true;
      else if (user.isAss) match = !depoKodes || !depoKodes.size || depoKodes.has(kode);
      else match = kode === String(user.kode).trim();
      if (!match) continue;
      const label = String(c[0] || '').trim();
      const d = R.parseDateAny(label);
      if (!d) continue;
      const key = R.fmtDate(d, { iso: true });
      const val = R.parseNum(c[3]), ec = R.parseNum(c[4]);
      const cur = map.get(key) || { date: key, value: 0, ec: 0 };
      cur.value += val; cur.ec += ec;
      map.set(key, cur);
    }
    return Array.from(map.values())
      .filter((p) => p.value > 0 || p.ec > 0)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-30);
  };
  D.trend = async function (user, depoKodes) {
    const rows = await D.fetchCsv(API.TREND, API.TREND_GID, 90000);
    return D.parseTrend(rows, user, depoKodes);
  };

  /* ---------------- misi ---------------- */
  D.parseMisi = function (rows, kode) {
    for (let i = 2; i < rows.length; i++) {
      const c = rows[i];
      if (!c) continue;
      if (String(c[2] || '').trim() === String(kode).trim()) {
        const out = [];
        [['KSNI', 4], ['SIMBA', 5], ['MEIJI', 6]].forEach(([label, idx]) => {
          const v = String(c[idx] || '').trim();
          if (v && v !== '0' && v !== '-') out.push({ label, value: v });
        });
        return out;
      }
    }
    return [];
  };
  D.misi = async function (kode) {
    const rows = await D.fetchCsv(API.REALTIME, API.MISI_GID, 90000);
    return D.parseMisi(rows, kode);
  };

  /* ---------------- scorecard ---------------- */
  D.parseScorecards = function (rows) {
    if (!rows || rows.length < 5) return [];
    const rawCriteria = (rows[2] || []).map((c) => String(c).replace(/"/g, '').trim());
    const criteria = [];
    let last = '';
    rawCriteria.forEach((c) => { if (c) last = c; criteria.push(last); });
    const headers = (rows[3] || []).map((c) => String(c).replace(/"/g, '').trim());
    const iNama = headers.findIndex((h) => h.toUpperCase().includes('NAMA SALES'));
    const iDepo = headers.findIndex((h) => h.toUpperCase() === 'AREA' || h.toUpperCase().includes('DEPO'));
    const out = [];
    for (let r = 4; r < rows.length; r++) {
      const c = rows[r];
      if (!c || !c.length) continue;
      const kode = String(c[1] || '').trim();
      if (!kode) continue;
      const groups = new Map();
      const max = Math.min(c.length, 53);
      for (let i = 0; i < max; i++) {
        if (i === 1 || i === iNama || i === iDepo || i === 3 || i === 4) continue;
        const group = criteria[i] || 'DETAIL';
        const metric = headers[i] || 'Field ' + i;
        const value = String(c[i] || '').trim();
        if (value && value !== '-') {
          if (!groups.has(group)) groups.set(group, []);
          groups.get(group).push([metric, value]);
        }
      }
      out.push({
        depo: iDepo >= 0 ? String(c[iDepo] || '').trim() : '',
        kode, nama: iNama >= 0 ? String(c[iNama] || '').trim() : '',
        groups: Array.from(groups.entries()).map(([category, metrics]) => ({ category, metrics }))
      });
    }
    return out;
  };
  D.scorecards = async function () {
    const rows = await D.fetchCsv(API.SCORECARD, API.SCORECARD_GID, 90000);
    return D.parseScorecards(rows);
  };
  D.achievement = function (cards, kode) {
    const card = cards.find((s) => String(s.kode).replace(/\.0$/, '') === String(kode).trim());
    if (!card) return null;
    const g = card.groups.find((x) => /OMSET/i.test(x.category));
    if (!g) return null;
    const find = (re) => {
      const f = g.metrics.find((m) => re.test(String(m[0]).trim())) || g.metrics.find((m) => re.test(String(m[0])));
      return f ? f[1] : '';
    };
    const target = R.parseNum(find(/^TARGET$/i));
    const real = R.parseNum(find(/^REAL$/i));
    let pct = R.parseNum(String(find(/^%$/) || '').replace('%', ''));
    if (!pct && target > 0) pct = (real / target) * 100;
    return { target, real, pct };
  };

  /* ---------------- ranking (computed fallback) ---------------- */
  D.rankOf = function (rows, user) {
    let pool = rows.filter((r) => r.target > 0 || r.real > 0);
    if (user.isAss) pool = pool.filter((r) => R.normDepo(r.depo) === R.normDepo(user.depo));
    else if (!user.isManager) return null;
    pool = pool.sort((a, b) => b.pct - a.pct);
    const idx = pool.findIndex((r) => r.kode === user.kode);
    if (idx < 0) return null;
    return { rank: idx + 1, total: pool.length };
  };

  /* ---------------- ROA ---------------- */
  D.parseRoa = function (rows, user, cycle) {
    if (!rows || rows.length < 2) return { items: [], usedCycle: cycle, fallback: false };
    const headers = (rows[1] || []).map((c) => String(c).replace(/"/g, '').trim());
    const todayRayon = R.rayonToday();
    const candidates = [];
    for (let r = 2; r < rows.length; r++) {
      const c = rows[r];
      if (!c || !c.length) continue;
      const kodeS = String(c[3] || '').trim();
      if (!kodeS) continue;
      if (!user.isAss && !user.isManager && kodeS !== String(user.kode).trim()) continue;
      const rayon = String(c[5] || '').trim();
      if (todayRayon && rayon.toUpperCase() !== todayRayon) continue;
      const cCycle = String(c[6] || '').trim();
      const metrics = [];
      for (let i = 7; i < c.length; i++) {
        const h = headers[i] || 'Field ' + i;
        const v = String(c[i] || '').trim();
        if (v && v !== '-') metrics.push([h, v]);
      }
      candidates.push({
        cycle: cCycle,
        item: {
          kodeToko: String(c[1] || '').trim(),
          namaToko: String(c[2] || '').trim(),
          depo: String(c[0] || '').trim(),
          sales: String(c[4] || '').trim(),
          rayon, cycle: cCycle,
          metrics
        }
      });
    }
    const exact = candidates.filter((x) => x.cycle.toUpperCase() === String(cycle).toUpperCase());
    if (exact.length) return { items: exact.map((x) => x.item), usedCycle: cycle, fallback: false };
    if (candidates.length) {
      const counts = {};
      candidates.forEach((x) => { const k = x.cycle.toUpperCase(); counts[k] = (counts[k] || 0) + 1; });
      const best = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
      return { items: candidates.filter((x) => x.cycle.toUpperCase() === best).map((x) => x.item), usedCycle: best, fallback: true };
    }
    return { items: [], usedCycle: cycle, fallback: false };
  };
  D.roa = async function (user, cycle) {
    const rows = await D.fetchCsv(API.ROA, API.ROA_GID, 45000);
    return D.parseRoa(rows, user, cycle || R.cycleToday());
  };

  /* ---------------- laporan ---------------- */
  // Product names on the Laporan Sore sheet are shown as product codes in the app.
  function laporanLabel(label) {
    return String(label)
      .replace(/CHOCOPIE/gi, 'NXC-E02K')
      .replace(/BEVERAGE/gi, 'CSD-E02K')
      .replace(/NEXTAR\s*2K/gi, 'NXT-E02K')
      .replace(/WAFER\s*2K/gi, 'WFR-E02K')
      .replace(/WFR\s*2K/gi, 'WFR-E02K');
  }

  D.parseLaporan = function (rows) {
    if (!rows || rows.length < 5) return [];
    const rawCats = (rows[3] || []).map((c) => String(c).replace(/"/g, '').trim());
    const cats = [];
    let last = '';
    rawCats.forEach((c) => { if (c) last = c; cats.push(last); });
    const headers = (rows[4] || []).map((c) => String(c).replace(/"/g, '').trim());
    const hasWafer5Omset = headers.some((h) => /^WFR[\s-]*E05K$/i.test(h));
    const hasWafer5Ec = headers.some((h) => /^EC\s+WFR[\s-]*E05K$/i.test(h));
    const extraBase = headers.length;
    const out = [];
    for (let r = 5; r < rows.length; r++) {
      const c = rows[r];
      if (!c || c.length < 3) continue;
      const kode = String(c[1] || '').trim();
      if (!kode) continue;
      const groups = new Map();
      for (let i = 3; i < headers.length; i++) {
        const h = headers[i];
        if (!h) continue;
        const cat = cats[i] || 'LAINNYA';
        if (!groups.has(cat)) groups.set(cat, []);
        groups.get(cat).push({ label: laporanLabel(h), value: String(c[i] || '').trim(), offset: i });
      }
      const groupList = Array.from(groups.entries()).map(([category, fields]) => ({ category, fields }));
      // WFR-E05K has no dedicated columns on the sheet yet: use the next two
      // free columns (OMSET + EC) so the form can still be filled and read back.
      if (!hasWafer5Omset || !hasWafer5Ec) {
        const omset = groupList.find((g) => /OMSET/i.test(g.category) && !/PRODUKTIVITAS/i.test(g.category));
        const prod = groupList.find((g) => /PRODUKTIVITAS/i.test(g.category));
        if (!hasWafer5Omset && omset) {
          omset.fields.push({
            label: 'WFR-E05K', value: String(c[extraBase] || '').trim(),
            offset: extraBase, extra: true
          });
        }
        if (!hasWafer5Ec && prod) {
          const f = {
            label: 'EC WFR-E05K', value: String(c[extraBase + 1] || '').trim(),
            offset: extraBase + 1, extra: true
          };
          const idx = prod.fields.findIndex((x) => /^EC\s+NXT[\s-]*E02K$/i.test(x.label));
          if (idx >= 0) prod.fields.splice(idx + 1, 0, f); else prod.fields.push(f);
        }
      }
      out.push({
        depo: String(c[0] || '').trim(), kode, nama: String(c[2] || '').trim(),
        groups: groupList
      });
    }
    return out;
  };
  D.laporan = async function (user) {
    const rows = await D.fetchCsv(API.USERS, API.LAPORAN_GID, 90000);
    const all = D.parseLaporan(rows);
    if (user.isManager) return all;
    if (user.isAss) return all.filter((l) => {
      const d = l.depo.trim().toUpperCase(), u = R.normDepo(user.depo).toUpperCase();
      return d && (u.includes(d) || d.includes(u));
    });
    return all.filter((l) => String(l.kode).replace(/\.0$/, '') === String(user.kode).trim());
  };

  /* ---------------- loyalty ---------------- */
  D.parseLoyaltyPencapaian = function (rows, user) {
    const h = rows.findIndex((r) => r.some((c) => String(c).trim().toUpperCase() === 'KODE SALES'));
    if (h < 0) return [];
    const out = [];
    for (let i = h + 1; i < rows.length; i++) {
      const c = rows[i];
      if (!c || !c.length) continue;
      const kode = String(c[1] || '').trim().replace(/\.0$/, '');
      if (!kode) continue;
      if (!user.isAss && !user.isManager && kode !== String(user.kode).trim()) continue;
      out.push({
        region: String(c[0] || '').trim(), kode, depo: String(c[2] || '').trim(),
        kodeOutlet: String(c[3] || '').trim(), namaOutlet: String(c[4] || '').trim(),
        target: R.parseNum(c[5]), real: R.parseNum(c[6]), pct: R.parseNum(String(c[7] || '').replace('%', '')),
        kekurangan: R.parseNum(c[8]),
        periods: [
          { label: 'P1', target: R.parseNum(c[9]), real: R.parseNum(c[10]), pct: R.parseNum(String(c[11] || '').replace('%', '')) },
          { label: 'P2', target: R.parseNum(c[12]), real: R.parseNum(c[13]), pct: R.parseNum(String(c[14] || '').replace('%', '')) },
          { label: 'P3', target: R.parseNum(c[15]), real: R.parseNum(c[16]), pct: R.parseNum(String(c[17] || '').replace('%', '')) }
        ]
      });
    }
    return out;
  };
  D.parseLoyaltyPlan = function (rows, user) {
    let h = rows.findIndex((r) => r.some((c) => String(c).trim().toUpperCase() === 'TOTAL PLAN'));
    if (h < 0) h = 4;
    const out = [];
    for (let i = h + 1; i < rows.length; i++) {
      const c = rows[i];
      if (!c || !c.length) continue;
      const kode = String(c[0] || '').trim().replace(/\.0$/, '');
      if (!kode) continue;
      if (!user.isAss && !user.isManager && kode !== String(user.kode).trim()) continue;
      out.push({
        kode, area: String(c[1] || '').trim(), kodeOutlet: String(c[2] || '').trim(),
        namaOutlet: String(c[3] || '').trim(), ass: String(c[4] || '').trim(),
        target: R.parseNum(c[5]), plan: R.parseNum(c[6]), totalPlan: R.parseNum(c[7]),
        real: R.parseNum(c[8]), voucher: R.parseNum(c[9]), total: R.parseNum(c[10])
      });
    }
    return out;
  };
  D.parseLoyaltyNon = function (rows, user) {
    let h = rows.findIndex((r) => r.some((c) => String(c).trim().toUpperCase() === 'KODE TOKO'));
    if (h < 0) h = 4;
    const out = [];
    for (let i = h + 1; i < rows.length; i++) {
      const c = rows[i];
      if (!c || !c.length) continue;
      const kode = String(c[3] || '').trim().replace(/\.0$/, '');
      if (!kode) continue;
      if (!user.isAss && !user.isManager && kode !== String(user.kode).trim()) continue;
      out.push({
        depo: String(c[0] || '').trim(), kodeToko: String(c[1] || '').trim(),
        namaToko: String(c[2] || '').trim(), kode, nama: String(c[4] || '').trim(),
        target: R.parseNum(c[5]), plan: R.parseNum(c[6]), real: R.parseNum(c[7]),
        pct: R.parseNum(String(c[8] || '').replace('%', ''))
      });
    }
    return out;
  };
  D.loyalty = async function (user) {
    const [a, b, c] = await Promise.allSettled([
      D.fetchCsv(API.LOYALTY, API.LOYALTY_PENCAPAIAN_GID, 90000),
      D.fetchCsv(API.LOYALTY, API.LOYALTY_PLAN_GID, 90000),
      D.fetchCsv(API.LOYALTY, API.LOYALTY_NON_GID, 90000)
    ]);
    return {
      pencapaian: a.status === 'fulfilled' ? D.parseLoyaltyPencapaian(a.value, user) : [],
      plan: b.status === 'fulfilled' ? D.parseLoyaltyPlan(b.value, user) : [],
      non: c.status === 'fulfilled' ? D.parseLoyaltyNon(c.value, user) : []
    };
  };

  /* ---------------- heroes / insentif ---------------- */
  D.parseHeroes = function (rows, user) {
    if (!rows || rows.length < 5) return [];
    let h = rows.findIndex((r) => r.some((c) => {
      const v = String(c).trim().toUpperCase();
      return v === 'KODE SLS' || v === 'KODE';
    }));
    if (h < 0) h = 3;
    const headers = (rows[h] || []).map((c) => String(c).trim());
    const iKode = headers.findIndex((x) => /^KODE/.test(x.toUpperCase()));
    const iNama = headers.findIndex((x) => x.toUpperCase().includes('NAMA'));
    const out = [];
    for (let i = h + 1; i < rows.length; i++) {
      const c = rows[i];
      if (!c || !c.length) continue;
      const kode = String(c[iKode >= 0 ? iKode : 1] || '').trim().replace(/\.0$/, '');
      if (!kode || /^(KODE|AREA)$/i.test(kode)) continue;
      if (!user.isManager && !user.isAss && kode !== String(user.kode).trim()) continue;
      const metrics = [];
      for (let j = 0; j < headers.length; j++) {
        const lab = headers[j];
        if (!lab) continue;
        if (j === iKode || j === iNama) continue;
        if (/^AREA$|^ASS$/.test(lab.toUpperCase())) continue;
        const v = String(c[j] || '').trim();
        if (v) metrics.push([lab, v]);
      }
      out.push({
        kode, nama: String(c[iNama >= 0 ? iNama : 2] || '').trim(),
        area: String(c[0] || '').trim(), metrics
      });
    }
    return out;
  };
  D.heroes = async function (user) {
    const [nab, hello, simba] = await Promise.allSettled([
      D.fetchCsv(API.NABATI, API.NABATI_GID, 90000),
      D.fetchCsv(API.INSENTIF, API.INSENTIF_HELLO_GID, 90000),
      D.fetchCsv(API.INSENTIF, API.INSENTIF_SIMBA_GID, 90000)
    ]);
    return {
      nabati: nab.status === 'fulfilled' ? D.parseHeroes(nab.value, user) : [],
      hello: hello.status === 'fulfilled' ? D.parseHeroes(hello.value, user) : [],
      simba: simba.status === 'fulfilled' ? D.parseHeroes(simba.value, user) : []
    };
  };

  /* ---------------- promo ---------------- */
  D.parsePromo = function (rows) {
    if (!rows || rows.length < 5) return { products: [], stores: [] };
    let h = rows.findIndex((r) => r.some((c) => String(c).trim().toUpperCase() === 'NAMA SKU'));
    if (h < 0) h = 3;
    const headers = (rows[h] || []).map((c) => String(c).trim().toUpperCase());
    const idx = (re) => headers.findIndex((x) => re.test(x));
    let iSku = idx(/NAMA SKU/);
    if (iSku < 0) iSku = 1;
    const iMin = iSku + 1, iMax = iSku + 3, iPot = iSku + 4, iList = iSku + 5;
    const iDepo = idx(/^DEPO$/), iKodeToko = idx(/KODE TOKO/), iNamaToko = idx(/NAMA TOKO/),
      iKelas = idx(/KELAS/), iReward = idx(/REWARD/);
    const products = [], stores = [];
    for (let i = h + 1; i < rows.length; i++) {
      const c = rows[i];
      if (!c || !c.length) continue;
      const sku = String(c[iSku] || '').trim();
      if (sku && !/^NAMA SKU$/i.test(sku)) {
        const maxRaw = String(c[iMax] || '').trim().toUpperCase();
        const potongan = R.parseNum(c[iPot]);
        const hargaList = R.parseNum(c[iList]);
        if (hargaList > 0) {
          products.push({
            nama: sku,
            minQty: Math.round(R.parseNum(c[iMin])),
            maxQty: maxRaw === 'UP' ? 9999 : Math.round(R.parseNum(c[iMax])) || 9999,
            potongan,
            hargaList
          });
        }
      }
      const kodeToko = iKodeToko >= 0 ? String(c[iKodeToko] || '').trim() : '';
      if (kodeToko && !/^KODE TOKO$/i.test(kodeToko)) {
        const rewardRaw = iReward >= 0 ? String(c[iReward] || '') : '';
        stores.push({
          depo: iDepo >= 0 ? String(c[iDepo] || '').trim() : '',
          kode: kodeToko,
          nama: iNamaToko >= 0 ? String(c[iNamaToko] || '').trim() : '',
          kelas: iKelas >= 0 ? String(c[iKelas] || '').trim() : '',
          rewardPct: R.parseNum(rewardRaw.replace('%', '')) / 100
        });
      }
    }
    return { products, stores };
  };
  D.promo = async function () {
    const rows = await D.fetchCsv(API.PROMO, API.PROMO_GID, 120000);
    return D.parsePromo(rows);
  };

  /* ---------------- pengajuan ---------------- */
  D.fetchPengajuanRows = (gid) => D.fetchCsv(API.PENGAJUAN, gid, 30000);

  function visibleByDepo(user, depo, nama) {
    if (user.isManager) return true;
    if (R.normDepo(depo).toUpperCase() === R.normDepo(user.depo).toUpperCase() && R.normDepo(user.depo)) return true;
    if (nama && nama.toLowerCase() === String(user.nama).toLowerCase()) return true;
    return false;
  }

  D.parseNoo = function (rows, user) {
    let h = rows.findIndex((r) => r.some((c) => String(c).trim().toUpperCase() === 'NAMA TOKO'));
    if (h < 0) h = 0;
    const out = [];
    for (let i = h + 1; i < rows.length; i++) {
      const c = rows[i];
      if (!c || c.length < 18) continue;
      const waktu = String(c[0] || '').trim();
      if (!waktu) continue;
      const depo = String(c[1] || '').trim();
      const namaSales = String(c[2] || '').trim();
      if (!visibleByDepo(user, depo, namaSales)) continue;
      out.push({
        rowNumber: i + 1, waktu, depo, namaSales,
        namaToko: String(c[3] || '').trim(), pemilik: String(c[4] || '').trim(),
        gps: String(c[5] || '').trim(), alamat: String(c[6] || '').trim(),
        kelurahan: String(c[7] || '').trim(), kecamatan: String(c[8] || '').trim(),
        kabupaten: String(c[9] || '').trim(), rayon: String(c[10] || '').trim(),
        cycle: String(c[11] || '').trim(), typeOutlet: String(c[12] || '').trim(),
        fotoDepan: String(c[13] || '').trim(), fotoDalam: String(c[14] || '').trim(),
        fotoKtp: String(c[15] || '').trim(), catatan: String(c[16] || '').trim(),
        status: String(c[17] || '').trim() || 'PENDING', kodeSales: String(c[18] || '').trim(),
        validator: String(c[19] || '').trim(), validatedAt: String(c[20] || '').trim()
      });
    }
    return out.sort((a, b) => b.rowNumber - a.rowNumber);
  };
  D.parseBs = function (rows, user) {
    let h = rows.findIndex((r) => r.some((c) => String(c).trim().toUpperCase() === 'NOMOR' || String(c).trim().toUpperCase() === 'NO'));
    const hasTanggal = rows.some((r) => r.some((c) => String(c).trim().toUpperCase() === 'TANGGAL'));
    if (hasTanggal) h = rows.findIndex((r) => r.some((c) => String(c).trim().toUpperCase() === 'TANGGAL'));
    if (h < 0) h = 0;
    const out = [];
    for (let i = h + 1; i < rows.length; i++) {
      const c = rows[i];
      if (!c || c.length < 19) continue;
      if (!String(c[0] || '').trim()) continue;
      const kodeSales = String(c[19] || '').trim();
      if (!visibleByDepo(user, String(c[2] || ''), String(c[20] || ''))) continue;
      out.push({
        rowNumber: i + 1, tanggal: String(c[0] || '').trim(), jenis: String(c[1] || '').trim(),
        pma: String(c[2] || '').trim(), kodeArea: String(c[3] || '').trim(),
        kodeToko: String(c[4] || '').trim(), namaToko: String(c[5] || '').trim(),
        kodeBarang: String(c[6] || '').trim(), namaBarang: String(c[7] || '').trim(),
        qty: R.parseNum(c[8]), valueRetur: R.parseNum(c[9]), omsetBln: R.parseNum(c[10]),
        pctRetur: String(c[11] || '').trim(), omsetYtd: R.parseNum(c[12]),
        valueBsYtd: R.parseNum(c[13]), pctBsYtd: String(c[14] || '').trim(),
        expDate: String(c[15] || '').trim(), issue: String(c[16] || '').trim(),
        reason: String(c[17] || '').trim(), status: String(c[18] || '').trim() || 'PENDING',
        kodeSales, namaSales: String(c[20] || '').trim(),
        validator: String(c[21] || '').trim(), validatedAt: String(c[22] || '').trim()
      });
    }
    return out.sort((a, b) => b.rowNumber - a.rowNumber);
  };
  D.parseInactive = function (rows, user) {
    let h = rows.findIndex((r) => r.some((c) => String(c).trim().toUpperCase() === 'KODE TOKO'));
    if (h < 0) h = 0;
    const out = [];
    for (let i = h + 1; i < rows.length; i++) {
      const c = rows[i];
      if (!c || c.length < 14) continue;
      const kodeToko = String(c[4] || '').trim();
      if (!kodeToko) continue;
      if (!visibleByDepo(user, String(c[1] || ''), String(c[3] || ''))) continue;
      out.push({
        rowNumber: i + 1, waktu: String(c[0] || '').trim(), depo: String(c[1] || '').trim(),
        kodeSales: String(c[2] || '').trim(), namaSales: String(c[3] || '').trim(),
        kodeToko, namaToko: String(c[5] || '').trim(), gps: String(c[6] || '').trim(),
        alamat: String(c[7] || '').trim(), kelurahan: String(c[8] || '').trim(),
        kecamatan: String(c[9] || '').trim(), kabupaten: String(c[10] || '').trim(),
        alasan: String(c[11] || '').trim(), foto: String(c[12] || '').trim(),
        status: String(c[13] || '').trim() || 'PENDING',
        validator: String(c[14] || '').trim(), validatedAt: String(c[15] || '').trim()
      });
    }
    return out.sort((a, b) => b.rowNumber - a.rowNumber);
  };
  D.parseAbsensi = function (rows, user) {
    let h = rows.findIndex((r) => r.some((c) => String(c).trim().toUpperCase() === 'TANGGAL'));
    if (h < 0) h = 4;
    const out = [];
    for (let i = h + 1; i < rows.length; i++) {
      const c = rows[i];
      if (!c || c.length < 9) continue;
      const kode = String(c[3] || '').trim();
      if (!kode) continue;
      if (!visibleByDepo(user, String(c[2] || ''), String(c[4] || ''))) continue;
      out.push({
        rowNumber: i + 1, no: String(c[0] || '').trim(), tanggal: String(c[1] || '').trim(),
        area: String(c[2] || '').trim(), kodeSales: kode, namaSales: String(c[4] || '').trim(),
        izin: String(c[5] || '').trim(), keterangan: String(c[6] || '').trim(),
        bukti: String(c[7] || '').trim(), status: String(c[8] || '').trim() || 'PENDING',
        validator: String(c[9] || '').trim(), validatedAt: String(c[10] || '').trim()
      });
    }
    return out.sort((a, b) => b.rowNumber - a.rowNumber);
  };

  /* ---------------- master ---------------- */
  D.masterOutlets = function (user) {
    const all = (window.RAYA_MASTER && window.RAYA_MASTER.outlets) || [];
    return all.map((o) => ({
      kode: o[0], nama: o[1], fc: o[2], rayon: o[3], type: o[4],
      kdSls: o[5], namaSls: o[6], lat: o[7], lon: o[8]
    })).filter((o) => {
      if (user.isManager || user.isAss) return true;
      return o.kdSls === user.kode || (o.namaSls && o.namaSls.toLowerCase() === String(user.nama).toLowerCase());
    }).sort((a, b) => a.nama.localeCompare(b.nama));
  };
  D.masterItems = function () {
    const all = (window.RAYA_MASTER && window.RAYA_MASTER.items) || [];
    return all.map((i) => ({ kode: i[0], nama: i[1], principal: i[2], fokus: i[3] }));
  };

  /* ---------------- home bundle ---------------- */
  D.home = async function (user, force) {
    if (force) D.clearCache();
    const results = await Promise.allSettled([
      D.realtime(force),
      D.scorecards(),
      D.trend(user, null),
      D.misi(user.kode),
      D.promo(),
      D.users()
    ]);
    const realtimeRows = results[0].status === 'fulfilled' ? results[0].value : [];
    const cards = results[1].status === 'fulfilled' ? results[1].value : [];
    const me = D.findRealtime(realtimeRows, user.kode);
    let trend = results[2].status === 'fulfilled' ? results[2].value : [];
    if (user.isAss && trend.length) {
      const depoKodes = new Set(realtimeRows.filter((r) => R.normDepo(r.depo) === R.normDepo(user.depo)).map((r) => r.kode));
      try {
        const rows = await D.fetchCsv(API.TREND, API.TREND_GID, 90000);
        trend = D.parseTrend(rows, user, depoKodes);
      } catch (e) {}
    }
    const misi = results[3].status === 'fulfilled' ? results[3].value : [];
    const promo = results[4].status === 'fulfilled' ? results[4].value : { products: [], stores: [] };
    const users = results[5].status === 'fulfilled' ? results[5].value : [];
    const achievement = D.achievement(cards, user.kode);
    const rank = D.rankOf(realtimeRows, user);
    const depoRows = realtimeRows.filter((r) => R.normDepo(r.depo) === R.normDepo(user.depo));
    const card = cards.find((s) => String(s.kode).replace(/\.0$/, '') === String(user.kode).trim()) || null;
    return {
      realtime: me, realtimeRows, depoRows, trend, misi, promo, users,
      achievement, rank, card,
      wa: D.waForDepo(users, user),
      updatedAt: new Date()
    };
  };
})();
