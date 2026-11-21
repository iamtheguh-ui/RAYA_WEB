/* ==========================================================================
   RAYA Web — Notifications
   · Polling validasi pengajuan (NOO, BS/CN, Inactive, Absensi)
   · Popup ala WhatsApp saat pengajuan menjadi TERVALIDASI
   · Pengingat omset siang 13.00 & 14.00 (Senin–Sabtu) + suara TTS
   ========================================================================== */
(function () {
  'use strict';
  const R = window.RAYA;
  const S = R.state;
  const D = R.data;
  const N = (R.notify = {});

  const POLL_MS = 10 * 60 * 1000;
  const TICK_MS = 30 * 1000;
  const MAX_ITEMS = 80;

  let pollTimer = null;
  let tickTimer = null;
  let fireTimer = null;
  let startedFor = '';
  let lastPollAt = 0;
  let polling = false;
  let popupTimer = null;

  /* ==========================================================================
     STORAGE
     ========================================================================== */
  function userKey() {
    return S.user ? String(S.user.kode || '').trim() : '';
  }
  function inboxKey() { return 'notif.inbox.' + userKey(); }
  function statusKey() { return 'notif.status.' + userKey(); }
  function sentKey() { return 'omset.sent.' + userKey(); }

  N.items = [];
  N.unread = 0;

  N.load = function () {
    const kode = userKey();
    N.items = kode ? (R.store.get(inboxKey(), []) || []) : [];
    if (!Array.isArray(N.items)) N.items = [];
    N.items.sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0));
    N.unread = N.items.filter((i) => !i.read).length;
    S.notif = N.items;
    N.refreshDot();
  };

  function save() {
    if (!userKey()) return;
    R.store.set(inboxKey(), N.items.slice(0, MAX_ITEMS));
  }

  N.push = function (item) {
    if (!S.user) return;
    const row = Object.assign({
      id: 'n' + Date.now() + Math.random().toString(36).slice(2, 7),
      at: Date.now(),
      read: false
    }, item || {});
    N.items.unshift(row);
    if (N.items.length > MAX_ITEMS) N.items.length = MAX_ITEMS;
    N.unread = N.items.filter((i) => !i.read).length;
    S.notif = N.items;
    save();
    N.refreshDot();
    return row;
  };

  N.markAllRead = function () {
    if (!N.items.length) return;
    N.items.forEach((i) => { i.read = true; });
    N.unread = 0;
    save();
    N.refreshDot();
    const rows = R.$$('.notif-row.is-unread');
    rows.forEach((el) => {
      el.classList.remove('is-unread');
      const dot = R.$('.nr-dot', el);
      if (dot) dot.remove();
    });
    const count = R.$('#ntCount');
    if (count) count.textContent = '0';
  };

  N.refreshDot = function () {
    const dot = R.$('#notifDot');
    if (!dot) return;
    dot.classList.toggle('hidden', !N.unread);
  };

  /* ==========================================================================
     HELPERS
     ========================================================================== */
  function pad(n) { return String(n).padStart(2, '0'); }
  function dayKey(d) {
    const x = d || new Date();
    return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate());
  }
  function isSunday(d) { return (d || new Date()).getDay() === 0; }
  function timeLabel(d) {
    const now = new Date();
    const a = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const b = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diff = Math.round((b - a) / 86400000);
    const head = diff === 0 ? 'Hari ini' : diff === 1 ? 'Besok' : R.fmtDate(d, { day: true });
    return head + ' ' + pad(d.getHours()) + '.' + pad(d.getMinutes());
  }
  function isToday(v) {
    if (!v) return false;
    const s = String(v);
    const d = R.parseDateAny(s);
    if (d) return dayKey(d) === dayKey(new Date());
    const now = new Date();
    const iso = dayKey(now);
    const dmy = pad(now.getDate()) + '/' + pad(now.getMonth() + 1) + '/' + now.getFullYear();
    return s.indexOf(iso) >= 0 || s.indexOf(dmy) >= 0;
  }
  function isValidStatus(v) {
    return String(v || '').trim().toUpperCase() === 'TERVALIDASI';
  }
  function ownSubmission(kodeSales, namaSales, user) {
    const kode = String(kodeSales || '').trim();
    const nama = String(namaSales || '').trim();
    return kode.toLowerCase() === String(user.kode || '').trim().toLowerCase() ||
      (!kode && nama.toLowerCase() === String(user.nama || '').trim().toLowerCase());
  }
  function cell(c, i) { return String((c && c[i]) || '').trim(); }
  function uniqueRoutes(items) {
    const out = [];
    items.forEach((i) => { if (i.route && out.indexOf(i.route) < 0) out.push(i.route); });
    return out;
  }

  /* ==========================================================================
     VALIDATION POLLING
     ========================================================================== */
  function parseOwnItems(rows, gid, user) {
    const out = [];
    if (!Array.isArray(rows)) return out;
    for (let i = 0; i < rows.length; i++) {
      const c = rows[i];
      if (!c || !c.length) continue;
      if (gid === R.API.NOO_GID) {
        if (c.length < 18 || !cell(c, 0).startsWith('20')) continue;
        if (!ownSubmission(cell(c, 18), cell(c, 2), user)) continue;
        const namaToko = cell(c, 3) || 'tanpa nama';
        out.push({
          key: 'NOO|' + cell(c, 0) + '|' + namaToko,
          kind: 'NOO',
          status: cell(c, 17) || 'PENDING',
          validator: cell(c, 19),
          validatedAt: cell(c, 20),
          message: 'Pengajuan NOO toko ' + namaToko + ' telah divalidasi.',
          route: 'pengajuan/noo'
        });
      } else if (gid === R.API.BS_GID) {
        if (c.length < 18 || !cell(c, 0).startsWith('20')) continue;
        if (!ownSubmission(cell(c, 19), cell(c, 20), user)) continue;
        const jenis = cell(c, 1) || 'BS/CN';
        const kodeToko = cell(c, 4);
        const namaToko = cell(c, 5) || kodeToko;
        const kodeBarang = cell(c, 6);
        const namaBarang = cell(c, 7);
        const barang = (kodeBarang + (namaBarang ? (kodeBarang ? ' - ' : '') + namaBarang : '')) || 'barang';
        out.push({
          key: 'BS|' + cell(c, 0) + '|' + kodeToko + '|' + kodeBarang + '|' + jenis,
          kind: jenis,
          status: cell(c, 18) || 'PENDING',
          validator: cell(c, 21),
          validatedAt: cell(c, 22),
          message: 'Pengajuan ' + jenis + ' ' + barang + ' di toko ' + (namaToko || kodeToko) + ' telah divalidasi.',
          route: 'pengajuan/bs'
        });
      } else if (gid === R.API.INACTIVE_GID) {
        if (c.length < 14 || !cell(c, 0).startsWith('20')) continue;
        if (!ownSubmission(cell(c, 2), cell(c, 3), user)) continue;
        const kodeToko = cell(c, 4);
        const namaToko = cell(c, 5) || kodeToko;
        out.push({
          key: 'INACTIVE|' + cell(c, 0) + '|' + kodeToko,
          kind: 'Inactive',
          status: cell(c, 13) || 'PENDING',
          validator: cell(c, 14),
          validatedAt: cell(c, 15),
          message: 'Pengajuan Inactive toko ' + (namaToko || 'tanpa nama') + ' telah divalidasi.',
          route: 'pengajuan/inactive'
        });
      } else if (gid === R.API.ABSENSI_GID) {
        if (c.length < 8 || !/^\d+$/.test(cell(c, 0))) continue;
        if (!ownSubmission(cell(c, 3), cell(c, 4), user)) continue;
        const tanggal = cell(c, 1);
        const izin = cell(c, 5) || 'absensi';
        out.push({
          key: 'ABSENSI|' + tanggal + '|' + izin + '|' + cell(c, 6),
          kind: 'Absensi',
          status: cell(c, 8) || 'PENDING',
          validator: cell(c, 9),
          validatedAt: cell(c, 10),
          message: 'Pengajuan Absensi tanggal ' + tanggal + ' (' + izin + ') telah divalidasi.',
          route: 'pengajuan/absensi'
        });
      }
    }
    return out;
  }

  async function fetchOwnSubmissions(user) {
    const gids = [R.API.NOO_GID, R.API.BS_GID, R.API.INACTIVE_GID, R.API.ABSENSI_GID];
    const jobs = gids.map((gid) =>
      D.fetchPengajuanRows(gid)
        .then((rows) => parseOwnItems(rows, gid, user))
        .catch(() => null)
    );
    const results = await Promise.all(jobs);
    if (results.every((r) => r == null)) return null;
    return results.filter(Boolean).reduce((a, b) => a.concat(b), []);
  }

  N.pollValidations = async function () {
    const user = S.user;
    if (!user || polling) return 0;
    polling = true;
    lastPollAt = Date.now();
    try {
      const items = await fetchOwnSubmissions(user);
      if (!items) return 0;
      const stored = R.store.get(statusKey(), { seeded: false, map: {} });
      const seeded = !!stored.seeded;
      const map = (stored && stored.map) || {};
      const fresh = [];
      items.forEach((it) => {
        const previous = map[it.key];
        const isNowValid = isValidStatus(it.status);
        const wasNotValid = previous == null || !isValidStatus(previous);
        const knownBefore = previous != null;
        const validatedToday = !!it.validatedAt && isToday(it.validatedAt);
        const bySelf = it.validator && it.validator.toLowerCase() === String(user.nama || '').trim().toLowerCase();
        if (seeded && isNowValid && wasNotValid && (knownBefore || validatedToday) && !bySelf) {
          fresh.push(it);
        }
        map[it.key] = it.status;
      });
      R.store.set(statusKey(), { seeded: true, map });
      if (fresh.length) announceValidations(fresh, user);
      return fresh.length;
    } catch (e) {
      return 0;
    } finally {
      polling = false;
    }
  };

  /* ==========================================================================
     POPUP (WhatsApp style)
     ========================================================================== */
  function closePopup() {
    if (popupTimer) { clearTimeout(popupTimer); popupTimer = null; }
    const root = R.$('#waRoot');
    if (!root) return;
    const pop = R.$('.wa-pop', root);
    if (!pop) { root.innerHTML = ''; return; }
    pop.classList.add('is-out');
    setTimeout(() => { if (root.contains(pop)) root.innerHTML = ''; }, 300);
  }
  N.closePopup = closePopup;

  function openPopup(opts) {
    const root = R.$('#waRoot');
    if (!root) return;
    root.innerHTML = '';
    const pop = document.createElement('div');
    pop.className = 'wa-pop';
    pop.setAttribute('role', 'alertdialog');
    pop.innerHTML =
      '<div class="wa-head ' + (opts.tone || '') + '">' +
        '<span class="wa-avatar">' + (opts.avatar || 'R') + '</span>' +
        '<div class="wa-who"><b>' + R.esc(opts.title) + '</b>' +
          '<span><i></i>' + R.esc(opts.subtitle || 'RAYA · baru saja') + '</span></div>' +
        '<button class="wa-x" aria-label="Tutup">×</button>' +
      '</div>' +
      '<div class="wa-body">' + (opts.body || '') + '</div>' +
      '<div class="wa-cta">' +
        '<button data-wa-close>TUTUP</button>' +
        (opts.route ? '<button class="primary" data-wa-open>' + R.esc(opts.cta || 'BUKA') + '</button>' : '') +
      '</div>';
    root.appendChild(pop);
    const x = R.$('.wa-x', pop);
    if (x) x.onclick = closePopup;
    const close = R.$('[data-wa-close]', pop);
    if (close) close.onclick = closePopup;
    const open = R.$('[data-wa-open]', pop);
    if (open) open.onclick = () => {
      closePopup();
      if (opts.route) R.nav(opts.route);
    };
    const esc = (e) => {
      if (e.key === 'Escape') { closePopup(); document.removeEventListener('keydown', esc); }
    };
    document.addEventListener('keydown', esc);
    if (opts.autoClose) {
      popupTimer = setTimeout(closePopup, opts.autoClose);
    }
    return pop;
  }

  function bubbleHtml(title, lines, meta) {
    return '<div class="wa-bubble ' + (arguments[3] || '') + '">' +
      (title ? '<div class="wa-title">' + R.iconSvg('checkCircle') + R.esc(title) + '</div>' : '') +
      '<p>' + lines.map((l) => R.esc(l).replace(/\n/g, '<br>')).join('<br>') + '</p>' +
      '<div class="wa-meta"><span>' + R.esc(meta || '') + '</span>' + R.iconSvg('check') + '</div>' +
    '</div>';
  }

  /* ==========================================================================
     VALIDATION ANNOUNCEMENT
     ========================================================================== */
  function announceValidations(items, user) {
    const routes = uniqueRoutes(items);
    const route = routes.length === 1 ? routes[0] : 'pengajuan';
    const top = items.slice(0, 6);
    const body = top.map((it) =>
      bubbleHtml(
        it.validator || 'ASS/SPV',
        [it.message],
        'baru saja · ' + it.kind,
        ''
      )
    ).join('') + (items.length > top.length
      ? '<div class="wa-more">+' + (items.length - top.length) + ' pengajuan lain telah divalidasi</div>'
      : '');

    openPopup({
      title: 'Validasi Pengajuan',
      subtitle: 'ASS / SPV · ' + (items.length > 1 ? items.length + ' pengajuan' : '1 pengajuan'),
      avatar: 'V',
      body,
      route,
      cta: 'BUKA REKAP',
      autoClose: 26000
    });

    items.forEach((it) => {
      N.push({
        type: 'valid',
        title: 'Pengajuan ' + it.kind + ' tervalidasi',
        message: it.validator ? it.message + ' Oleh: ' + it.validator + '.' : it.message,
        route: it.route
      });
    });

    const summary = items.length === 1
      ? items[0].message
      : items.length + ' pengajuan telah divalidasi ASS/SPV.';
    systemNotification('Validasi Pengajuan', summary, route, 'raya-validasi');
    chime();
  }

  /* ==========================================================================
     OMSET REMINDER
     ========================================================================== */
  function nextWorkdayAt(hour, from) {
    const now = from ? new Date(from) : new Date();
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, 0, 0, 0);
    for (let guard = 0; guard < 14; guard++) {
      if (d.getTime() > now.getTime() && !isSunday(d)) return d;
      d.setDate(d.getDate() + 1);
      d.setHours(hour, 0, 0, 0);
    }
    return d;
  }

  N.nextTriggers = function () {
    const out = [];
    [13, 14].forEach((h) => out.push({ hour: h, at: nextWorkdayAt(h), label: '' }));
    out.sort((a, b) => a.at - b.at);
    out.forEach((t) => { t.label = timeLabel(t.at) + ' · pengingat omset'; });
    return out;
  };

  function scopeFor(user, rows) {
    const me = D.findRealtime(rows, user.kode);
    let scope = {
      real: me ? me.real : 0,
      target: me ? me.target : 0,
      realEc: me ? me.realEc : 0,
      targetEc: me ? me.targetEc : 0,
      waktu: me ? me.waktu : ''
    };
    if (user.isAss) {
      const depo = R.normDepo(user.depo).toUpperCase();
      const depoRows = rows.filter((r) => R.normDepo(r.depo).toUpperCase() === depo);
      if (depoRows.length && R.homeScope) {
        scope = R.homeScope({ depoRows, realtime: me }, user);
      }
    }
    return scope;
  }

  function insightFor(scope, misi, user) {
    const target = scope.target || 0, real = scope.real || 0;
    const pct = target > 0 ? (real / target) * 100 : 0;
    const ecT = scope.targetEc || 0, ecR = scope.realEc || 0;
    const pctEc = ecT > 0 ? (ecR / ecT) * 100 : 0;
    const gap = Math.max(0, target - real);
    const ecGap = Math.max(0, ecT - ecR);
    const rayon = R.rayonToday();
    const who = user.isAss ? 'depo' : 'Anda';
    let text;
    if (pct >= 100 && pctEc >= 100) text = 'Luar biasa! Target omset dan EC ' + who + ' hari ini tercapai. Pertahankan ritme kunjungan.';
    else if (pct >= 100) text = 'Target omset harian tercapai. Tinggal kejar EC: kurang ' + ecGap + ' outlet lagi.';
    else if (pct >= 85) text = 'Hampir sampai — kurang ' + R.rp(gap) + ' lagi untuk menutup target hari ini.';
    else if (pct >= 50) text = 'Butuh akselerasi: masih kurang ' + R.rp(gap) + '. Fokus ke outlet bernilai besar.';
    else if (real <= 0) text = 'Belum ada omset tercatat hari ini. Mulai dari outlet rayon ' + (rayon || '-') + '.';
    else text = 'Masih kurang ' + R.rp(gap) + ' dari target. Kejar dengan kunjungan yang efektif.';
    const actions = [];
    (misi || []).forEach((m) => {
      actions.push('Misi ' + m.label + ': target ' + m.value + ' — ' +
        (rayon ? 'prioritaskan outlet rayon ' + rayon + '.' : 'jadwalkan rute kunjungan terdekat.'));
    });
    if (ecGap > 0) actions.push('Tutup EC: butuh ' + ecGap + ' outlet bertransaksi lagi hari ini.');
    if (gap > 0 && real > 0) actions.push('Tutup gap ' + R.rp(gap) + ' dengan outlet prioritas sebelum toko tutup.');
    return { text, actions, pct, pctEc, gap, ecGap };
  }

  function buildVoiceText(scope, hour) {
    const opening = hour === 14 ? 'Update omset siang hari ini' : 'Omset siang hari ini';
    const real = R.fmtNum(Math.round(scope.real || 0));
    const target = R.fmtNum(Math.round(scope.target || 0));
    let text = opening + ', ' + real + ' rupiah';
    if ((scope.target || 0) > 0) {
      const pct = Math.floor((scope.real / scope.target) * 100);
      text += ', dari target ' + target + ' rupiah. Pencapaian ' + pct + ' persen.';
    } else {
      text += '.';
    }
    if ((scope.targetEc || 0) > 0) {
      text += ' Kunjungan efektif ' + Math.round(scope.realEc || 0) + ' dari ' + Math.round(scope.targetEc) + '.';
    }
    return text;
  }

  async function fireOmset(hour, opts) {
    const o = opts || {};
    const user = S.user;
    if (!user) return { ok: false, message: 'Belum ada sesi login.' };
    if (!o.test && isSunday()) return { ok: false, message: 'Hari Minggu tidak ada pengingat.' };
    try {
      const rows = await D.realtime(true);
      const scope = scopeFor(user, rows);
      if (!scope || (!scope.target && !scope.real)) {
        return { ok: false, message: 'Data omset realtime belum tersedia.' };
      }
      let misi = [];
      try { misi = await D.misi(user.kode); } catch (e) {}
      const ins = insightFor(scope, misi, user);
      const pct = Math.round(ins.pct);
      const title = o.test ? 'Omset Siang' : 'Omset Siang ' + pad(hour) + '.00';
      const lines = [];
      lines.push('Pencapaian ' + pct + '% · realisasi ' + R.rp(scope.real) + ' dari target ' + R.rp(scope.target) + '.');
      if (scope.targetEc > 0) lines.push('Kunjungan efektif ' + Math.round(scope.realEc) + ' dari ' + Math.round(scope.targetEc) + ' outlet.');
      if (ins.text) lines.push(ins.text);

      openPopup({
        title: title,
        subtitle: 'Pengingat omset · Senin–Sabtu',
        avatar: 'Rp',
        tone: 'gold',
        body: '<div class="wa-bubble gold">' +
          '<div class="wa-title">' + R.iconSvg('wallet') + R.esc(title) + ' · ' + pct + '%</div>' +
          '<p>' + lines.map((l) => R.esc(l)).join('<br>') + '</p>' +
          '<div class="wa-meta"><span>' + R.esc(R.fmtDate(new Date(), { time: true })) + '</span>' +
            R.iconSvg('check') + '</div>' +
          '</div>' +
          (ins.actions.length
            ? '<div class="wa-actions">' + ins.actions.slice(0, 3).map((a) =>
                '<div class="wa-action">' + R.icon('bolt') + '<span>' + R.esc(a) + '</span></div>').join('') + '</div>'
            : ''),
        route: 'home',
        cta: 'BUKA HOME',
        autoClose: 32000
      });

      N.push({
        type: 'omset',
        title: title + ' · ' + pct + '%',
        message: 'Realisasi ' + R.rp(scope.real) + ' dari target ' + R.rp(scope.target) +
          (scope.targetEc > 0 ? ' · EC ' + Math.round(scope.realEc) + '/' + Math.round(scope.targetEc) : '') + '.',
        route: 'home'
      });

      systemNotification(title + ' · ' + pct + '%',
        'Realisasi ' + R.rp(scope.real) + ' dari target ' + R.rp(scope.target) + '.',
        'home', 'raya-omset-' + (hour || 'test'));
      speak(buildVoiceText(scope, o.test ? null : hour));
      chime(true);
      return { ok: true, message: 'Pengingat omset ditampilkan.', pct };
    } catch (e) {
      return { ok: false, message: 'Gagal memuat omset: ' + (e.message || e) };
    }
  }

  function tick() {
    if (!S.user) return;
    const now = new Date();
    if (isSunday(now)) return;
    const h = now.getHours();
    if (h !== 13 && h !== 14) return;
    if (now.getMinutes() > 9) return;
    const key = dayKey(now) + '|' + h;
    const sent = R.store.get(sentKey(), {});
    if (sent[key]) return;
    sent[key] = Date.now();
    R.store.set(sentKey(), sent);
    fireOmset(h);
  }

  function scheduleNext() {
    if (fireTimer) { clearTimeout(fireTimer); fireTimer = null; }
    if (!S.user) return;
    const next = N.nextTriggers()[0];
    if (!next) return;
    const delay = Math.max(1000, next.at.getTime() - Date.now());
    fireTimer = setTimeout(() => {
      fireTimer = null;
      tick();
      scheduleNext();
    }, Math.min(delay, 2147483000));
  }

  /* ==========================================================================
     AUDIO
     ========================================================================== */
  function speak(text) {
    if (!N.voiceOn()) return;
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'id-ID';
      u.rate = 0.96;
      u.pitch = 1;
      u.volume = 1;
      const voices = window.speechSynthesis.getVoices() || [];
      const v = voices.find((x) => /^id[-_]ID$/i.test(x.lang)) ||
        voices.find((x) => /indonesia/i.test(x.name || ''));
      if (v) u.voice = v;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }
  N.speak = speak;

  let ac = null;
  function chime(gold) {
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      if (!ac) ac = new C();
      if (ac.state === 'suspended') ac.resume();
      const now = ac.currentTime;
      const notes = gold ? [660, 880] : [784, 1046];
      notes.forEach((freq, i) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'sine';
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, now + i * 0.16);
        g.gain.exponentialRampToValueAtTime(0.12, now + i * 0.16 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.24);
        o.connect(g).connect(ac.destination);
        o.start(now + i * 0.16);
        o.stop(now + i * 0.16 + 0.26);
      });
    } catch (e) {}
  }

  /* ==========================================================================
     SYSTEM NOTIFICATION
     ========================================================================== */
  function systemNotification(title, body, route, tag) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      const n = new Notification(title, {
        body,
        icon: 'assets/raya-logo.webp',
        badge: 'assets/raya-logo.webp',
        tag: tag || 'raya',
        renotify: true
      });
      n.onclick = function () {
        try { window.focus(); } catch (e) {}
        if (route) R.nav(route);
        n.close();
      };
    } catch (e) {}
  }
  N.systemNotification = systemNotification;

  /* ==========================================================================
     PERMISSION / VOICE
     ========================================================================== */
  N.permission = function () {
    if (!('Notification' in window)) return { state: 'unsupported', granted: false, message: 'Browser ini tidak mendukung notifikasi.' };
    const p = Notification.permission;
    return {
      state: p,
      granted: p === 'granted',
      message: p === 'granted' ? 'Notifikasi sudah aktif.'
        : p === 'denied' ? 'Izin notifikasi ditolak. Aktifkan lewat pengaturan browser.'
          : 'Izin notifikasi belum aktif.'
    };
  };

  N.askPermission = async function () {
    if (!('Notification' in window)) {
      return { ok: false, message: 'Browser ini tidak mendukung notifikasi.' };
    }
    if (Notification.permission === 'granted') {
      return { ok: true, message: 'Notifikasi sudah aktif.' };
    }
    if (Notification.permission === 'denied') {
      return { ok: false, message: 'Izin notifikasi ditolak. Aktifkan lewat pengaturan browser.' };
    }
    try {
      const res = await Notification.requestPermission();
      if (res === 'granted') return { ok: true, message: 'Notifikasi berhasil diaktifkan.' };
      if (res === 'denied') return { ok: false, message: 'Izin notifikasi ditolak.' };
      return { ok: false, message: 'Izin notifikasi belum diberikan.' };
    } catch (e) {
      return { ok: false, message: 'Gagal meminta izin notifikasi.' };
    }
  };

  N.voiceOn = function () {
    const v = R.store.get('notif.voice', true);
    return v !== false;
  };
  N.setVoice = function (on) {
    R.store.set('notif.voice', !!on);
    if (!on && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
  };

  /* ==========================================================================
     START / STOP
     ========================================================================== */
  N.testOmset = async function () {
    const res = await fireOmset(new Date().getHours(), { test: true });
    if (!res.ok) return res.message;
    if (!N.permission().granted) {
      return 'Pengingat tampil di RAYA. Izin notifikasi browser belum aktif.';
    }
    return 'Pengingat omset berhasil dikirim.';
  };

  N.start = function () {
    const kode = userKey();
    if (!kode) return;
    if (startedFor === kode) return;
    N.stop(true);
    startedFor = kode;
    N.load();

    // Polling validasi: baseline dulu, lalu setiap 10 menit.
    setTimeout(() => { N.pollValidations(); }, 3500);
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(() => {
      if (!S.user) return;
      if (document.hidden) return;
      N.pollValidations();
    }, POLL_MS);

    // Pemeriksaan jam 13.00 / 14.00 (juga setelah tab tidur).
    if (tickTimer) clearInterval(tickTimer);
    tickTimer = setInterval(tick, TICK_MS);
    tick();
    scheduleNext();

    if (!N._visBound) {
      N._visBound = true;
      document.addEventListener('visibilitychange', () => {
        if (!S.user || document.hidden) return;
        tick();
        if (Date.now() - lastPollAt > 5 * 60 * 1000) N.pollValidations();
        scheduleNext();
      });
      window.addEventListener('focus', () => {
        if (!S.user) return;
        tick();
        scheduleNext();
      });
    }
  };

  N.stop = function (keepItems) {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    if (fireTimer) { clearTimeout(fireTimer); fireTimer = null; }
    closePopup();
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
    startedFor = '';
    polling = false;
    if (!keepItems) {
      N.items = [];
      N.unread = 0;
      S.notif = [];
      N.refreshDot();
    }
  };

  N.refresh = function () {
    N.load();
    N.pollValidations();
  };

  N.isRunning = function () { return !!startedFor; };

  // Isi awal bila halaman dibuka dengan sesi tersimpan.
  setTimeout(() => { if (S.user) N.load(); }, 0);
})();
