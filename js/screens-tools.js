/* ==========================================================================
   RAYA Web — Tools
   Cek Omset · History Toko · Peta/Kunjungan/Pelanggan · Chat · Profile ·
   Panduan · Tentang · Notifikasi
   ========================================================================== */
(function () {
  'use strict';
  const R = window.RAYA;
  const S = R.state;
  const D = R.data;
  const CHAT_ADMIN_KODE = '20200911';
  R.CHAT_ADMIN_KODE = CHAT_ADMIN_KODE;

  /* ==========================================================================
     SHARED
     ========================================================================== */
  function emptyState(icon, title, msg, extra) {
    return '<div class="empty-state"><div class="es-ic">' + R.icon(icon) + '</div>' +
      '<h4>' + R.esc(title) + '</h4><p>' + R.esc(msg) + '</p>' + (extra || '') + '</div>';
  }

  function toolHero(icon, kicker, title, sub, stats) {
    return '<div class="tool-hero">' +
      '<div class="th-row">' +
        '<span class="th-ic">' + R.icon(icon) + '</span>' +
        '<div class="grow">' +
          '<span class="th-k">' + R.esc(kicker) + '</span>' +
          '<b>' + R.esc(title) + '</b>' +
          (sub ? '<p>' + R.esc(sub) + '</p>' : '') +
        '</div>' +
      '</div>' +
      (stats && stats.length ?
        '<div class="th-stats" style="grid-template-columns:repeat(' + stats.length + ',1fr)">' +
          stats.map((s) => '<div class="th-stat"><b>' + R.esc(s[0]) + '</b><span>' + R.esc(s[1]) + '</span></div>').join('') +
        '</div>' : '') +
      '</div>';
  }

  function field(label, inner, req) {
    return '<label class="field"><span class="lbl">' + label + (req ? ' <span class="req">*</span>' : '') + '</span>' + inner + '</label>';
  }

  function chip(text, cls) {
    return '<span class="chip ' + (cls || '') + '">' + R.esc(text) + '</span>';
  }

  function coordOf(o) {
    if (!o) return null;
    const lat = Number(String(o.lat == null ? '' : o.lat).replace(',', '.'));
    const lon = Number(String(o.lon == null ? '' : o.lon).replace(',', '.'));
    if (!isFinite(lat) || !isFinite(lon) || (lat === 0 && lon === 0)) return null;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    return { lat, lon };
  }

  function mapThumbOf(p, name, cls) {
    if (!p) {
      return '<div class="map-thumb no-gps ' + (cls || '') + '">' + R.icon('map') + '<span>GPS belum ada</span></div>';
    }
    return '<div class="map-thumb ' + (cls || '') + '" data-map="' + p.lat + ',' + p.lon + '" data-map-name="' + R.esc(name) + '">' +
      '<img src="' + R.mapUrl(p.lat, p.lon, 260, 220) + '" alt="Peta ' + R.esc(name) + '" loading="lazy" onerror="this.style.display=\'none\'">' +
      '<span class="pin"></span><span class="zoom">LIHAT MAP</span></div>';
  }

  function bindMapThumbs(root) {
    R.$$('[data-map]', root).forEach((el) => {
      el.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const v = String(el.dataset.map || '').split(',');
        if (v.length !== 2) return;
        window.open('https://www.google.com/maps/search/?api=1&query=' + v[0] + ',' + v[1], '_blank');
      };
    });
  }

  function isOwn(it, user) {
    const kode = String(it.kodeSales || '').trim();
    const nama = String(it.namaSales || '').trim();
    return kode.toLowerCase() === String(user.kode || '').trim().toLowerCase() ||
      (!kode && nama.toLowerCase() === String(user.nama || '').trim().toLowerCase());
  }

  function norm(v) { return String(v || '').trim().toLowerCase(); }

  /* ==========================================================================
     CEK OMSET
     ========================================================================== */
  R.defineScreen('cekomset', async function (route, view) {
    const user = S.user;
    R.header({ title: 'Cek Omset Toko', kicker: 'PENCARIAN OMSET TOKO' });
    let outlets = [];
    try { outlets = D.masterOutlets(user); } catch (e) {}

    view.innerHTML =
      toolHero('wallet', 'CEK OMSET', 'Cek Omset Toko',
        'Lihat target dan realisasi toko secara instan.', [['SALES', user.kode], ['DEPO', R.normDepo(user.depo) || '-']]) +
      '<div class="form-section">' +
        '<div class="form-section-head"><span class="fs-ic">' + R.icon('search') + '</span><h3>Pencarian Toko</h3><span>Realtime</span></div>' +
        field('Kode Sales (otomatis)', '<input class="input input-readonly" value="' + R.esc(user.kode) + '" readonly>') +
        field('Nama Sales (otomatis)', '<input class="input input-readonly" value="' + R.esc(user.nama) + '" readonly>') +
        field('Kode Toko', '<div class="autocomplete" id="coWrap">' +
          '<input class="input" id="coKode" placeholder="Ketik kode atau nama toko…" autocomplete="off" inputmode="text"></div>', true) +
        '<div class="tiny muted" id="coHint" style="margin:-7px 0 12px 2px">Ketik kode toko atau pilih dari daftar outlet.</div>' +
        '<button class="btn btn-primary btn-block" id="coSearch" style="height:48px">' + R.icon('search') + 'CEK DATA</button>' +
      '</div>' +
      '<div id="coError"></div>' +
      '<div class="section-label" style="margin:2px 0 9px">Hasil Pencarian</div>' +
      '<div id="coResult">' +
        '<div class="info-strip">' + R.icon('info') + '<span>Masukkan kode toko lalu tekan <b>CEK DATA</b> untuk melihat target dan omset toko.</span></div>' +
      '</div>';

    const wrap = R.$('#coWrap', view);
    const input = R.$('#coKode', view);
    const hint = R.$('#coHint', view);
    const result = R.$('#coResult', view);
    const errorBox = R.$('#coError', view);
    const btn = R.$('#coSearch', view);
    const label = btn.innerHTML;

    function storeOf(v) {
      const q = norm(v);
      if (!q) return null;
      return outlets.find((o) => norm(o.kode) === q) ||
        outlets.find((o) => norm(o.nama) === q) ||
        outlets.find((o) => norm(o.kode).startsWith(q)) ||
        outlets.find((o) => norm(o.nama).includes(q)) || null;
    }

    function syncHint() {
      const hit = storeOf(input.value);
      hint.textContent = hit ? hit.kode + ' · ' + hit.nama + ' · Rayon ' + (hit.rayon || '-') : 'Ketik kode toko atau pilih dari daftar outlet.';
    }

    R.attachAutocomplete(wrap, input, async (q) => {
      const ql = q.toLowerCase();
      return outlets.filter((o) => norm(o.kode).includes(ql) || norm(o.nama).includes(ql))
        .slice(0, 6)
        .map((o) => ({ title: o.nama, sub: 'Rayon ' + (o.rayon || '-') + ' · ' + (o.type || 'OUTLET'), code: o.kode, o }));
    }, {
      inputValue: (it) => it.code,
      onPick: (it) => { hint.textContent = it.o.kode + ' · ' + it.o.nama + ' · Rayon ' + (it.o.rayon || '-'); },
      emptyText: 'Toko tidak ditemukan di master outlet.'
    });
    input.addEventListener('input', syncHint);

    function pick(obj, names) {
      if (!obj) return '';
      const keys = Object.keys(obj);
      for (let i = 0; i < names.length; i++) {
        const n = names[i].toLowerCase();
        const k = keys.find((x) => String(x).toLowerCase().replace(/[\s_]/g, '') === n.replace(/[\s_]/g, ''));
        if (k && obj[k] != null && String(obj[k]).trim() !== '') return obj[k];
      }
      return '';
    }

    function omsetCard(d) {
      const pct = d.pct;
      const good = pct >= 100;
      return '<div class="omset-card">' +
        '<div class="between" style="align-items:flex-start">' +
          '<div class="grow"><h4>' + R.esc(d.namaToko || d.kodeToko) + '</h4>' +
            '<p class="tiny muted" style="margin-top:2px">ID TOKO · ' + R.esc(d.kodeToko) + '</p></div>' +
          '<span class="chip ' + (good ? 'green' : 'gold') + '">' + R.pct(pct, 1) + '</span>' +
        '</div>' +
        '<div class="oc-bar"><span>PERSENTASI</span><b class="' + (good ? 'good' : pct >= 70 ? 'mid' : 'low') + '">' + R.pct(pct, 2) + '</b></div>' +
        '<div class="progress"><i style="width:' + R.clampPct(pct) + '%;background:' + (good ? 'var(--green)' : 'var(--gold)') + '"></i></div>' +
        '<div class="oc-metrics">' +
          '<div class="oc-m"><span>TARGET (RP)</span><b>' + R.rp(d.target) + '</b></div>' +
          '<div class="oc-m"><span>REALISASI (RP)</span><b>' + R.rp(d.real) + '</b></div>' +
        '</div>' +
        '<div class="rekap-actions">' +
          '<button class="mini-btn" id="coHist">' + R.icon('history') + 'History Toko</button>' +
          '<div class="mini-btn ' + (good ? 'green' : 'gold') + '" style="pointer-events:none">' +
            (good ? 'Target tercapai' : 'Sisa ' + R.rp(Math.max(0, d.target - d.real))) + '</div>' +
        '</div>' +
      '</div>';
    }

    async function run() {
      const raw = input.value.trim();
      if (!raw) {
        R.toast('Masukkan kode toko terlebih dahulu.', 'error');
        input.focus();
        return;
      }
      const hit = storeOf(raw);
      const kode = hit ? hit.kode : raw;
      if (hit && input.value !== hit.kode) input.value = hit.kode;
      errorBox.innerHTML = '';
      result.innerHTML = '<div class="omset-card"><div class="skeleton sk-line w60"></div><div class="skeleton sk-line" style="width:80%"></div><div class="skeleton sk-line w40"></div></div>';
      btn.disabled = true;
      btn.textContent = 'MEMUAT…';
      try {
        const r = await R.api.legacy({
          sheet: 'cek omset', kodeSales: user.kode, namaSales: user.nama, kodeToko: kode
        });
        if (!r.ok) throw new Error('Server mengembalikan HTTP ' + r.status + '.');
        let j = r.json;
        if (!j && r.text) { try { j = JSON.parse(r.text); } catch (e) {} }
        if (Array.isArray(j)) j = j[0];
        if (j && j.data) j = Array.isArray(j.data) ? j.data[0] : j.data;
        if (!j || typeof j !== 'object') throw new Error('Format respons server tidak valid.');
        if (j.success === false) throw new Error(j.message || 'Data omset toko tidak ditemukan.');

        const target = R.parseNum(pick(j, ['target', 'targetOmset', 'omsetTarget', 'target_omset']));
        const real = R.parseNum(pick(j, ['pencapaian', 'realisasi', 'real', 'omset', 'pencapaianOmset', 'pencapaian_omset']));
        const pctRaw = R.parseNum(pick(j, ['persentasi', 'persentase', 'percentage', 'pct', 'ach']));
        const pct = pctRaw || (target > 0 ? (real / target) * 100 : 0);
        result.innerHTML = omsetCard({
          namaToko: String(pick(j, ['namaToko', 'nama_toko', 'namaOutlet', 'nama_outlet', 'nama']) || (hit ? hit.nama : kode)),
          kodeToko: kode, target, real, pct
        });
        const hist = R.$('#coHist', result);
        if (hist) hist.onclick = () => R.nav('history/' + encodeURIComponent(kode));
      } catch (e) {
        errorBox.innerHTML = '<div class="info-banner red">' + R.icon('alert') + '<span>' +
          R.esc(e.message || 'Gagal mengambil data omset.') + '</span></div>';
        result.innerHTML = emptyState('cloudOff', 'Data belum ditemukan',
          'Periksa kode toko dan koneksi internet, lalu coba lagi.');
      } finally {
        btn.disabled = false;
        btn.innerHTML = label;
      }
    }

    btn.onclick = run;
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
  });

  /* ==========================================================================
     HISTORY TOKO
     ========================================================================== */
  R.defineScreen('history', async function (route, view) {
    const user = S.user;
    R.header({ title: 'Cek History Toko', kicker: 'RIWAYAT 12 BULAN' });
    const initial = route && route.parts && route.parts[0] ? decodeURIComponent(route.parts[0]) : '';
    let outlets = [], items = [];
    try { outlets = D.masterOutlets(user); } catch (e) {}
    try { items = D.masterItems(); } catch (e) {}
    const nowY = new Date().getFullYear();
    const years = [nowY - 2, nowY - 1, nowY].filter((y, i, a) => a.indexOf(y) === i);

    view.innerHTML =
      toolHero('history', 'HISTORY TOKO', 'Riwayat Belanja Toko',
        'Cek performa bulanan toko untuk 12 bulan terakhir.', [['SALES', user.kode], ['TAHUN', String(nowY)]]) +
      '<div class="form-section">' +
        '<div class="form-section-head"><span class="fs-ic">' + R.icon('search') + '</span><h3>Pencarian History</h3><span>Master outlet</span></div>' +
        field('Kode Toko', '<div class="autocomplete" id="histStoreWrap">' +
          '<input class="input" id="histStore" placeholder="Ketik kode atau nama toko…" autocomplete="off" value="' + R.esc(initial) + '"></div>') +
        field('Nama Toko (otomatis)', '<input class="input input-readonly" id="histStoreName" readonly value="">') +
        field('Kode Barang', '<div class="autocomplete" id="histItemWrap">' +
          '<input class="input" id="histItem" placeholder="Ketik kode atau nama barang…" autocomplete="off"></div>') +
        field('Nama Barang (otomatis)', '<input class="input input-readonly" id="histItemName" readonly value="">') +
        field('Tahun', '<select class="select" id="histYear">' +
          years.map((y) => '<option value="' + y + '"' + (y === nowY ? ' selected' : '') + '>' + y + '</option>').join('') +
        '</select>') +
        '<button class="btn btn-primary btn-block" id="histSearch" style="height:48px">' + R.icon('search') + 'CARI SEKARANG</button>' +
      '</div>' +
      '<div id="histError"></div>' +
      '<div class="info-strip">' + R.icon('info') +
        '<span>Pilih saran dari daftar agar nama toko/barang terisi otomatis. Keyboard tetap terbuka saat memilih saran.</span></div>' +
      '<div id="histResult"></div>';

    const storeWrap = R.$('#histStoreWrap', view);
    const storeInput = R.$('#histStore', view);
    const storeName = R.$('#histStoreName', view);
    const itemWrap = R.$('#histItemWrap', view);
    const itemInput = R.$('#histItem', view);
    const itemName = R.$('#histItemName', view);
    const yearSel = R.$('#histYear', view);
    const errorBox = R.$('#histError', view);
    const result = R.$('#histResult', view);
    const btn = R.$('#histSearch', view);
    const btnLabel = btn.innerHTML;

    function syncOutlet() {
      const q = norm(storeInput.value);
      if (!q) { storeName.value = ''; return; }
      const hit = outlets.find((o) => norm(o.kode) === q) ||
        outlets.find((o) => norm(o.kode).startsWith(q)) ||
        outlets.find((o) => norm(o.nama).includes(q));
      storeName.value = hit ? hit.nama : '';
    }
    function syncItem() {
      const q = norm(itemInput.value);
      if (!q) { itemName.value = ''; return; }
      const hit = items.find((i) => norm(i.kode) === q) ||
        items.find((i) => norm(i.kode).startsWith(q)) ||
        items.find((i) => norm(i.nama).includes(q));
      itemName.value = hit ? hit.nama : '';
    }

    R.attachAutocomplete(storeWrap, storeInput, async (q) => {
      const ql = q.toLowerCase();
      return outlets.filter((o) => norm(o.kode).includes(ql) || norm(o.nama).includes(ql)).slice(0, 6)
        .map((o) => ({ title: o.nama, sub: 'Rayon ' + (o.rayon || '-') + ' · ' + (o.type || 'OUTLET'), code: o.kode, o }));
    }, {
      inputValue: (it) => it.code,
      onPick: (it) => { storeName.value = it.o.nama; },
      emptyText: 'Toko tidak ditemukan di master outlet.'
    });
    storeInput.addEventListener('input', syncOutlet);

    R.attachAutocomplete(itemWrap, itemInput, async (q) => {
      const ql = q.toLowerCase();
      return items.filter((i) => norm(i.kode).includes(ql) || norm(i.nama).includes(ql)).slice(0, 6)
        .map((i) => ({ title: i.nama, sub: i.principal || '', code: i.kode, i }));
    }, {
      inputValue: (it) => it.code,
      onPick: (it) => { itemName.value = it.i.nama; },
      emptyText: 'Barang tidak ditemukan di master barang.'
    });
    itemInput.addEventListener('input', syncItem);
    if (initial) syncOutlet();

    function histResult(d) {
      const max = Math.max.apply(null, d.monthly.concat([0]));
      const total = d.monthly.reduce((n, v) => n + (Number(v) || 0), 0);
      const bestIdx = d.monthly.indexOf(max);
      const cells = d.monthly.map((v, i) =>
        '<div class="hist-cell' + (i === bestIdx && max > 0 ? ' best' : '') + '">' +
          '<span>' + R.MONTHS_ID[i].slice(0, 3).toUpperCase() + '</span>' +
          '<b class="' + (v > 0 ? '' : 'zero') + '">' + R.fmtNum(v) + '</b>' +
        '</div>').join('');
      return '<div class="hist-card">' +
        '<div class="between"><span class="section-label" style="margin:0">HASIL DATA</span>' +
          '<span class="chip gold">' + R.esc(d.tahun) + '</span></div>' +
        '<h4>' + R.esc(d.namaToko || d.kodeOutlet || '-') + '</h4>' +
        '<p class="tiny muted">' + R.esc(d.namaBarang || d.kodeBarang || 'Semua barang') + '</p>' +
        '<p class="tiny muted">ID Toko: ' + R.esc(d.kodeOutlet || '-') + ' · ID Barang: ' + R.esc(d.kodeBarang || '-') + '</p>' +
        '<div class="hist-grid">' + cells + '</div>' +
        '<div class="hist-total">' +
          '<div><span>TOTAL ' + R.esc(d.tahun) + '</span><b>' + R.rp(total) + '</b></div>' +
          '<div style="text-align:right"><span>BULAN TERBAIK</span><b>' +
            (max > 0 ? R.MONTHS_ID[bestIdx] + ' · ' + R.rp(max) : '-') + '</b></div>' +
        '</div>' +
      '</div>';
    }

    async function run() {
      const kodeOutlet = storeInput.value.trim();
      const kodeBarang = itemInput.value.trim();
      if (!kodeOutlet && !kodeBarang) {
        R.toast('Isi kode toko atau kode barang terlebih dahulu.', 'error');
        (kodeOutlet ? itemInput : storeInput).focus();
        return;
      }
      errorBox.innerHTML = '';
      result.innerHTML = '<div class="hist-card"><div class="skeleton sk-line w60"></div><div class="skeleton sk-line" style="width:85%"></div><div class="skeleton sk-line w40"></div></div>';
      btn.disabled = true;
      btn.textContent = 'MENCARI…';
      try {
        const r = await R.api.legacy({
          sheet: 'history', kodeSales: user.kode, namaSales: user.nama,
          kodeOutlet, kodeBarang, tahun: yearSel.value
        });
        if (!r.ok) throw new Error('Server mengembalikan HTTP ' + r.status + '.');
        let j = r.json;
        if (!j && r.text) { try { j = JSON.parse(r.text); } catch (e) {} }
        if (j && !Array.isArray(j) && j.data) j = j.data;
        if (Array.isArray(j) && Array.isArray(j[0])) j = j[0];
        if (j && !Array.isArray(j) && typeof j === 'object') {
          const monthly = [];
          for (let i = 0; i < 12; i++) {
            monthly.push(R.parseNum(j[R.MONTHS_ID[i]] || j[String(i + 1)] || 0));
          }
          j = [
            j.kodeSales, j.namaSales, kodeOutlet, j.namaToko || j.namaOutlet, kodeBarang,
            j.namaBarang, j.tahun || yearSel.value
          ].concat(monthly);
        }
        if (!Array.isArray(j)) throw new Error('Format data history tidak valid.');
        const monthly = [];
        for (let i = 7; i <= 18; i++) monthly.push(R.parseNum(j[i]));
        const outletHit = outlets.find((o) => norm(o.kode) === norm(kodeOutlet));
        const itemHit = items.find((i) => norm(i.kode) === norm(kodeBarang));
        result.innerHTML = histResult({
          kodeSales: String(j[0] || user.kode),
          namaSales: String(j[1] || user.nama),
          kodeOutlet: String(j[2] || kodeOutlet),
          namaToko: String(j[3] || (outletHit ? outletHit.nama : '')),
          kodeBarang: String(j[4] || kodeBarang),
          namaBarang: String(j[5] || (itemHit ? itemHit.nama : '')),
          tahun: String(j[6] || yearSel.value),
          monthly
        });
        const card = R.$('.hist-card', result);
        if (card && card.scrollIntoView) setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
      } catch (e) {
        errorBox.innerHTML = '<div class="info-banner red">' + R.icon('alert') + '<span>' +
          R.esc(e.message || 'Gagal menghubungi server history.') + '</span></div>';
        result.innerHTML = emptyState('history', 'History belum tersedia',
          'Periksa kode toko/barang dan koneksi internet, lalu coba lagi.');
      } finally {
        btn.disabled = false;
        btn.innerHTML = btnLabel;
      }
    }

    btn.onclick = run;
    [storeInput, itemInput].forEach((el) => el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); run(); }
    }));
  });

  /* ==========================================================================
     PETA / KUNJUNGAN / PELANGGAN
     ========================================================================== */
  const RAYON_DAYS = { R01: 'Senin', R02: 'Selasa', R03: 'Rabu', R04: 'Kamis', R05: 'Jumat', R06: 'Sabtu' };

  function personalOnly(list, user) {
    if (user.isManager) return list;
    return list.filter((o) =>
      norm(o.kdSls) === norm(user.kode) ||
      (o.namaSls && norm(o.namaSls) === norm(user.nama)));
  }

  function openPlaceDetail(o) {
    const p = coordOf(o);
    const rows = [
      ['Kode Outlet', o.kode],
      ['Nama Outlet', o.nama],
      ['Rayon', o.rayon || '-'],
      ['FC / Cycle', o.fc || '-'],
      ['Type Outlet', o.type || '-'],
      ['Kode Sales', o.kdSls || '-'],
      ['Nama Sales', o.namaSls || '-'],
      ['Koordinat', p ? p.lat + ', ' + p.lon : 'Belum tersedia']
    ];
    const footer =
      (p ? '<div class="map-large" style="margin-top:12px">' +
        '<img src="' + R.mapUrl(p.lat, p.lon, 640, 440) + '" alt="Peta ' + R.esc(o.nama) + '" onerror="this.style.display=\'none\'">' +
        '<button class="map-open" id="pdOpen">' + R.icon('navigation') + 'BUKA GOOGLE MAPS</button></div>'
        : '<div class="info-banner red" style="margin-top:12px">' + R.icon('alert') + '<span>Koordinat outlet belum tersedia di master data.</span></div>') +
      '<button class="btn btn-primary btn-block mt14" id="pdOpen2"' + (p ? '' : ' disabled') + '>' +
        R.icon('navigation') + 'BUKA DI GOOGLE MAPS</button>';
    const m = R.detailSheet(o.nama, o.kode + ' · ' + (o.rayon || 'TANPA RAYON'), rows, footer);
    const open = () => {
      if (!p) return;
      window.open('https://www.google.com/maps/search/?api=1&query=' + p.lat + ',' + p.lon, '_blank');
    };
    const b1 = R.$('#pdOpen', m.body), b2 = R.$('#pdOpen2', m.body);
    if (b1) b1.onclick = open;
    if (b2) b2.onclick = open;
  }

  function placeCard(o) {
    const p = coordOf(o);
    return '<div class="place-card">' +
      '<div class="place-main">' +
        '<div class="row gap6" style="flex-wrap:wrap;margin-bottom:3px">' +
          '<span class="or-kode">' + R.esc(o.kode) + '</span>' +
          (o.type ? chip(o.type) : '') +
        '</div>' +
        '<h4>' + R.esc(o.nama || '(Tanpa nama)') + '</h4>' +
        '<p>' + R.icon('user') + R.esc(o.namaSls || '-') +
          (o.kdSls ? ' · ' + R.esc(o.kdSls) : '') + '</p>' +
        '<div class="place-tags">' +
          '<span class="chip gold">' + R.esc(o.rayon || 'TANPA RAYON') + '</span>' +
          (o.fc ? '<span class="chip">FC ' + R.esc(o.fc) + '</span>' : '') +
          (p ? '<span class="chip green">GPS OK</span>' : '<span class="chip warn">GPS BELUM ADA</span>') +
        '</div>' +
        '<div class="place-actions">' +
          '<button class="mini-btn" data-detail="' + R.esc(o.kode) + '">' + R.icon('info') + 'Detail</button>' +
          (p ? '<button class="mini-btn green" data-maps="' + p.lat + ',' + p.lon + '">' + R.icon('navigation') + 'Maps</button>' : '') +
        '</div>' +
      '</div>' +
      mapThumbOf(p, o.nama, 'place-map') +
    '</div>';
  }

  function placesScreen(mode, route, view) {
    const user = S.user;
    const isVisit = mode === 'kunjungan';
    const isPeta = mode === 'peta';
    const rayon = isVisit ? R.rayonToday() : '';
    const title = isVisit ? 'Jadwal Kunjungan' : isPeta ? 'Peta Toko' : 'Master Outlet';
    const kicker = isVisit ? 'RUTE HARI INI' : isPeta ? 'SEBARAN OUTLET' : 'DATABASE MASTER';
    R.header({ title, kicker });

    let list = [];
    try { list = D.masterOutlets(user); } catch (e) {}
    if (isVisit) {
      if (!rayon) {
        view.innerHTML = toolHero('place', 'RUTE HARI INI', 'Jadwal Kunjungan',
          'Minggu tidak memiliki jadwal rayon.', [['RAYON', '-'], ['OUTLET', '0']]) +
          emptyState('eventBusy', 'Hari Minggu', 'Tidak ada jadwal rayon (R01–R06 = Senin–Sabtu). Istirahat dulu, besok kembali semangat!');
        return;
      }
      list = list.filter((o) => String(o.rayon || '').toUpperCase() === rayon);
      list = personalOnly(list, user);
    }

    const withGps = list.filter((o) => coordOf(o)).length;
    const rayonCount = new Set(list.map((o) => String(o.rayon || '').trim()).filter(Boolean)).size;
    const stats = isVisit
      ? [[rayon, RAYON_DAYS[rayon] || 'RAYON'], [String(list.length), 'OUTLET'], [R.cycleToday(), 'CYCLE']]
      : [[String(list.length), 'OUTLET'], [String(withGps), 'GPS OK'], [String(rayonCount), 'RAYON']];

    const sub = isVisit
      ? 'Rayon ' + rayon + ' (' + (RAYON_DAYS[rayon] || '-') + ') · ' + list.length + ' outlet'
      : isPeta
        ? 'Sebaran outlet beserta titik GPS. Ketuk peta untuk membuka Google Maps.'
        : 'Database outlet yang menjadi tanggung jawab akun Anda.';

    view.innerHTML =
      toolHero(isVisit ? 'place' : isPeta ? 'map' : 'store', kicker, title, sub, stats) +
      (list.length ? '<div class="search-box">' + R.icon('search', 'sb-ic') +
        '<input id="plSearch" placeholder="Cari nama outlet, kode, atau sales…" autocomplete="off">' +
        '<button class="sb-clear hidden" id="plClear">' + R.icon('x') + '</button></div>' : '') +
      (list.length ? '<div class="filter-row"><select class="select" id="plRayon"><option value="">Semua rayon</option>' +
        Array.from(new Set(list.map((o) => o.rayon).filter(Boolean))).sort()
          .map((r) => '<option value="' + R.esc(r) + '">' + R.esc(r) + '</option>').join('') +
        '</select></div>' : '') +
      '<div id="plList"></div>';

    if (!list.length) {
      R.$('#plList', view).innerHTML = emptyState(isVisit ? 'eventBusy' : 'store',
        isVisit ? 'Tidak ada jadwal kunjungan' : 'Belum ada outlet',
        isVisit ? 'Tidak ada outlet pada rayon hari ini untuk akun Anda.' : 'Master outlet belum memuat data untuk akun ini.');
      return;
    }

    const listEl = R.$('#plList', view);
    const search = R.$('#plSearch', view);
    const clear = R.$('#plClear', view);
    const rayonSel = R.$('#plRayon', view);
    const byKode = {};
    list.forEach((o) => { byKode[o.kode] = o; });

    function draw() {
      const q = norm(search ? search.value : '');
      const r = rayonSel ? rayonSel.value : '';
      const rows = list.filter((o) => {
        if (r && String(o.rayon || '') !== r) return false;
        if (!q) return true;
        return [o.nama, o.kode, o.namaSls, o.kdSls, o.rayon, o.type, o.fc]
          .some((v) => norm(v).includes(q));
      });
      listEl.innerHTML = rows.length
        ? '<div class="list-count">MENAMPILKAN <b>' + rows.length + '</b> OUTLET</div>' + rows.map(placeCard).join('')
        : emptyState('search', 'Tidak ditemukan', 'Tidak ada outlet yang cocok dengan pencarian/filter.');
      if (clear) clear.classList.toggle('hidden', !(search && search.value));
      bindMapThumbs(listEl);
      R.$$('[data-detail]', listEl).forEach((b) => {
        b.onclick = () => openPlaceDetail(byKode[b.dataset.detail]);
      });
      R.$$('[data-maps]', listEl).forEach((b) => {
        b.onclick = () => {
          const v = String(b.dataset.maps || '').split(',');
          if (v.length === 2) window.open('https://www.google.com/maps/search/?api=1&query=' + v[0] + ',' + v[1], '_blank');
        };
      });
    }

    if (search) search.oninput = R.debounce(draw, 160);
    if (clear) clear.onclick = () => { search.value = ''; draw(); search.focus(); };
    if (rayonSel) rayonSel.onchange = draw;
    draw();
  }

  R.defineScreen('peta', (route, view) => placesScreen('peta', route, view));
  R.defineScreen('kunjungan', (route, view) => placesScreen('kunjungan', route, view));
  R.defineScreen('pelanggan', (route, view) => placesScreen('pelanggan', route, view));

  /* ==========================================================================
     CHAT
     ========================================================================== */
  function chatPhotoSrc(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    let m = s.match(/\/d\/([^/]+)/);
    if (!m) m = s.match(/[?&]id=([^&]+)/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w800';
    return s;
  }
  function chatPhotoText(msg) {
    const m = String(msg || '').match(/^\[FOTO\]\s*(\S+)/i);
    return m ? m[1] : '';
  }
  function dateKey(v) {
    const d = R.parseDateAny(v);
    if (!d) return String(v || '').slice(0, 10);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function chatDayLabel(v) {
    const d = R.parseDateAny(v);
    if (!d) return String(v || '');
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diff = Math.round((today - day) / 86400000);
    if (diff === 0) return 'Hari ini';
    if (diff === 1) return 'Kemarin';
    return R.fmtDate(d, { day: true });
  }
  function chatTime(v) {
    const d = R.parseDateAny(v);
    return d ? R.fmtDate(d, { time: true }) : '';
  }

  R.defineScreen('chat', async function (route, view) {
    const user = S.user;
    const adminKode = CHAT_ADMIN_KODE;
    const isAdmin = norm(user.kode) === norm(adminKode);
    let messages = [];
    let pending = [];
    let selected = null;
    let timer = null;
    let scrollEl = null;
    let status = '';
    let failed = null;
    let signature = '';

    if (R._chatStop) R._chatStop();
    R._chatStop = function () {
      if (timer) { clearInterval(timer); timer = null; }
      R._chatStop = null;
    };
    if (!R._chatWatcher) {
      R._chatWatcher = true;
      window.addEventListener('hashchange', () => {
        if (R._chatStop && R.parseHash().name !== 'chat') R._chatStop();
      });
    }

    function contactName(kode) {
      if (!kode) return 'Admin Support';
      const hit = messages.find((m) => norm(m.from) === norm(kode) && m.name);
      return hit ? hit.name : kode;
    }
    function contactFor(m) {
      return norm(m.from) === norm(adminKode) ? m.to : m.from;
    }
    function threadNow() {
      let base = messages;
      if (isAdmin) {
        base = selected ? messages.filter((m) =>
          (norm(m.from) === norm(adminKode) && norm(m.to) === norm(selected)) ||
          (norm(m.from) === norm(selected) && norm(m.to) === norm(adminKode))) : [];
      }
      const out = base.slice();
      pending.forEach((p) => {
        if (isAdmin && selected && !(norm(p.to) === norm(selected) || norm(p.from) === norm(selected))) return;
        const dup = out.some((m) => norm(m.from) === norm(p.from) && norm(m.to) === norm(p.to) && m.msg === p.msg);
        if (!dup) out.push(p);
      });
      return out.slice().sort((a, b) => {
        const da = R.parseDateAny(a.ts), db = R.parseDateAny(b.ts);
        return (da ? da.getTime() : 0) - (db ? db.getTime() : 0);
      });
    }

    function setHeader() {
      if (isAdmin) {
        if (selected) {
          R.header({
            title: contactName(selected), kicker: 'CHAT ADMIN',
            action: '<button class="pill-btn" id="chatContacts">' + R.icon('users') + 'KONTAK</button>'
          });
          const b = R.$('#chatContacts');
          if (b) b.onclick = () => { selected = null; drawScreen(); };
        } else {
          R.header({ title: 'Chat Admin', kicker: 'PILIH KONTAK' });
        }
      } else {
        R.header({ title: 'Admin Support', kicker: 'ONLINE · PINUS MERAH ABADI' });
      }
    }

    function drawStatus() {
      const el = R.$('#chatStatus', view);
      if (!el) return;
      if (status) {
        el.innerHTML = '<span class="chat-status-line">' + R.esc(status) + '</span>';
      } else if (failed) {
        el.innerHTML = '<button class="chat-status-line fail" id="chatRetry">Gagal terkirim — ketuk untuk coba lagi</button>';
        const b = R.$('#chatRetry', view);
        if (b) b.onclick = retry;
      } else {
        el.innerHTML = '';
      }
    }

    function renderThread(forceScroll) {
      if (!scrollEl) return;
      const thread = threadNow();
      const sig = thread.map((m) => m.ts + m.from + m.msg).join('|');
      if (sig === signature && !forceScroll) return;
      signature = sig;
      const near = scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight < 90;
      if (!thread.length) {
        scrollEl.innerHTML = '<div class="chat-empty">Belum ada pesan.<br>Mulai percakapan dengan admin RAYA.</div>';
        return;
      }
      let lastDate = '';
      let html = '';
      thread.forEach((m) => {
        const dk = dateKey(m.ts);
        if (dk !== lastDate) {
          lastDate = dk;
          html += '<div class="chat-date">' + R.esc(chatDayLabel(m.ts)) + '</div>';
        }
        const mine = norm(m.from) === norm(user.kode);
        const photo = chatPhotoText(m.msg);
        const body = photo
          ? '<a href="' + R.esc(photo) + '" target="_blank" rel="noopener">' +
            '<img class="m-img" src="' + R.esc(chatPhotoSrc(photo)) + '" alt="Foto" loading="lazy" onerror="this.style.display=\'none\'"></a>' +
            '<div class="m-text" style="font-size:8px;margin-top:2px">[Foto]</div>'
          : '<div class="m-text">' + R.esc(m.msg).replace(/\n/g, '<br>') + '</div>';
        html += '<div class="msg ' + (mine ? 'out' : 'in') + '">' + body +
          '<div class="m-meta"><span>' + R.esc(chatTime(m.ts)) + '</span>' +
            (mine ? (m.failed ? '<span style="color:#e5484d">!</span>' : R.iconSvg('check')) : '') +
          '</div></div>';
      });
      scrollEl.innerHTML = html;
      if (forceScroll || near) scrollEl.scrollTop = scrollEl.scrollHeight;
    }

    function renderContacts() {
      const map = new Map();
      messages.forEach((m) => {
        const other = contactFor(m);
        if (!other) return;
        let c = map.get(other);
        if (!c) { c = { kode: other, name: '', last: m, count: 0 }; map.set(other, c); }
        if (norm(m.from) === norm(other) && m.name) c.name = m.name;
        const d1 = R.parseDateAny(c.last.ts), d2 = R.parseDateAny(m.ts);
        if ((d2 ? d2.getTime() : 0) >= (d1 ? d1.getTime() : 0)) c.last = m;
        c.count++;
      });
      const contacts = Array.from(map.values()).sort((a, b) => {
        const da = R.parseDateAny(a.last.ts), db = R.parseDateAny(b.last.ts);
        return (db ? db.getTime() : 0) - (da ? da.getTime() : 0);
      });
      view.innerHTML =
        '<div class="info-strip">' + R.icon('info') + '<span>Pilih percakapan untuk membalas pesan sales. Pesan diperbarui otomatis setiap 15 detik.</span></div>' +
        (contacts.length ? contacts.map((c) => {
          const photo = chatPhotoText(c.last.msg);
          const snippet = photo ? '📷 Foto' : c.last.msg;
          return '<button class="contact-row" data-contact="' + R.esc(c.kode) + '">' +
            '<span class="avatar">' + R.esc(R.initials(c.name || c.kode)) + '</span>' +
            '<span class="cr-main"><b>' + R.esc(c.name || c.kode) + '</b>' +
              '<span>' + R.esc(snippet || '') + '</span></span>' +
            '<span class="cr-right"><time>' + R.esc(chatTime(c.last.ts)) + '</time>' +
              '<i class="cr-count">' + c.count + '</i></span>' +
          '</button>';
        }).join('') : emptyState('chat', 'Belum ada percakapan', 'Pesan dari sales akan muncul di sini.'));

      R.$$('[data-contact]', view).forEach((b) => {
        b.onclick = () => { selected = b.dataset.contact; drawScreen(); };
      });
    }

    function renderChat() {
      setHeader();
      view.innerHTML =
        '<div class="chat-page">' +
          '<div class="chat-status" id="chatStatus"></div>' +
          '<div class="chat-scroll" id="chatScroll"></div>' +
          '<div class="chat-compose">' +
            '<button class="cc-cam" id="chatCam" aria-label="Kirim foto">' + R.icon('camera') + '</button>' +
            '<textarea class="cc-input" id="chatInput" rows="1" placeholder="Ketik pesan…"></textarea>' +
            '<button class="cc-send" id="chatSend" aria-label="Kirim">' + R.icon('send') + '</button>' +
          '</div>' +
        '</div>';
      scrollEl = R.$('#chatScroll', view);
      drawStatus();
      renderThread(true);
      const input = R.$('#chatInput', view);
      const sendBtn = R.$('#chatSend', view);
      const grow = () => {
        if (!input) return;
        input.style.height = 'auto';
        input.style.height = Math.min(90, input.scrollHeight) + 'px';
      };
      if (input) {
        input.addEventListener('input', grow);
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitText(input.value); }
        });
      }
      if (sendBtn) sendBtn.onclick = () => submitText(input ? input.value : '');
      const cam = R.$('#chatCam', view);
      if (cam) cam.onclick = sendPhoto;
      setTimeout(() => { if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight; }, 40);
    }

    function drawScreen() {
      if (isAdmin && !selected) {
        setHeader();
        renderContacts();
      } else {
        renderChat();
      }
    }

    function contactKodeNow() {
      return isAdmin ? selected : adminKode;
    }

    async function submitText(text) {
      const msg = String(text || '').trim();
      if (!msg) return;
      const to = contactKodeNow();
      if (!to) { R.toast('Pilih kontak terlebih dahulu.', 'error'); return; }
      const input = R.$('#chatInput', view);
      if (input) { input.value = ''; input.style.height = 'auto'; }
      failed = null;
      status = 'Mengirim…';
      drawStatus();
      const p = { ts: R.nowStamp(), from: user.kode, to, msg, name: user.nama, pending: true };
      pending.push(p);
      renderThread(true);
      const res = await R.api.chatSend(user.kode, to, msg, user.nama);
      status = '';
      if (res && res.success) {
        p.pending = false;
        await fetchMessages(true);
      } else {
        p.failed = true;
        failed = { type: 'text', text: msg };
        R.toast((res && res.message) || 'Gagal mengirim pesan.', 'error');
      }
      drawStatus();
      renderThread(false);
    }

    async function sendPhoto() {
      const to = contactKodeNow();
      if (!to) { R.toast('Pilih kontak terlebih dahulu.', 'error'); return; }
      const data = await R.pickPhoto({ max: 1000, quality: 0.62 });
      if (!data) return;
      failed = null;
      status = 'Mengunggah foto…';
      drawStatus();
      const url = await R.api.uploadPhoto(data, 'CHAT');
      status = '';
      if (!url) {
        failed = { type: 'photo', data };
        drawStatus();
        R.toast('Gagal mengunggah foto. Pastikan Apps Script sudah mendukung photo_upload.', 'error');
        return;
      }
      await submitText('[FOTO] ' + url);
    }

    async function retry() {
      const f = failed;
      failed = null;
      status = '';
      pending = pending.filter((p) => !p.failed);
      drawStatus();
      if (!f) return;
      if (f.type === 'text') await submitText(f.text);
      else if (f.type === 'photo') {
        status = 'Mengunggah foto…';
        drawStatus();
        const url = await R.api.uploadPhoto(f.data, 'CHAT');
        status = '';
        if (url) await submitText('[FOTO] ' + url);
        else { failed = f; drawStatus(); }
      }
    }

    async function fetchMessages(forceScroll) {
      if (!S.user) return;
      const rows = await R.api.chatFetch(user.kode);
      const list = Array.isArray(rows) ? rows : [];
      messages = list.map((r) => ({
        ts: String(r[0] || ''),
        from: String(r[1] || '').trim(),
        to: String(r[2] || '').trim(),
        msg: String(r[3] || ''),
        name: String(r[4] || '').trim()
      })).filter((m) => m.from || m.to);
      renderThread(!!forceScroll);
      if (isAdmin && !selected) drawScreen();
    }

    drawScreen();
    await fetchMessages(true);
    timer = setInterval(async () => {
      if (!S.user || R.parseHash().name !== 'chat') { if (R._chatStop) R._chatStop(); return; }
      try { await fetchMessages(false); } catch (e) {}
    }, 15000);
  });

  /* ==========================================================================
     PROFILE
     ========================================================================== */
  function permChip() {
    if (!window.Notification) return { label: 'TIDAK DIDUKUNG', cls: 'warn', granted: false };
    const p = Notification.permission;
    if (p === 'granted') return { label: 'NOTIFIKASI AKTIF', cls: 'green', granted: true };
    if (p === 'denied') return { label: 'IZIN DITOLAK', cls: 'red', granted: false };
    return { label: 'IZIN BELUM AKTIF', cls: 'gold', granted: false };
  }

  R.defineScreen('profile', async function (route, view) {
    const user = S.user;
    R.header({ title: 'Profil Saya', kicker: 'AKUN & PREFERENSI' });
    if (R.notify) R.notify.load();
    const localPhoto = R.store.get('foto.' + user.kode, '');
    const photo = (R.photoFor ? R.photoFor(user) : (localPhoto || user.foto || ''));
    const unread = R.notify ? R.notify.unread : 0;
    const perm = permChip();
    const triggers = R.notify ? R.notify.nextTriggers() : [];
    const voiceOn = R.notify ? R.notify.voiceOn() : true;

    const avatar = photo
      ? '<img src="' + R.esc(photo) + '" alt="" onerror="this.style.display=\'none\';this.parentNode.classList.add(\'no-photo\')">'
      : '<span class="pa-fallback">' + R.esc(R.initials(user.nama)) + '</span>';

    view.innerHTML =
      '<div class="profile-hero">' +
        '<button class="profile-avatar" id="profPhoto" aria-label="Ganti foto profil">' + avatar +
          '<span class="pa-cam">' + R.icon('camera') + '</span></button>' +
        '<h2>' + R.esc(user.nama) + '</h2>' +
        '<div class="ph-sub">' + R.esc(user.kode) + ' · ' + R.esc(user.level || 'SALES') + '</div>' +
        '<div class="ph-chips">' +
          '<span class="chip">' + R.esc(R.normDepo(user.depo) || '-') + '</span>' +
          (user.isAss ? '<span class="chip gold">ASS / SPV</span>' : '<span class="chip">SALES</span>') +
          (user.wa ? '<span class="chip green">WHATSAPP</span>' : '') +
        '</div>' +
        (localPhoto ? '<button class="ph-reset" id="profPhotoReset">Hapus foto lokal</button>' : '') +
      '</div>' +
      '<div class="section-label" style="margin-bottom:8px">Informasi Akun</div>' +
      '<div class="detail-rows profile-info">' +
        '<div class="detail-row"><span class="dk">Nama Sales</span><span class="dv">' + R.esc(user.nama) + '</span></div>' +
        '<div class="detail-row"><span class="dk">Kode Sales</span><span class="dv">' + R.esc(user.kode) + '</span></div>' +
        '<div class="detail-row"><span class="dk">Depo</span><span class="dv">' + R.esc(user.depo || '-') + '</span></div>' +
        '<div class="detail-row"><span class="dk">Level</span><span class="dv">' + R.esc(user.level || '-') + '</span></div>' +
        '<div class="detail-row"><span class="dk">WhatsApp</span><span class="dv">' + R.esc(user.wa || '-') + '</span></div>' +
      '</div>' +
      '<div class="section-label" style="margin:14px 0 8px">Pengingat Omset Siang</div>' +
      '<div class="profile-card">' +
        '<div class="pc-head"><span class="pc-ic">' + R.icon('bell') + '</span>' +
          '<div><b>Notifikasi + Suara</b><p>Setiap jam 13.00 dan 14.00, Senin–Sabtu, selama RAYA terbuka.</p></div></div>' +
        '<div class="rem-list">' +
          triggers.map((t) => '<div class="rem-line"><i></i><span>' + R.esc(t.label) + '</span></div>').join('') +
        '</div>' +
        '<label class="pe-toggle voice-toggle"><input type="checkbox" id="profVoice" ' + (voiceOn ? 'checked' : '') + '>' +
          '<span class="pe-switch"></span><span><b>Suara pengingat</b><i>Bacakan omset siang dengan TTS</i></span></label>' +
        '<div class="perm-row">' +
          '<span class="chip ' + perm.cls + '">' + R.esc(perm.label) + '</span>' +
          '<button class="btn btn-ghost btn-sm" id="profPerm"' + (perm.granted ? ' disabled' : '') + '>' +
            (perm.granted ? 'AKTIF' : 'IZINKAN') + '</button>' +
        '</div>' +
        '<button class="btn btn-primary btn-block mt10" id="profTest" style="height:42px">' + R.icon('bolt') + 'TES NOTIFIKASI</button>' +
        '<div class="tiny muted center mt6" id="profTestMsg"></div>' +
      '</div>' +
      '<div class="section-label" style="margin:14px 0 8px">Menu</div>' +
      '<div class="profile-menu">' +
        '<button class="profile-item" data-nav="chat">' +
          '<span class="pi-ic">' + R.icon('chat') + '</span>' +
          '<span class="pi-main"><b>Chat Admin</b><span>Tanya admin langsung dari RAYA</span></span>' +
          R.iconSvg('chevron', 'pi-chev') + '</button>' +
        '<button class="profile-item" data-nav="notifications">' +
          '<span class="pi-ic">' + R.icon('bell') + '</span>' +
          '<span class="pi-main"><b>Notifikasi</b><span>' + (unread ? unread + ' belum dibaca' : 'Pusat pemberitahuan') + '</span></span>' +
          (unread ? '<i class="menu-count">' + unread + '</i>' : R.iconSvg('chevron', 'pi-chev')) + '</button>' +
        '<button class="profile-item" id="profWa">' +
          '<span class="pi-ic">' + R.icon('whatsapp') + '</span>' +
          '<span class="pi-main"><b>Bantuan Admin (WA)</b><span>Chat langsung via WhatsApp</span></span>' +
          R.iconSvg('chevron', 'pi-chev') + '</button>' +
        '<button class="profile-item" data-nav="panduan">' +
          '<span class="pi-ic">' + R.icon('guide') + '</span>' +
          '<span class="pi-main"><b>Panduan Penggunaan</b><span>Pelajari cara memakai RAYA</span></span>' +
          R.iconSvg('chevron', 'pi-chev') + '</button>' +
        '<button class="profile-item" data-nav="tentang">' +
          '<span class="pi-ic">' + R.icon('info') + '</span>' +
          '<span class="pi-main"><b>Tentang Aplikasi</b><span>RAYA versi 3.0.1</span></span>' +
          R.iconSvg('chevron', 'pi-chev') + '</button>' +
      '</div>' +
      '<button class="btn btn-danger btn-block" id="profLogout" style="height:50px;margin-top:2px">' +
        R.icon('logout') + 'KELUAR DARI RAYA</button>' +
      '<div class="profile-version">RAYA v3.0.1 (Stable Build · Web)<br>Heroes Medan Raya</div>';

    R.$('#profPhoto').onclick = async () => {
      const data = await R.pickPhoto({ max: 512, quality: 0.72 });
      if (!data) return;
      R.store.set('foto.' + user.kode, data);
      R.toast('Foto profil diperbarui.');
      R.render();
    };
    const reset = R.$('#profPhotoReset');
    if (reset) reset.onclick = async () => {
      const yes = await R.confirm({ title: 'Hapus foto lokal?', message: 'Foto akan kembali ke foto profil dari server.', yes: 'Hapus', danger: true });
      if (!yes) return;
      R.store.del('foto.' + user.kode);
      R.toast('Foto lokal dihapus.', 'gold');
      R.render();
    };

    R.$('#profWa').onclick = () => {
      window.open('https://wa.me/62895320670742?text=' + encodeURIComponent('Halo Admin, saya butuh bantuan terkait aplikasi RAYA.'), '_blank');
    };
    R.$('#profPerm').onclick = async () => {
      if (!R.notify) return;
      const res = await R.notify.askPermission();
      R.toast(res.message, res.ok ? '' : 'error');
      R.render();
    };
    const profVoice = R.$('#profVoice');
    if (profVoice) profVoice.onchange = () => {
      if (R.notify) R.notify.setVoice(profVoice.checked);
      R.toast(profVoice.checked ? 'Suara pengingat diaktifkan.' : 'Suara pengingat dimatikan.', 'gold');
    };
    R.$('#profTest').onclick = async () => {
      if (!R.notify) return;
      const btn = R.$('#profTest');
      const msg = R.$('#profTestMsg');
      btn.disabled = true;
      btn.textContent = 'MENYIAPKAN…';
      const text = await R.notify.testOmset();
      msg.textContent = text;
      btn.disabled = false;
      btn.innerHTML = R.icon('bolt') + 'TES NOTIFIKASI';
    };
    R.$('#profLogout').onclick = () => R.logout();
  });

  /* ==========================================================================
     PANDUAN
     ========================================================================== */
  R.defineScreen('panduan', async function (route, view) {
    R.header({ title: 'Panduan Pengguna', kicker: 'BANTUAN' });
    const guides = [
      { icon: 'key', title: 'Cara Login', desc: 'Pilih tab Sales atau ASS/SPV sesuai jabatan Anda. Masukkan Kode Sales sebagai username dan password Anda.', route: '' },
      { icon: 'place', title: 'Jadwal Kunjungan', desc: 'Buka menu Kunjungan untuk melihat toko yang harus dikunjungi hari ini sesuai Rayon dan Cycle.', route: 'kunjungan' },
      { icon: 'calc', title: 'Cek Omset Toko', desc: 'Gunakan menu Cek Omset di Pengajuan untuk melihat target dan realisasi toko secara instan.', route: 'cekomset' },
      { icon: 'addHome', title: 'Pengajuan NOO', desc: 'Pastikan GPS aktif saat mendaftarkan toko baru. Lampirkan Foto Depan, Dalam, dan KTP dengan jelas.', route: 'pengajuan/noo-form' },
      { icon: 'box', title: 'Pengajuan BS & CN', desc: 'Gunakan kalender mini untuk memilih tanggal kadaluarsa produk. Revisi dapat dilakukan di menu Rekap.', route: 'pengajuan/bs-form' },
      { icon: 'barChart', title: 'Menu ROA', desc: 'Pantau toko yang belum belanja (Absolut 0) dan pastikan stok produk Tigtok memenuhi standar minimal.', route: 'roa' },
      { icon: 'history', title: 'Cek History Toko', desc: 'Lihat riwayat belanja 12 bulan. Pilih saran toko/barang agar kode dan nama terisi otomatis.', route: 'history' },
      { icon: 'bell', title: 'Pengingat & Validasi', desc: 'Aktifkan izin notifikasi di Profil. RAYA mengingatkan omset siang pukul 13.00 & 14.00 dan menampilkan pesan saat pengajuan divalidasi.', route: 'profile' }
    ];
    view.innerHTML =
      toolHero('guide', 'BANTUAN', 'Panduan Pengguna', 'Langkah cepat menggunakan fitur utama RAYA.') +
      '<div class="guide-list">' +
        guides.map((g, i) => {
          const inner =
            '<span class="gc-ic">' + R.icon(g.icon) + '</span>' +
            '<span class="gc-main"><b><i>' + (i + 1) + '</i>' + R.esc(g.title) + '</b><p>' + R.esc(g.desc) + '</p></span>' +
            (g.route ? R.iconSvg('chevron', 'gc-chev') : '');
          return g.route
            ? '<button class="guide-card" data-nav="' + g.route + '">' + inner + '</button>'
            : '<div class="guide-card">' + inner + '</div>';
        }).join('') +
      '</div>' +
      '<div class="info-strip">' + R.icon('info') +
        '<span>Butuh bantuan lain? Buka <b>Chat Admin</b> dari ikon chat di Beranda atau menu Profil.</span></div>';
  });

  /* ==========================================================================
     TENTANG
     ========================================================================== */
  R.defineScreen('tentang', async function (route, view) {
    R.header({ title: 'Tentang Aplikasi', kicker: 'INFORMASI' });
    view.innerHTML =
      '<div class="about-hero">' +
        '<img src="assets/raya-logo.webp" alt="Logo RAYA" onerror="this.style.display=\'none\'">' +
        '<h1>RAYA</h1>' +
        '<p>Retail Application for Yield and Achievement</p>' +
        '<div class="ph-chips"><span class="chip">v3.0.1</span><span class="chip gold">HEROES MEDAN RAYA</span></div>' +
      '</div>' +
      '<div class="profile-card">' +
        '<span class="about-k">DESKRIPSI</span>' +
        '<p>RAYA adalah asisten digital pintar bagi tim penjualan Pinus Merah Abadi (PMA) Cabang Medan Raya. Aplikasi ini dirancang untuk mempermudah monitoring target, pelaporan data harian, hingga efisiensi pendaftaran outlet baru di lapangan.</p>' +
      '</div>' +
      '<div class="about-dev">Dikembangkan dengan sepenuh hati oleh<br><b>@teguh_prihatin</b></div>' +
      '<div class="about-version">Versi 3.0.1 (Stable Build · Web)<br>© ' + new Date().getFullYear() + ' RAYA — Heroes Medan Raya</div>';
  });

  /* ==========================================================================
     NOTIFIKASI
     ========================================================================== */
  R.defineScreen('notifications', async function (route, view) {
    R.header({ title: 'Notifikasi', kicker: 'PUSAT PEMBERITAHUAN' });
    if (R.notify) {
      R.notify.load();
      try { R.notify.pollValidations(); } catch (e) {}
    }
    const items = R.notify ? R.notify.items.slice() : [];
    const perm = permChip();
    const triggers = R.notify ? R.notify.nextTriggers() : [];

    view.innerHTML =
      toolHero('bell', 'PUSAT PEMBERITAHUAN', 'Notifikasi RAYA',
        'Validasi pengajuan dan pengingat omset siang.', [['BELUM DIBACA', String(items.filter((i) => !i.read).length)], ['TOTAL', String(items.length)]]) +
      '<div class="notif-tools">' +
        '<button class="btn btn-ghost btn-sm" id="ntPerm"' + (perm.granted ? ' disabled' : '') + '>' +
          R.icon('bell') + R.esc(perm.granted ? 'NOTIF AKTIF' : perm.label) + '</button>' +
        '<button class="btn btn-primary btn-sm" id="ntTest">' + R.icon('bolt') + 'TES OMSET</button>' +
      '</div>' +
      '<div class="tiny muted center mb10" id="ntMsg">' +
        (triggers.length ? 'Pengingat berikutnya: ' + R.esc(triggers[0].label) : 'Pengingat omset siang aktif Senin–Sabtu.') +
      '</div>' +
      (items.length ? items.map((it) => {
        const icon = it.type === 'omset' ? 'wallet' : it.type === 'valid' ? 'checkCircle' : 'bell';
        const tone = it.type === 'omset' ? 'gold' : it.type === 'valid' ? 'green' : '';
        return '<button class="notif-row' + (it.read ? '' : ' is-unread') + '"' +
          (it.route ? ' data-route="' + R.esc(it.route) + '"' : ' disabled') + '>' +
          '<span class="nr-ic ' + tone + '">' + R.icon(icon) + '</span>' +
          '<span class="nr-main"><h4>' + R.esc(it.title || 'Notifikasi') + '</h4>' +
            '<p>' + R.esc(it.message || '') + '</p>' +
            '<time>' + R.esc(R.timeAgo(it.at)) + '</time></span>' +
          (it.read ? '' : '<i class="nr-dot"></i>') +
        '</button>';
      }).join('') : emptyState('bell', 'Belum ada notifikasi',
        'Notifikasi validasi pengajuan dan pengingat omset akan muncul di sini.'));

    R.$$('[data-route]', view).forEach((b) => {
      b.onclick = () => R.nav(b.dataset.route);
    });
    R.$('#ntPerm').onclick = async () => {
      if (!R.notify) return;
      const res = await R.notify.askPermission();
      R.$('#ntMsg').textContent = res.message;
      R.render();
    };
    R.$('#ntTest').onclick = async () => {
      if (!R.notify) return;
      const btn = R.$('#ntTest');
      btn.disabled = true;
      const text = await R.notify.testOmset();
      R.$('#ntMsg').textContent = text;
      btn.disabled = false;
    };
    setTimeout(() => { if (R.notify) R.notify.markAllRead(); }, 900);
  });
})();
