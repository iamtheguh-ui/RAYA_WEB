/* ==========================================================================
   RAYA Web — Pengajuan (NOO, BS/CN, Inactive, Absensi)
   ========================================================================== */
(function () {
  'use strict';
  const R = window.RAYA;
  const S = R.state;
  const D = R.data;

  const KIND_META = {
    noo: {
      title: 'NOO', kicker: 'PENGAJUAN', routes: 'pengajuan/noo',
      icon: 'addHome', desc: 'New Outlet Opening', gid: () => R.API.NOO_GID, parse: D.parseNoo,
      form: 'noo-form'
    },
    bs: {
      title: 'BS / CN', kicker: 'PENGAJUAN', routes: 'pengajuan/bs',
      icon: 'box', desc: 'Barang rusak & credit note', gid: () => R.API.BS_GID, parse: D.parseBs,
      form: 'bs-form'
    },
    inactive: {
      title: 'Inactive', kicker: 'PENGAJUAN', routes: 'pengajuan/inactive',
      icon: 'personOff', desc: 'Toko tidak aktif', gid: () => R.API.INACTIVE_GID, parse: D.parseInactive,
      form: 'inactive-form'
    },
    absensi: {
      title: 'Absensi', kicker: 'PENGAJUAN', routes: 'pengajuan/absensi',
      icon: 'eventBusy', desc: 'Izin & keterangan harian', gid: () => R.API.ABSENSI_GID, parse: D.parseAbsensi,
      form: 'absensi-form'
    }
  };
  R.PENGAJUAN_KINDS = KIND_META;

  const cache = {};
  async function loadKind(kind, force) {
    if (cache[kind] && !force && Date.now() - cache[kind].at < 25000) return cache[kind].items;
    const meta = KIND_META[kind];
    const rows = await D.fetchPengajuanRows(meta.gid());
    const items = meta.parse(rows, S.user);
    cache[kind] = { at: Date.now(), items };
    return items;
  }
  R.loadPengajuan = loadKind;

  function invalidate(kind) { if (kind) delete cache[kind]; else Object.keys(cache).forEach((k) => delete cache[k]); }

  function statusKind(s) {
    const v = String(s || '').toUpperCase();
    if (v.includes('TIDAK') || v.includes('TOLAK') || v.includes('REJECT')) return 'reject';
    if (v.includes('VALID') || v.includes('APPROVE') || v.includes('SETUJU')) return 'valid';
    return 'pending';
  }

  /* ==========================================================================
     HUB
     ========================================================================== */
  R.defineScreen('pengajuan', async function (route, view) {
    const user = S.user;
    R.header({ title: 'Pengajuan', kicker: 'LAYANAN OPERASIONAL' });
    const tiles = [
      { kind: 'noo', route: 'pengajuan/noo', icon: 'addHome', title: 'NOO', sub: 'New Outlet Opening', color: '#0f766e', soft: '#e6f6f1' },
      { kind: 'bs', route: 'pengajuan/bs', icon: 'box', title: 'BS & CN', sub: 'Barang rusak / retur', color: '#d95f3e', soft: '#ffeee9' },
      { kind: 'inactive', route: 'pengajuan/inactive', icon: 'personOff', title: 'Inactive', sub: 'Toko tidak aktif', color: '#7c6cf6', soft: '#efecfe' },
      { kind: 'absensi', route: 'pengajuan/absensi', icon: 'eventBusy', title: 'Absensi', sub: 'Izin & cuti', color: '#b07a12', soft: '#fdf3dd' },
      { kind: 'cek', route: 'cekomset', icon: 'wallet', title: 'Cek Omset', sub: 'Omset per toko', color: '#0f9a70', soft: '#e3f8f0' },
      { kind: 'history', route: 'history', icon: 'history', title: 'History Toko', sub: 'Riwayat 12 bulan', color: '#1f7fa8', soft: '#e7f6fc' },
      { kind: 'peta', route: 'peta', icon: 'map', title: 'Peta Toko', sub: 'Lokasi outlet', color: '#0e5745', soft: '#e8f4ef' }
    ];

    view.innerHTML =
      '<div class="info-strip">' + R.icon('info') +
        '<span>Semua pengajuan diproses oleh ASS / Supervisor depo. Status dapat dipantau langsung di halaman rekap.</span></div>' +
      '<div class="section-label" style="margin-bottom:10px">Form Pengajuan</div>' +
      '<div class="menu-grid" style="margin-bottom:16px">' +
        tiles.slice(0, 4).map((t) =>
          '<button class="menu-tile" data-nav="' + t.route + '" style="--tile:' + t.color + ';--tile-soft:' + t.soft + '">' +
            '<span class="tile-ic">' + R.icon(t.icon) + '</span>' +
            '<span><span class="tile-t">' + t.title + '</span><br><span class="tile-s">' + t.sub + '</span></span>' +
            '<span class="tile-badge hidden" data-count="' + t.kind + '"></span>' +
          '</button>').join('') +
      '</div>' +
      '<div class="section-label" style="margin-bottom:10px">Alat Bantu</div>' +
      '<div class="card card-flush" style="padding:4px 12px">' +
        tiles.slice(4).map((t) =>
          '<button class="profile-item" data-nav="' + t.route + '" style="padding-left:0;padding-right:0">' +
            '<span class="pi-ic" style="background:' + t.soft + '">' + R.icon(t.icon).replace('fill="', 'fill="' + t.color + '" data-x="') + '</span>' +
            '<span class="pi-main"><b>' + t.title + '</b><span>' + t.sub + '</span></span>' +
            R.iconSvg('chevron', 'pi-chev') +
          '</button>').join('') +
      '</div>' +
      '<div class="section">' +
        '<div class="section-head"><h2><span class="bar"></span>Ringkasan Pengajuan</h2></div>' +
        '<div id="hubSummary"><div class="card"><div class="skeleton sk-line w60"></div><div class="skeleton sk-line w40"></div><div class="skeleton sk-line" style="width:80%"></div></div></div>' +
      '</div>';

    const iconStyle = R.$$('.pi-ic svg', view);
    iconStyle.forEach((svg, i) => { svg.style.fill = tiles.slice(4)[i] ? tiles.slice(4)[i].color : '#0f766e'; });

    // load counts
    try {
      const results = await Promise.allSettled(Object.keys(KIND_META).map((k) => loadKind(k, true)));
      const summary = {};
      let totalPending = 0, totalValid = 0, totalAll = 0;
      Object.keys(KIND_META).forEach((k, i) => {
        const items = results[i].status === 'fulfilled' ? results[i].value : [];
        const pending = items.filter((x) => statusKind(x.status) === 'pending').length;
        const valid = items.filter((x) => statusKind(x.status) === 'valid').length;
        summary[k] = { all: items.length, pending, valid };
        totalPending += pending; totalValid += valid; totalAll += items.length;
        const badge = R.$('[data-count="' + k + '"]', view);
        if (badge && pending > 0) { badge.textContent = pending; badge.classList.remove('hidden'); }
      });
      R.pengajuanCounts = summary;
      const box = R.$('#hubSummary', view);
      if (box) {
        box.innerHTML =
          '<div class="stat-row" style="margin-bottom:10px">' +
            '<div class="stat-box green"><span class="sb-k">TOTAL</span><span class="sb-v">' + totalAll + '</span><span class="sb-s">pengajuan</span></div>' +
            '<div class="stat-box gold"><span class="sb-k">PENDING</span><span class="sb-v">' + totalPending + '</span><span class="sb-s">menunggu</span></div>' +
            '<div class="stat-box"><span class="sb-k">VALID</span><span class="sb-v">' + totalValid + '</span><span class="sb-s">disetujui</span></div>' +
          '</div>' +
          '<div class="card card-flush" style="padding:2px 12px">' +
            Object.keys(KIND_META).map((k) => {
              const m = KIND_META[k], s = summary[k];
              return '<div class="list-row"><span class="avatar sm" style="background:' + (k === 'noo' ? '#e6f6f1' : k === 'bs' ? '#ffeee9' : k === 'inactive' ? '#efecfe' : '#fdf3dd') + '">' + R.icon(m.icon) + '</span>' +
                '<div class="lr-main"><div class="lr-title">' + m.title + '</div><div class="lr-sub">' + m.desc + '</div></div>' +
                '<div class="lr-value"><b>' + s.all + '</b><span>' + s.pending + ' pending</span></div></div>';
            }).join('') +
          '</div>';
      }
    } catch (e) {
      const box = R.$('#hubSummary', view);
      if (box) box.innerHTML = '<div class="info-banner red">' + R.icon('alert') + '<span>Gagal memuat ringkasan. Periksa koneksi internet.</span></div>';
    }
  });

  /* ==========================================================================
     REKAP — shared shell
     ========================================================================== */
  function statBoxes(items) {
    const pending = items.filter((i) => statusKind(i.status) === 'pending').length;
    const valid = items.filter((i) => statusKind(i.status) === 'valid').length;
    const rejected = items.filter((i) => statusKind(i.status) === 'reject').length;
    return '<div class="stat-row">' +
      '<div class="stat-box"><span class="sb-k">TOTAL</span><span class="sb-v">' + items.length + '</span><span class="sb-s">pengajuan</span></div>' +
      '<div class="stat-box gold"><span class="sb-k">PENDING</span><span class="sb-v">' + pending + '</span><span class="sb-s">menunggu</span></div>' +
      '<div class="stat-box green"><span class="sb-k">VALID</span><span class="sb-v">' + valid + '</span><span class="sb-s">disetujui</span></div>' +
      '</div>' +
      (rejected ? '<div class="info-strip" style="margin-top:-4px">' + R.icon('alert') + '<span>' + rejected + ' pengajuan ditolak. Periksa catatan validator sebelum mengajukan ulang.</span></div>' : '');
  }

  function emptyState(icon, title, msg) {
    return '<div class="empty-state"><div class="es-ic">' + R.icon(icon) + '</div><h4>' + R.esc(title) +
      '</h4><p>' + R.esc(msg) + '</p></div>';
  }

  async function renderRekap(kind, route, view) {
    const user = S.user;
    const meta = KIND_META[kind];
    R.header({ title: meta.title, kicker: 'REKAP PENGAJUAN', action: '<button class="pill-btn" id="rekRefresh">' + R.icon('refresh') + 'REFRESH</button>' });
    view.innerHTML = '<div class="skeleton sk-card" style="height:62px"></div><div class="skeleton sk-card" style="height:150px"></div><div class="skeleton sk-card" style="height:150px"></div>';

    let items;
    try {
      items = await loadKind(kind, true);
    } catch (e) {
      view.innerHTML = '<div class="info-banner red">' + R.icon('alert') + '<span>Gagal memuat data pengajuan: ' + R.esc(e.message) + '</span></div>' +
        '<button class="btn btn-ghost btn-block mt14" id="rekRetry">Coba lagi</button>';
      const b = R.$('#rekRetry', view); if (b) b.onclick = () => R.render();
      return;
    }

    let filter = 'all';
    let query = '';

    function filtered() {
      return items.filter((it) => {
        if (filter !== 'all' && statusKind(it.status) !== filter) return false;
        if (!query) return true;
        const hay = JSON.stringify(it).toLowerCase();
        return hay.includes(query.toLowerCase());
      });
    }

    function draw() {
      const list = filtered();
      view.innerHTML =
        statBoxes(items) +
        '<div class="seg-tabs" id="rekTabs">' +
          [['all', 'SEMUA', items.length], ['pending', 'PENDING', items.filter((i) => statusKind(i.status) === 'pending').length],
           ['valid', 'VALID', items.filter((i) => statusKind(i.status) === 'valid').length],
           ['reject', 'DITOLAK', items.filter((i) => statusKind(i.status) === 'reject').length]]
            .map(([k, label, n]) => '<button class="' + (filter === k ? 'on' : '') + '" data-filter="' + k + '">' + label + '<span class="cnt">' + n + '</span></button>').join('') +
        '</div>' +
        '<div class="search-box">' + R.icon('search', 'sb-ic') +
          '<input id="rekSearch" placeholder="Cari toko, sales, atau status…" value="' + R.esc(query) + '">' +
          (query ? '<button class="sb-clear" id="rekClear">' + R.icon('x') + '</button>' : '') +
        '</div>' +
        '<div id="rekapList">' + (list.length ? list.map((it) => cardFor(kind, it)).join('') : emptyState(meta.icon, 'Belum ada data', query || filter !== 'all' ? 'Tidak ada pengajuan yang cocok dengan filter.' : 'Pengajuan baru akan muncul di sini setelah dikirim.')) + '</div>' +
        (user.isManager || user.isAss || user.isSpv ? '<div class="pull-hint">' + R.icon('info') + 'Anda dapat memvalidasi pengajuan tim di depo ini.</div>' : '') +
        '<div style="height:12px"></div>' +
        '<button class="fab" id="rekAdd" aria-label="Tambah pengajuan">' + R.icon('plus') + '</button>';

      R.$$('#rekTabs button', view).forEach((b) => {
        b.onclick = () => { filter = b.dataset.filter; draw(); };
      });
      const search = R.$('#rekSearch', view);
      if (search) {
        search.oninput = R.debounce(() => { query = search.value; draw(); }, 220);
      }
      const clear = R.$('#rekClear', view);
      if (clear) clear.onclick = () => { query = ''; draw(); };
      R.$('#rekAdd', view).onclick = () => R.nav(meta.form);
      const refresh = R.$('#rekRefresh');
      if (refresh) refresh.onclick = () => R.render();

      bindCards(kind, view, items, draw);
    }
    draw();
  }

  function mapThumb(gps, name) {
    const p = R.gpsOf(gps);
    if (!p) return '<div class="map-thumb no-gps">' + R.icon('map') + '<span>GPS belum ada</span></div>';
    return '<div class="map-thumb" data-open-map="' + p.lat + ',' + p.lon + '" data-map-name="' + R.esc(name) + '">' +
      '<img src="' + R.mapUrl(p.lat, p.lon, 260, 220) + '" alt="Peta ' + R.esc(name) + '" loading="lazy" onerror="this.style.display=\'none\'">' +
      '<span class="pin"></span><span class="zoom">LIHAT MAP</span></div>';
  }

  function cardFor(kind, it) {
    if (kind === 'noo') {
      return '<div class="rekap-card">' +
        '<div class="noo-top">' +
          '<div class="rekap-title">' +
            '<div class="row gap6" style="margin-bottom:3px">' + R.statusChip(it.status) + '<span class="tiny muted">' + R.esc(R.fmtDate(it.waktu, { short: true })) + '</span></div>' +
            '<h4>' + R.esc(it.namaToko || '(Tanpa nama toko)') + '</h4>' +
            '<p>' + R.icon('user') + R.esc(it.pemilik || '-') + ' · ' + R.esc(it.namaSales || '-') + '</p>' +
            '<div class="rekap-meta">' +
              '<span class="chip dark">' + R.esc(it.typeOutlet || 'TYPE') + '</span>' +
              (it.rayon ? '<span class="chip">' + R.esc(it.rayon) + '</span>' : '') +
              (it.cycle ? '<span class="chip">' + R.esc(it.cycle) + '</span>' : '') +
            '</div>' +
          '</div>' +
          mapThumb(it.gps, it.namaToko) +
        '</div>' +
        '<div class="rekap-body">' +
          '<div class="tiny muted" style="display:flex;gap:5px;align-items:flex-start">' + R.icon('location') + '<span>' + R.esc([it.alamat, it.kelurahan, it.kecamatan, it.kabupaten].filter(Boolean).join(', ') || 'Alamat belum diisi') + '</span></div>' +
        '</div>' +
        actionsFor(kind, it) +
      '</div>';
    }
    if (kind === 'bs') {
      return '<div class="rekap-card">' +
        '<div class="rekap-head">' +
          '<span class="avatar ' + (String(it.jenis).toUpperCase() === 'BS' ? 'gold' : '') + '">' + R.icon('box') + '</span>' +
          '<div class="rekap-title"><div class="row gap6" style="margin-bottom:2px">' + R.statusChip(it.status) +
            '<span class="chip ' + (String(it.jenis).toUpperCase() === 'BS' ? 'gold' : 'blue') + '">' + R.esc(it.jenis || 'CN') + '</span></div>' +
            '<h4>' + R.esc(it.namaToko || it.kodeToko) + '</h4>' +
            '<p>' + R.icon('calendar') + R.esc(R.fmtDate(it.tanggal)) + ' · ' + R.esc(it.namaSales || '-') + '</p></div>' +
        '</div>' +
        '<div class="rekap-body">' +
          '<div class="detail-rows" style="border-radius:10px">' +
            '<div class="detail-row"><span class="dk">Barang</span><span class="dv">' + R.esc(it.namaBarang || it.kodeBarang) + '</span></div>' +
            '<div class="detail-row"><span class="dk">Qty / Value</span><span class="dv">' + R.fmtNum(it.qty) + ' pcs · ' + R.rp(it.valueRetur) + '</span></div>' +
            '<div class="detail-row"><span class="dk">Issue</span><span class="dv">' + R.esc(it.issue || '-') + '</span></div>' +
          '</div>' +
        '</div>' +
        actionsFor(kind, it) +
      '</div>';
    }
    if (kind === 'inactive') {
      return '<div class="rekap-card">' +
        '<div class="noo-top">' +
          '<div class="rekap-title">' +
            '<div class="row gap6" style="margin-bottom:3px">' + R.statusChip(it.status) + '<span class="tiny muted">' + R.esc(R.fmtDate(it.waktu, { short: true })) + '</span></div>' +
            '<h4>' + R.esc(it.namaToko || it.kodeToko) + '</h4>' +
            '<p>' + R.icon('user') + R.esc(it.namaSales || '-') + ' · ' + R.esc(it.kodeToko) + '</p>' +
            '<p style="margin-top:4px;color:var(--ink-soft)">' + R.icon('alert') + R.esc(it.alasan || '-') + '</p>' +
          '</div>' +
          mapThumb(it.gps, it.namaToko) +
        '</div>' +
        actionsFor(kind, it) +
      '</div>';
    }
    return '<div class="rekap-card">' +
      '<div class="rekap-head">' +
        '<span class="avatar gold">' + R.icon('calendar') + '</span>' +
        '<div class="rekap-title">' +
          '<div class="row gap6" style="margin-bottom:2px">' + R.statusChip(it.status) +
            '<span class="chip warn">' + R.esc(it.izin || 'IZIN') + '</span></div>' +
          '<h4>' + R.esc(it.namaSales || it.kodeSales) + '</h4>' +
          '<p>' + R.icon('calendar') + R.esc(R.fmtDate(it.tanggal)) + ' · ' + R.esc(R.normDepo(it.area) || '-') + '</p>' +
        '</div>' +
      '</div>' +
      (it.keterangan ? '<div class="rekap-body"><div class="tiny muted">' + R.esc(it.keterangan) + '</div></div>' : '') +
      actionsFor(kind, it) +
    '</div>';
  }

  function actionsFor(kind, it) {
    const user = S.user;
    const st = statusKind(it.status);
    const canValid = (user.isAss || user.isSpv || user.isManager) && st === 'pending';
    const own = String(it.kodeSales || '').trim() === String(user.kode).trim();
    return '<div class="rekap-actions">' +
      '<button class="mini-btn" data-detail="' + it.rowNumber + '">' + R.icon('info') + 'Detail</button>' +
      (canValid ? '<button class="mini-btn green" data-valid="' + it.rowNumber + '">' + R.icon('check') + 'Validasi</button>' +
        '<button class="mini-btn red" data-reject="' + it.rowNumber + '">' + R.icon('x') + 'Tolak</button>'
        : (own || user.isManager) && st !== 'valid' ? '<button class="mini-btn gold" data-edit="' + it.rowNumber + '">' + R.icon('edit') + 'Revisi</button>' : '') +
      '</div>';
  }

  function bindCards(kind, view, items, redraw) {
    const meta = KIND_META[kind];
    R.$$('[data-open-map]', view).forEach((el) => {
      el.onclick = () => {
        const [lat, lon] = el.dataset.openMap.split(',');
        window.open('https://www.google.com/maps/search/?api=1&query=' + lat + ',' + lon, '_blank');
      };
    });
    R.$$('[data-detail]', view).forEach((el) => {
      el.onclick = () => openDetail(kind, items.find((x) => String(x.rowNumber) === el.dataset.detail));
    });
    R.$$('[data-edit]', view).forEach((el) => {
      el.onclick = () => R.nav(meta.form + '/' + el.dataset.edit);
    });
    R.$$('[data-valid]', view).forEach((el) => {
      el.onclick = () => doValidate(kind, items.find((x) => String(x.rowNumber) === el.dataset.valid), 'TERVALIDASI', redraw);
    });
    R.$$('[data-reject]', view).forEach((el) => {
      el.onclick = () => doValidate(kind, items.find((x) => String(x.rowNumber) === el.dataset.reject), 'DITOLAK', redraw);
    });
  }

  async function doValidate(kind, item, status, redraw) {
    if (!item) return;
    const ok = await R.confirm({
      title: status === 'TERVALIDASI' ? 'Validasi pengajuan?' : 'Tolak pengajuan?',
      message: (item.namaToko || item.namaSales || item.kodeToko) + ' akan ditandai ' + status + '.',
      yes: status === 'TERVALIDASI' ? 'Validasi' : 'Tolak',
      danger: status !== 'TERVALIDASI'
    });
    if (!ok) return;
    let params = { rowNumber: item.rowNumber, status, validator: S.user.nama };
    if (kind === 'noo') params = Object.assign(params, { timestamp: item.waktu, namaToko: item.namaToko });
    if (kind === 'bs') params = Object.assign(params, { tanggal: item.tanggal, kodeToko: item.kodeToko, kodeBarang: item.kodeBarang });
    if (kind === 'inactive') params = Object.assign(params, { waktu: item.waktu, kodeToko: item.kodeToko });
    if (kind === 'absensi') params = Object.assign(params, { no: item.no, tanggal: item.tanggal, kodeSales: item.kodeSales });
    R.toast('Memproses validasi…');
    const res = await R.api.post(kind + '_validate', params);
    if (res.success) {
      invalidate(kind);
      R.toast('Status validasi diperbarui.');
      if (redraw) { try { const fresh = await loadKind(kind, true); items = fresh; } catch (e) {} }
      R.render();
    } else {
      R.toast(res.message || 'Gagal validasi.', 'error');
    }
  }

  function openDetail(kind, it) {
    if (!it) return;
    const rows = [];
    const push = (k, v) => rows.push([k, v || '-']);
    if (kind === 'noo') {
      push('Depo', it.depo); push('Sales', it.namaSales); push('Nama Toko', it.namaToko);
      push('Pemilik', it.pemilik); push('GPS', it.gps); push('Alamat', it.alamat);
      push('Kelurahan', it.kelurahan); push('Kecamatan', it.kecamatan); push('Kabupaten', it.kabupaten);
      push('Rayon', it.rayon); push('Cycle', it.cycle); push('Type Outlet', it.typeOutlet);
      push('Catatan', it.catatan); push('Waktu', R.fmtDate(it.waktu, { day: true }) + ' ' + R.fmtDate(it.waktu, { time: true }));
      push('Validator', it.validator); push('Waktu Validasi', it.validatedAt);
    } else if (kind === 'bs') {
      push('Tanggal', it.tanggal); push('Jenis', it.jenis); push('Depo', it.pma);
      push('Kode Area', it.kodeArea); push('Toko', it.kodeToko + ' · ' + it.namaToko);
      push('Barang', it.kodeBarang + ' · ' + it.namaBarang); push('Qty', R.fmtNum(it.qty));
      push('Value Retur', R.rp(it.valueRetur)); push('Omset Bln', R.rp(it.omsetBln));
      push('% Retur', it.pctRetur); push('Exp Date', it.expDate); push('Issue', it.issue);
      push('Alasan', it.reason); push('Sales', it.namaSales); push('Validator', it.validator);
    } else if (kind === 'inactive') {
      push('Waktu', it.waktu); push('Depo', it.depo); push('Sales', it.namaSales);
      push('Toko', it.kodeToko + ' · ' + it.namaToko); push('GPS', it.gps);
      push('Alamat', it.alamat); push('Kelurahan', it.kelurahan); push('Kecamatan', it.kecamatan);
      push('Kabupaten', it.kabupaten); push('Alasan', it.alasan); push('Validator', it.validator);
    } else {
      push('No', it.no); push('Tanggal', it.tanggal); push('Area', R.normDepo(it.area));
      push('Sales', it.kodeSales + ' · ' + it.namaSales); push('Izin', it.izin);
      push('Keterangan', it.keterangan); push('Validator', it.validator);
    }
    push('Status', it.status);
    const p = it.gps ? R.gpsOf(it.gps) : null;
    const fotos = kind === 'noo' ? [it.fotoDepan, it.fotoDalam, it.fotoKtp].filter(Boolean)
      : kind === 'inactive' ? [it.foto].filter(Boolean)
        : kind === 'absensi' ? [it.bukti].filter(Boolean) : [];
    const footer =
      (p ? '<div class="map-large" style="margin-top:12px"><img src="' + R.mapUrl(p.lat, p.lon, 640, 420) + '" alt="Peta lokasi" onerror="this.style.display=\'none\'">' +
        '<a class="map-open" href="https://www.google.com/maps/search/?api=1&query=' + p.lat + ',' + p.lon + '" target="_blank" rel="noopener">' + R.icon('navigation') + 'Buka Google Maps</a></div>' : '') +
      (fotos.length ? '<div class="section-label" style="margin:14px 0 8px">Foto Bukti</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px">' +
        fotos.map((f) => '<a href="' + R.esc(f) + '" target="_blank" rel="noopener" style="border-radius:10px;overflow:hidden;border:1px solid var(--line);aspect-ratio:1;display:block;background:#f2f7f5">' +
          (R.photoUrl(f) ? '<img src="' + R.esc(f) + '" style="width:100%;height:100%;object-fit:cover" loading="lazy">' : '<span style="display:grid;place-items:center;height:100%;font-size:8px;color:var(--muted)">Lihat foto</span>') + '</a>').join('') + '</div>' : '');
    R.detailSheet(kind === 'noo' ? 'Detail NOO' : kind === 'bs' ? 'Detail BS / CN' : kind === 'inactive' ? 'Detail Inactive' : 'Detail Absensi',
      it.namaToko || it.namaSales || '', rows, footer);
  }

  /* ==========================================================================
     SCREEN REGISTRATIONS
     ========================================================================== */
  ['noo', 'bs', 'inactive', 'absensi'].forEach((kind) => {
    R.defineScreen(KIND_META[kind].routes, (route, view) => renderRekap(kind, route, view));
  });

  /* ==========================================================================
     FORMS — shared helpers
     ========================================================================== */
  function field(label, inner, cls) {
    return '<label class="field ' + (cls || '') + '"><span class="lbl">' + label + '</span>' + inner + '</label>';
  }
  function inputEl(id, value, placeholder, attrs) {
    return '<input class="input" id="' + id + '" value="' + R.esc(value || '') + '" placeholder="' + R.esc(placeholder || '') + '" ' + (attrs || '') + '>';
  }
  function formHeader(title, kicker) {
    R.header({ title, kicker: kicker || 'FORM PENGAJUAN', action: '<button class="pill-btn" data-back>BATAL</button>' });
  }

  function photoSlot(id, label, existing) {
    return '<div class="photo-slot ' + (existing ? 'has-img' : '') + '" data-photo="' + id + '">' +
      (existing ? '<img src="' + R.esc(existing) + '" alt="">' : '') +
      '<span class="ps-label">' + R.icon('camera') + '<span>' + R.esc(label) + '</span></span>' +
      '<button type="button" class="ps-remove ' + (existing ? '' : 'hidden') + '" data-remove="' + id + '">×</button>' +
    '</div>';
  }

  const photoState = {};
  function bindPhotos(view, prefix) {
    R.$$('[data-photo]', view).forEach((slot) => {
      slot.onclick = async (e) => {
        if (e.target.closest('[data-remove]')) return;
        const id = slot.dataset.photo;
        const data = await R.pickPhoto({ camera: true });
        if (!data) return;
        photoState[id] = data;
        slot.classList.add('has-img');
        let img = slot.querySelector('img');
        if (!img) { img = document.createElement('img'); slot.insertBefore(img, slot.firstChild); }
        img.src = data;
        const rm = slot.querySelector('[data-remove]');
        if (rm) rm.classList.remove('hidden');
      };
    });
    R.$$('[data-remove]', view).forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.dataset.remove;
        photoState[id] = '';
        const slot = btn.closest('[data-photo]');
        slot.classList.remove('has-img');
        const img = slot.querySelector('img');
        if (img) img.remove();
        btn.classList.add('hidden');
        if (prefix) prefix[id + 'Url'] = '';
      };
    });
  }

  function markInvalid(el) {
    if (!el) return;
    el.style.borderColor = 'var(--danger)';
    el.style.boxShadow = '0 0 0 3px rgba(229,72,77,.12)';
    if (el.focus) el.focus();
    setTimeout(() => { el.style.borderColor = ''; el.style.boxShadow = ''; }, 2600);
  }

  async function submitForm(kind, params, successRoute) {
    R.toast('Mengirim pengajuan…');
    const res = await R.api.post(kind + '_append', params);
    if (res.success) {
      invalidate(kind);
      R.toast('Pengajuan berhasil dikirim.');
      R.nav(KIND_META[kind].routes, { replace: true });
      return true;
    }
    R.toast(res.message || 'Gagal mengirim pengajuan.', 'error');
    return false;
  }

  function bindSubmit(btn, handler) {
    btn.onclick = async () => {
      if (btn.disabled) return;
      const label = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner" style="border-color:rgba(255,255,255,.3);border-top-color:#fff"></span>MENGIRIM…';
      try { await handler(); }
      finally { btn.disabled = false; btn.innerHTML = label; }
    };
  }

  /* ==========================================================================
     NOO FORM
     ========================================================================== */
  R.defineScreen('pengajuan/noo-form', async function (route, view) {
    const user = S.user;
    const editingRow = route.parts[1];
    let existing = null;
    if (editingRow) {
      try {
        const items = await loadKind('noo', true);
        existing = items.find((x) => String(x.rowNumber) === String(editingRow));
      } catch (e) {}
    }
    formHeader(existing ? 'Revisi NOO' : 'Ajukan NOO', existing ? 'NOO · REVISI' : 'NOO · OUTLET BARU');
    Object.keys(photoState).forEach((k) => delete photoState[k]);

    const todayRayon = R.rayonToday();
    view.innerHTML =
      '<div class="info-strip">' + R.icon('info') + '<span>Isi data outlet baru dengan lengkap. Foto depan, dalam, dan KTP wajib untuk mempercepat validasi.</span></div>' +
      '<form id="nooForm" autocomplete="off">' +
      '<div class="form-section">' +
        '<div class="form-section-head"><span class="fs-ic">' + R.icon('store') + '</span><h3>Identitas Outlet</h3></div>' +
        field('Nama Toko <span class="req">*</span>', inputEl('nooNama', existing ? existing.namaToko : '', 'Nama outlet baru', 'autocomplete="off"')) +
        field('Nama Pemilik <span class="req">*</span>', inputEl('nooPemilik', existing ? existing.pemilik : '', 'Nama pemilik / penanggung jawab')) +
        '<div class="form-grid">' +
          field('Rayon', '<select class="select" id="nooRayon">' + ['R01', 'R02', 'R03', 'R04', 'R05', 'R06'].map((r) => '<option ' + ((existing ? existing.rayon : todayRayon) === r ? 'selected' : '') + '>' + r + '</option>').join('') + '</select>') +
          field('Cycle', '<select class="select" id="nooCycle">' + R.cycles().map((c) => '<option ' + ((existing ? existing.cycle : R.cycleToday()) === c ? 'selected' : '') + '>' + c + '</option>').join('') + '</select>') +
          field('Type Outlet', '<select class="select" id="nooType">' + ['RT-L', 'RT-S', 'M1', 'M2'].map((t) => '<option ' + ((existing ? existing.typeOutlet : 'RT-L') === t ? 'selected' : '') + '>' + t + '</option>').join('') + '</select>') +
          field('Depo', '<input class="input" value="' + R.esc(R.normDepo(user.depo)) + '" disabled>') +
        '</div>' +
      '</div>' +
      '<div class="form-section">' +
        '<div class="form-section-head"><span class="fs-ic" style="background:var(--gold-soft)">' + R.icon('location') + '</span><h3>Lokasi & Alamat</h3><span id="gpsStatus" style="color:var(--green-deep)">Mencari GPS…</span></div>' +
        field('Titik GPS <span class="req">*</span>', '<div style="display:flex;gap:7px"><input class="input" id="nooGps" value="' + R.esc(existing ? existing.gps : '') + '" placeholder="3.595, 98.672"><button type="button" class="btn btn-ghost" id="nooLocate" style="height:46px;padding:0 13px">' + R.icon('navigation') + '</button></div>', 'mb6') +
        field('Alamat', '<textarea class="textarea" id="nooAlamat" placeholder="Jalan / gang / patokan">' + R.esc(existing ? existing.alamat : '') + '</textarea>') +
        '<div class="form-grid">' +
          field('Kelurahan', inputEl('nooKel', existing ? existing.kelurahan : '', 'Kelurahan')) +
          field('Kecamatan', inputEl('nooKec', existing ? existing.kecamatan : '', 'Kecamatan')) +
          field('Kabupaten / Kota', inputEl('nooKab', existing ? existing.kabupaten : '', 'Kabupaten / kota'), 'full') +
        '</div>' +
      '</div>' +
      '<div class="form-section">' +
        '<div class="form-section-head"><span class="fs-ic" style="background:var(--violet-soft)">' + R.icon('camera') + '</span><h3>Foto Bukti</h3><span>Wajib 3 foto</span></div>' +
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px">' +
          photoSlot('fotoDepan', 'Tampak Depan', existing ? existing.fotoDepan : '') +
          photoSlot('fotoDalam', 'Tampak Dalam', existing ? existing.fotoDalam : '') +
          photoSlot('fotoKtp', 'KTP Pemilik', existing ? existing.fotoKtp : '') +
        '</div>' +
        field('Catatan', '<textarea class="textarea" id="nooCatatan" placeholder="Catatan tambahan untuk validator">' + R.esc(existing ? existing.catatan : '') + '</textarea>', 'mt14') +
      '</div>' +
      '<button type="button" class="btn btn-primary btn-block" id="nooSubmit" style="height:50px;margin-bottom:10px">' +
        R.icon('send') + (existing ? 'SIMPAN REVISI' : 'KIRIM PENGAJUAN') + '</button>' +
      '</form>';

    bindPhotos(view);

    const gpsInput = R.$('#nooGps', view);
    const status = R.$('#gpsStatus', view);
    async function locate(fillAddress) {
      if (!navigator.geolocation) { status.textContent = 'GPS tidak didukung'; return; }
      status.textContent = 'Mencari GPS…';
      navigator.geolocation.getCurrentPosition(async (pos) => {
        const lat = pos.coords.latitude, lon = pos.coords.longitude;
        gpsInput.value = lat.toFixed(6) + ',' + lon.toFixed(6);
        status.textContent = 'GPS ditemukan';
        if (fillAddress) {
          try {
            const res = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + lat + '&lon=' + lon + '&addressdetails=1&accept-language=id', { headers: { 'Accept': 'application/json' } });
            const j = await res.json();
            const a = j.address || {};
            const set = (id, v) => { const el = R.$(id, view); if (el && !el.value && v) el.value = v; };
            set('#nooAlamat', [a.road, a.house_number].filter(Boolean).join(' '));
            set('#nooKel', a.village || a.suburb || a.neighbourhood || a.hamlet);
            set('#nooKec', a.city_district || a.district || a.county);
            set('#nooKab', a.city || a.town || a.regency);
          } catch (e) {}
        }
      }, (err) => {
        status.textContent = err.code === 1 ? 'Izin GPS ditolak' : 'GPS tidak tersedia';
      }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
    }
    R.$('#nooLocate', view).onclick = () => locate(true);
    if (!existing && !gpsInput.value) locate(true);

    const btn = R.$('#nooSubmit', view);
    bindSubmit(btn, async () => {
      const val = (id) => (R.$(id, view).value || '').trim();
      const required = [['#nooNama', 'Nama toko'], ['#nooPemilik', 'Nama pemilik'], ['#nooGps', 'Titik GPS'], ['#nooAlamat', 'Alamat']];
      for (const [id, label] of required) {
        if (!val(id)) { markInvalid(R.$(id, view)); R.toast(label + ' wajib diisi.', 'error'); return; }
      }
      if (!photoState.fotoDepan && !(existing && existing.fotoDepan)) { R.toast('Foto tampak depan wajib diisi.', 'error'); return; }
      if (!photoState.fotoDalam && !(existing && existing.fotoDalam)) { R.toast('Foto tampak dalam wajib diisi.', 'error'); return; }
      if (!photoState.fotoKtp && !(existing && existing.fotoKtp)) { R.toast('Foto KTP wajib diisi.', 'error'); return; }
      const params = {
        rowNumber: existing ? existing.rowNumber : '',
        kodeSales: user.kode, namaSales: user.nama, depo: R.normDepo(user.depo),
        namaToko: val('#nooNama'), namaPemilik: val('#nooPemilik'), titikGps: val('#nooGps'),
        alamat: val('#nooAlamat'), kelurahan: val('#nooKel'), kecamatan: val('#nooKec'),
        kabupaten: val('#nooKab'), rayon: val('#nooRayon'), cycle: val('#nooCycle'),
        typeOutlet: val('#nooType'), catatan: val('#nooCatatan'),
        fotoDepan: photoState.fotoDepan || '', fotoDalam: photoState.fotoDalam || '',
        fotoKtp: photoState.fotoKtp || '', timestamp: existing ? existing.waktu : R.nowStamp()
      };
      if (existing) {
        const res = await R.api.post('noo_update', params);
        if (res.success) { invalidate('noo'); R.toast('Revisi NOO tersimpan.'); R.nav('pengajuan/noo', { replace: true }); }
        else R.toast(res.message || 'Gagal menyimpan revisi.', 'error');
      } else {
        await submitForm('noo', params);
      }
    });
  });

  /* ==========================================================================
     BS / CN FORM
     ========================================================================== */
  async function getOutlets() {
    if (!R._outletCache) R._outletCache = D.masterOutlets(S.user);
    return R._outletCache;
  }
  async function getItems() {
    if (!R._itemCache) R._itemCache = D.masterItems();
    return R._itemCache;
  }

  R.defineScreen('pengajuan/bs-form', async function (route, view) {
    const user = S.user;
    const editingRow = route.parts[1];
    let existing = null;
    if (editingRow) {
      try { existing = (await loadKind('bs', true)).find((x) => String(x.rowNumber) === String(editingRow)); } catch (e) {}
    }
    formHeader(existing ? 'Revisi BS / CN' : 'Ajukan BS / CN', 'BS / CN · RETUR');
    Object.keys(photoState).forEach((k) => delete photoState[k]);
    const outlets = await getOutlets();
    const items = await getItems();
    const area = R.normDepo(user.depo).toUpperCase() === 'LUBUK PAKAM' ? '1001140' : '';

    view.innerHTML =
      '<div class="info-strip">' + R.icon('info') + '<span>BS untuk barang rusak, CN untuk koreksi nota. Pastikan kode toko dan barang sudah benar.</span></div>' +
      '<form id="bsForm" autocomplete="off">' +
      '<div class="form-section">' +
        '<div class="form-section-head"><span class="fs-ic" style="background:var(--coral-soft)">' + R.icon('box') + '</span><h3>Data Retur</h3></div>' +
        '<div class="form-grid">' +
          field('Jenis', '<select class="select" id="bsJenis"><option ' + ((existing ? existing.jenis : 'CN') === 'CN' ? 'selected' : '') + '>CN</option><option ' + ((existing ? existing.jenis : '') === 'BS' ? 'selected' : '') + '>BS</option></select>') +
          field('Tanggal', '<input class="input" type="date" id="bsTanggal" value="' + (existing ? R.fmtDate(existing.tanggal, { iso: true }) : R.todayIso()) + '">') +
          field('Depo / PMA', '<input class="input" id="bsPma" value="' + R.esc(existing ? existing.pma : R.normDepo(user.depo)) + '">') +
          field('Kode Area', '<input class="input" id="bsArea" value="' + R.esc(existing ? existing.kodeArea : area) + '" placeholder="Kode area">') +
        '</div>' +
      '</div>' +
      '<div class="form-section">' +
        '<div class="form-section-head"><span class="fs-ic">' + R.icon('store') + '</span><h3>Toko</h3></div>' +
        '<div class="autocomplete" id="bsStoreWrap">' +
          field('Kode Toko <span class="req">*</span>', inputEl('bsKodeToko', existing ? existing.kodeToko : '', 'Ketik kode atau nama toko', 'autocomplete="off"')) +
        '</div>' +
        field('Nama Toko', inputEl('bsNamaToko', existing ? existing.namaToko : '', 'Terisi otomatis')) +
      '</div>' +
      '<div class="form-section">' +
        '<div class="form-section-head"><span class="fs-ic" style="background:var(--azure-soft)">' + R.icon('box') + '</span><h3>Barang</h3></div>' +
        '<div class="autocomplete" id="bsItemWrap">' +
          field('Kode Barang <span class="req">*</span>', inputEl('bsKodeBarang', existing ? existing.kodeBarang : '', 'Ketik kode atau nama barang', 'autocomplete="off"')) +
        '</div>' +
        field('Nama Barang', inputEl('bsNamaBarang', existing ? existing.namaBarang : '', 'Terisi otomatis')) +
        '<div class="form-grid">' +
          field('Qty <span class="req">*</span>', '<input class="input" type="number" min="1" id="bsQty" value="' + (existing ? existing.qty : '') + '" placeholder="0">') +
          field('Exp Date', '<input class="input" type="date" id="bsExp" value="' + (existing ? R.fmtDate(existing.expDate, { iso: true }) : R.todayIso()) + '">') +
        '</div>' +
        field('Issue <span class="req">*</span>', '<select class="select" id="bsIssue">' +
          ['TIDAK ADA HISTORY 9 BULAN', 'BARANG RUSAK', 'EXPIRED', 'SALAH KIRIM', 'RETUR TOKO', 'LAINNYA'].map((x) => '<option ' + ((existing ? existing.issue : 'TIDAK ADA HISTORY 9 BULAN') === x ? 'selected' : '') + '>' + x + '</option>').join('') +
        '</select>') +
        field('Alasan <span class="req">*</span>', '<textarea class="textarea" id="bsAlasan" placeholder="Jelaskan alasan pengajuan">' + R.esc(existing ? existing.reason : '') + '</textarea>') +
      '</div>' +
      '<button type="button" class="btn btn-primary btn-block" id="bsSubmit" style="height:50px;margin-bottom:10px">' +
        R.icon('send') + (existing ? 'SIMPAN REVISI' : 'KIRIM PENGAJUAN') + '</button>' +
      '</form>';

    const storeWrap = R.$('#bsStoreWrap', view);
    const storeInput = R.$('#bsKodeToko', view);
    R.attachAutocomplete(storeWrap, storeInput, async (q) => {
      const ql = q.toLowerCase();
      return outlets.filter((o) => o.kode.toLowerCase().includes(ql) || o.nama.toLowerCase().includes(ql))
        .slice(0, 6).map((o) => ({ title: o.nama, sub: 'Rayon ' + (o.rayon || '-') + ' · ' + (o.type || ''), code: o.kode, o }));
    }, {
      inputValue: (it) => it.code,
      onPick: (it) => {
        R.$('#bsNamaToko', view).value = it.o.nama;
        storeInput.blur();
      }
    });
    storeInput.addEventListener('change', () => {
      const match = outlets.find((o) => o.kode.toLowerCase() === storeInput.value.trim().toLowerCase());
      if (match) R.$('#bsNamaToko', view).value = match.nama;
    });

    const itemWrap = R.$('#bsItemWrap', view);
    const itemInput = R.$('#bsKodeBarang', view);
    R.attachAutocomplete(itemWrap, itemInput, async (q) => {
      const ql = q.toLowerCase();
      return items.filter((i) => i.kode.toLowerCase().includes(ql) || i.nama.toLowerCase().includes(ql))
        .slice(0, 6).map((i) => ({ title: i.nama, sub: i.principal || '', code: i.kode, i }));
    }, {
      inputValue: (it) => it.code,
      onPick: (it) => { R.$('#bsNamaBarang', view).value = it.i.nama; itemInput.blur(); }
    });
    itemInput.addEventListener('change', () => {
      const match = items.find((i) => i.kode.toLowerCase() === itemInput.value.trim().toLowerCase());
      if (match) R.$('#bsNamaBarang', view).value = match.nama;
    });

    const btn = R.$('#bsSubmit', view);
    bindSubmit(btn, async () => {
      const val = (id) => (R.$(id, view).value || '').trim();
      const required = [['#bsKodeToko', 'Kode toko'], ['#bsKodeBarang', 'Kode barang'], ['#bsQty', 'Qty'], ['#bsAlasan', 'Alasan']];
      for (const [id, label] of required) {
        if (!val(id)) { markInvalid(R.$(id, view)); R.toast(label + ' wajib diisi.', 'error'); return; }
      }
      const params = {
        rowNumber: existing ? existing.rowNumber : '',
        tanggal: R.fmtDate(val('#bsTanggal'), {}), jenis: val('#bsJenis'),
        pma: val('#bsPma'), kodeArea: val('#bsArea'), kodeToko: val('#bsKodeToko'),
        namaToko: val('#bsNamaToko'), kodeBarang: val('#bsKodeBarang'), namaBarang: val('#bsNamaBarang'),
        qty: val('#bsQty'), tanggalExp: R.fmtDate(val('#bsExp'), {}), issue: val('#bsIssue'),
        alasan: val('#bsAlasan'), kodeSales: user.kode, namaSales: user.nama,
        originalTanggal: existing ? existing.tanggal : '', originalKodeToko: existing ? existing.kodeToko : '',
        originalKodeBarang: existing ? existing.kodeBarang : ''
      };
      if (existing) {
        const res = await R.api.post('bs_update', params);
        if (res.success) { invalidate('bs'); R.toast('Revisi BS/CN tersimpan.'); R.nav('pengajuan/bs', { replace: true }); }
        else R.toast(res.message || 'Gagal menyimpan revisi.', 'error');
      } else {
        await submitForm('bs', params);
      }
    });
  });

  /* ==========================================================================
     INACTIVE FORM
     ========================================================================== */
  R.defineScreen('pengajuan/inactive-form', async function (route, view) {
    const user = S.user;
    const editingRow = route.parts[1];
    let existing = null;
    if (editingRow) {
      try { existing = (await loadKind('inactive', true)).find((x) => String(x.rowNumber) === String(editingRow)); } catch (e) {}
    }
    formHeader(existing ? 'Revisi Inactive' : 'Ajukan Inactive', 'INACTIVE · TOKO TIDAK AKTIF');
    Object.keys(photoState).forEach((k) => delete photoState[k]);
    const outlets = await getOutlets();

    view.innerHTML =
      '<div class="info-strip gold">' + R.icon('alert') + '<span>Gunakan form ini untuk mengajukan penonaktifan toko. Lampirkan foto bukti dan alasan yang jelas.</span></div>' +
      '<form id="inactiveForm" autocomplete="off">' +
      '<div class="form-section">' +
        '<div class="form-section-head"><span class="fs-ic" style="background:var(--violet-soft)">' + R.icon('store') + '</span><h3>Data Toko</h3></div>' +
        '<div class="autocomplete" id="inStoreWrap">' +
          field('Kode Toko <span class="req">*</span>', inputEl('inKodeToko', existing ? existing.kodeToko : '', 'Ketik kode atau nama toko', 'autocomplete="off"')) +
        '</div>' +
        field('Nama Toko', inputEl('inNamaToko', existing ? existing.namaToko : '', 'Terisi otomatis')) +
        field('Alasan <span class="req">*</span>', '<textarea class="textarea" id="inAlasan" placeholder="Contoh: toko tutup permanen, pindah lokasi, dll.">' + R.esc(existing ? existing.alasan : '') + '</textarea>') +
      '</div>' +
      '<div class="form-section">' +
        '<div class="form-section-head"><span class="fs-ic" style="background:var(--gold-soft)">' + R.icon('location') + '</span><h3>Lokasi</h3><span id="inGpsStatus" style="color:var(--green-deep)">Mencari GPS…</span></div>' +
        field('Titik GPS <span class="req">*</span>', '<div style="display:flex;gap:7px"><input class="input" id="inGps" value="' + R.esc(existing ? existing.gps : '') + '" placeholder="3.595, 98.672"><button type="button" class="btn btn-ghost" id="inLocate" style="height:46px;padding:0 13px">' + R.icon('navigation') + '</button></div>') +
        field('Alamat', '<textarea class="textarea" id="inAlamat" placeholder="Alamat lengkap toko">' + R.esc(existing ? existing.alamat : '') + '</textarea>') +
        '<div class="form-grid">' +
          field('Kelurahan', inputEl('inKel', existing ? existing.kelurahan : '', 'Kelurahan')) +
          field('Kecamatan', inputEl('inKec', existing ? existing.kecamatan : '', 'Kecamatan')) +
          field('Kabupaten / Kota', inputEl('inKab', existing ? existing.kabupaten : '', 'Kabupaten / kota'), 'full') +
        '</div>' +
      '</div>' +
      '<div class="form-section">' +
        '<div class="form-section-head"><span class="fs-ic" style="background:var(--coral-soft)">' + R.icon('camera') + '</span><h3>Foto Bukti</h3></div>' +
        photoSlot('inFoto', 'Foto kondisi toko', existing ? existing.foto : '') +
      '</div>' +
      '<button type="button" class="btn btn-primary btn-block" id="inSubmit" style="height:50px;margin-bottom:10px">' +
        R.icon('send') + (existing ? 'SIMPAN REVISI' : 'KIRIM PENGAJUAN') + '</button>' +
      '</form>';

    bindPhotos(view);
    const gpsInput = R.$('#inGps', view);
    const status = R.$('#inGpsStatus', view);
    async function locate() {
      if (!navigator.geolocation) { status.textContent = 'GPS tidak didukung'; return; }
      status.textContent = 'Mencari GPS…';
      navigator.geolocation.getCurrentPosition(async (pos) => {
        const lat = pos.coords.latitude, lon = pos.coords.longitude;
        gpsInput.value = lat.toFixed(6) + ',' + lon.toFixed(6);
        status.textContent = 'GPS ditemukan';
        try {
          const res = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + lat + '&lon=' + lon + '&addressdetails=1&accept-language=id');
          const j = await res.json(); const a = j.address || {};
          const set = (id, v) => { const el = R.$(id, view); if (el && !el.value && v) el.value = v; };
          set('#inAlamat', [a.road, a.house_number].filter(Boolean).join(' '));
          set('#inKel', a.village || a.suburb || a.neighbourhood);
          set('#inKec', a.city_district || a.district || a.county);
          set('#inKab', a.city || a.town || a.regency);
        } catch (e) {}
      }, (err) => { status.textContent = err.code === 1 ? 'Izin GPS ditolak' : 'GPS tidak tersedia'; },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
    }
    R.$('#inLocate', view).onclick = locate;
    if (!existing && !gpsInput.value) locate();

    const wrap = R.$('#inStoreWrap', view);
    const inp = R.$('#inKodeToko', view);
    R.attachAutocomplete(wrap, inp, async (q) => {
      const ql = q.toLowerCase();
      return outlets.filter((o) => o.kode.toLowerCase().includes(ql) || o.nama.toLowerCase().includes(ql))
        .slice(0, 6).map((o) => ({ title: o.nama, sub: 'Rayon ' + (o.rayon || '-'), code: o.kode, o }));
    }, { inputValue: (it) => it.code, onPick: (it) => { R.$('#inNamaToko', view).value = it.o.nama; inp.blur(); } });

    const btn = R.$('#inSubmit', view);
    bindSubmit(btn, async () => {
      const val = (id) => (R.$(id, view).value || '').trim();
      if (!val('#inKodeToko')) { markInvalid(R.$('#inKodeToko', view)); R.toast('Kode toko wajib diisi.', 'error'); return; }
      if (!val('#inAlasan')) { markInvalid(R.$('#inAlasan', view)); R.toast('Alasan wajib diisi.', 'error'); return; }
      if (!val('#inGps')) { markInvalid(R.$('#inGps', view)); R.toast('Titik GPS wajib diisi.', 'error'); return; }
      if (!photoState.inFoto && !(existing && existing.foto)) { R.toast('Foto bukti wajib diisi.', 'error'); return; }
      const params = {
        rowNumber: existing ? existing.rowNumber : '',
        waktu: existing ? existing.waktu : R.nowStamp(),
        depo: R.normDepo(user.depo), kodeSales: user.kode, namaSales: user.nama,
        kodeToko: val('#inKodeToko'), namaToko: val('#inNamaToko'),
        titikGps: val('#inGps'), alamat: val('#inAlamat'), kelurahan: val('#inKel'),
        kecamatan: val('#inKec'), kabupaten: val('#inKab'), alasan: val('#inAlasan'),
        foto: photoState.inFoto || '', fotoUrl: existing ? existing.foto : ''
      };
      if (existing) {
        const res = await R.api.post('inactive_update', params);
        if (res.success) { invalidate('inactive'); R.toast('Revisi Inactive tersimpan.'); R.nav('pengajuan/inactive', { replace: true }); }
        else R.toast(res.message || 'Gagal menyimpan revisi.', 'error');
      } else {
        await submitForm('inactive', params);
      }
    });
  });

  /* ==========================================================================
     ABSENSI FORM
     ========================================================================== */
  R.defineScreen('pengajuan/absensi-form', async function (route, view) {
    const user = S.user;
    const editingRow = route.parts[1];
    let existing = null;
    if (editingRow) {
      try { existing = (await loadKind('absensi', true)).find((x) => String(x.rowNumber) === String(editingRow)); } catch (e) {}
    }
    formHeader(existing ? 'Revisi Absensi' : 'Ajukan Absensi', 'ABSENSI · IZIN');
    Object.keys(photoState).forEach((k) => delete photoState[k]);

    view.innerHTML =
      '<div class="info-strip">' + R.icon('info') + '<span>Ajukan izin sebelum jam kerja dimulai. Lampirkan surat atau bukti pendukung bila ada.</span></div>' +
      '<form id="absForm" autocomplete="off">' +
      '<div class="form-section">' +
        '<div class="form-section-head"><span class="fs-ic" style="background:var(--gold-soft)">' + R.icon('calendar') + '</span><h3>Data Izin</h3></div>' +
        '<div class="form-grid">' +
          field('Tanggal <span class="req">*</span>', '<input class="input" type="date" id="absTanggal" value="' + (existing ? R.fmtDate(existing.tanggal, { iso: true }) : R.todayIso()) + '">') +
          field('Jenis Izin <span class="req">*</span>', '<select class="select" id="absIzin">' +
            ['IZIN', 'SAKIT', 'CUTI', 'DINAS LUAR', 'LIBUR'].map((x) => '<option ' + ((existing ? existing.izin : 'IZIN') === x ? 'selected' : '') + '>' + x + '</option>').join('') +
          '</select>') +
          field('Area / Depo', '<input class="input" id="absArea" value="' + R.esc(existing ? R.normDepo(existing.area) : R.normDepo(user.depo)) + '">', 'full') +
        '</div>' +
        field('Keterangan <span class="req">*</span>', '<textarea class="textarea" id="absKet" placeholder="Tuliskan keterangan izin">' + R.esc(existing ? existing.keterangan : '') + '</textarea>') +
      '</div>' +
      '<div class="form-section">' +
        '<div class="form-section-head"><span class="fs-ic">' + R.icon('camera') + '</span><h3>Bukti</h3><span>Opsional</span></div>' +
        photoSlot('absBukti', 'Foto surat / bukti', existing ? existing.bukti : '') +
      '</div>' +
      '<button type="button" class="btn btn-primary btn-block" id="absSubmit" style="height:50px;margin-bottom:10px">' +
        R.icon('send') + (existing ? 'SIMPAN REVISI' : 'KIRIM PENGAJUAN') + '</button>' +
      '</form>';

    bindPhotos(view);
    const btn = R.$('#absSubmit', view);
    bindSubmit(btn, async () => {
      const val = (id) => (R.$(id, view).value || '').trim();
      if (!val('#absKet')) { markInvalid(R.$('#absKet', view)); R.toast('Keterangan wajib diisi.', 'error'); return; }
      const params = {
        rowNumber: existing ? existing.rowNumber : '',
        no: existing ? existing.no : '',
        tanggal: R.fmtDate(val('#absTanggal'), {}),
        area: val('#absArea'), kodeSales: user.kode, namaSales: user.nama,
        izin: val('#absIzin'), keterangan: val('#absKet'),
        bukti: photoState.absBukti || (existing ? existing.bukti : '')
      };
      if (existing) {
        const res = await R.api.post('absensi_update', params);
        if (res.success) { invalidate('absensi'); R.toast('Revisi absensi tersimpan.'); R.nav('pengajuan/absensi', { replace: true }); }
        else R.toast(res.message || 'Gagal menyimpan revisi.', 'error');
      } else {
        await submitForm('absensi', params);
      }
    });
  });
})();
