/* ==========================================================================
   RAYA Web — Home
   ========================================================================== */
(function () {
  'use strict';
  const R = window.RAYA;
  const S = R.state;

  const MENUS = [
    { title: 'Laporan', route: 'laporan', icon: 'doc', color: '#0f766e', soft: '#e6f6f1', sub: 'Laporan sore' },
    { title: 'Score Card', route: 'scorecard', icon: 'analytics', color: '#b07a12', soft: '#fdf3dd', sub: 'Pencapaian' },
    { title: 'Rekap Depo', route: 'rekap-depo', icon: 'share', color: '#073b2f', soft: '#e5f0eb', sub: 'Kirim WA' },
    { title: 'Monitoring', route: 'roa', icon: 'barChart', color: '#1f7fa8', soft: '#e7f6fc', sub: 'ROA toko' },
    { title: 'Insentif', route: 'insentif', icon: 'wallet', color: '#5b4bd6', soft: '#efecfe', sub: 'Hello & Simba' },
    { title: 'Loyalti', route: 'loyalty', icon: 'star', color: '#0f9a70', soft: '#e3f8f0', sub: 'Program toko' },
    { title: 'Kunjungan', route: 'kunjungan', icon: 'place', color: '#0e5745', soft: '#e8f4ef', sub: 'Rute hari ini' },
    { title: 'PRICE ENGINE', route: 'price-engine', icon: 'calc', color: '#d95f3e', soft: '#ffeee9', sub: 'Simulasi netto' },
    { title: 'Pengajuan', route: 'pengajuan', icon: 'postAdd', color: '#0d9a70', soft: '#e4f8f0', sub: 'NOO · BS · Absensi' },
    { title: 'Pelanggan', route: 'pelanggan', icon: 'store', color: '#1f7fa8', soft: '#e7f6fc', sub: 'Database toko' },
    { title: 'Heroes', route: 'heroes', icon: 'sparkle', color: '#b07a12', soft: '#fdf3dd', sub: 'Misi Nabati' }
  ];

  function visibleMenus(user) {
    return MENUS.filter((m) => {
      if (m.title === 'Laporan' || m.title === 'Kunjungan') return !user.isAss && !user.isManager;
      if (m.title === 'Score Card') return /GOLD|PLATINUM/i.test(user.level) || user.isAss;
      if (m.title === 'Rekap Depo') return user.isAss || user.isSpv;
      return true;
    });
  }

  /* ---------------- data cache ---------------- */
  R.homeCache = null;
  R.getHome = async function (force) {
    if (R.homeCache && !force && Date.now() - R.homeCache.at < 60000) return R.homeCache;
    const data = await R.data.home(S.user, force);
    data.at = Date.now();
    R.homeCache = data;
    R.homeCacheUserId = S.user.kode;
    return data;
  };

  function scopeOf(home, user) {
    if (!user.isAss || !home.depoRows.length) return {
      real: home.realtime ? home.realtime.real : 0,
      target: home.realtime ? home.realtime.target : 0,
      realEc: home.realtime ? home.realtime.realEc : 0,
      targetEc: home.realtime ? home.realtime.targetEc : 0,
      waktu: home.realtime ? home.realtime.waktu : ''
    };
    const rows = home.depoRows.filter((r) => r.nama && r.nama.includes('-'));
    const src = rows.length ? rows : home.depoRows;
    return {
      real: src.reduce((n, r) => n + r.real, 0),
      target: src.reduce((n, r) => n + r.target, 0),
      realEc: src.reduce((n, r) => n + r.realEc, 0),
      targetEc: src.reduce((n, r) => n + r.targetEc, 0),
      waktu: src[0] ? src[0].waktu : ''
    };
  }
  R.homeScope = scopeOf;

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
      actions.push('Misi ' + m.label + ': target ' + m.value + ' — ' + (rayon ? 'prioritaskan outlet rayon ' + rayon + ' (jadwal hari ini).' : 'jadwalkan rute kunjungan terdekat.'));
    });
    if (ecGap > 0) actions.push('Tutup EC: butuh ' + ecGap + ' outlet bertransaksi lagi hari ini.');
    if (gap > 0 && real > 0) actions.push('Tutup gap ' + R.rp(gap) + ' dengan outlet prioritas sebelum toko tutup.');
    if (!actions.length) actions.push('Semua misi dan target tercapai — pertahankan dan catat hasil kunjungan.');
    return { text, actions, pct, pctEc, gap, ecGap };
  }

  function monthlyInsight(ach, user) {
    if (!ach) return '';
    const now = new Date();
    const totalDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const dayNum = now.getDate();
    const monthProgress = (dayNum / totalDays) * 100;
    const diff = ach.pct - monthProgress;
    const gap = Math.max(0, ach.target - ach.real);
    const remaining = totalDays - dayNum + 1;
    const who = user.isAss ? 'DEPO' : 'ANDA';
    let status;
    if (ach.pct >= 100) status = 'EXCELLENT! Target ' + who + ' tercapai.';
    else if (diff >= 5) status = 'AMAN! Performa ' + who + ' di atas rata-rata progres.';
    else status = 'PERHATIAN! ' + who + ' butuh ' + R.rp(gap / remaining) + '/hari.';
    const advice = user.isAss ? 'Fokus pada koordinasi tim untuk menjaga stabilitas omset depo.'
      : /PLATINUM/i.test(user.level) ? 'Optimalkan pareto outlet untuk lonjakan omset akhir bulan.'
        : 'Tingkatkan penetrasi produk prioritas untuk menjaga momentum pertumbuhan Anda.';
    return status + ' ' + advice;
  }

  /* ---------------- chart ---------------- */
  const chartState = { metric: 'value', range: 30 };

  function linePath(points, w, h, min, max) {
    const n = points.length;
    if (!n) return { line: '', area: '', coords: [] };
    const padL = 4, padR = 4, padT = 10, padB = 8;
    const ih = h - padT - padB, iw = w - padL - padR;
    const span = max - min || 1;
    const coords = points.map((p, i) => {
      const x = padL + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
      const y = padT + ih - ((p.v - min) / span) * ih;
      return { x, y, p };
    });
    let d = '';
    coords.forEach((c, i) => { d += (i ? ' L' : 'M') + c.x.toFixed(1) + ',' + c.y.toFixed(1); });
    let smooth = '';
    for (let i = 0; i < coords.length; i++) {
      const c = coords[i];
      if (i === 0) { smooth += 'M' + c.x.toFixed(1) + ',' + c.y.toFixed(1); continue; }
      const prev = coords[i - 1];
      const cx = (prev.x + c.x) / 2;
      smooth += ' C' + cx.toFixed(1) + ',' + prev.y.toFixed(1) + ' ' + cx.toFixed(1) + ',' + c.y.toFixed(1) + ' ' + c.x.toFixed(1) + ',' + c.y.toFixed(1);
    }
    const area = smooth + ' L' + coords[coords.length - 1].x.toFixed(1) + ',' + (h - padB) + ' L' + coords[0].x.toFixed(1) + ',' + (h - padB) + ' Z';
    return { line: smooth, area, coords };
  }

  function chartHtml(trend) {
    const data = trend.slice(-chartState.range);
    if (!data.length) {
      return '<div class="empty" style="padding:22px 10px"><div class="em-ic">' + R.icon('chart') + '</div><h4>Belum ada data tren</h4><p>Data akan muncul setelah omset tercatat.</p></div>';
    }
    const values = data.map((d) => chartState.metric === 'ec' ? d.ec : d.value);
    const min = chartState.metric === 'ec' ? Math.min.apply(null, values) * 0.8 : Math.min.apply(null, values) * 0.9;
    const max = Math.max.apply(null, values) * 1.05 || 1;
    const w = 340, h = 132;
    const geo = linePath(data.map((d, i) => ({ v: chartState.metric === 'ec' ? d.ec : d.value, d })), w, h, Math.max(0, min), max);
    const first = data[0], last = data[data.length - 1];
    const total = values.reduce((a, b) => a + b, 0);
    const gradId = 'grad' + Math.random().toString(36).slice(2, 7);
    return (
      '<div class="chart-head">' +
        '<div><span class="chart-k">' + (chartState.metric === 'ec' ? 'TOTAL EC' : 'TOTAL OMSET') + '</span>' +
          '<div class="chart-total">' + (chartState.metric === 'ec' ? R.fmtNum(total) + ' outlet' : R.rp(total)) + '</div></div>' +
        '<div class="chart-toggle">' +
          '<button class="' + (chartState.metric === 'value' ? 'on' : '') + '" data-chart-metric="value">OMSET</button>' +
          '<button class="' + (chartState.metric === 'ec' ? 'on' : '') + '" data-chart-metric="ec">EC</button>' +
        '</div>' +
      '</div>' +
      '<div class="chart-wrap">' +
        '<svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' +
          '<defs><linearGradient id="' + gradId + '" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#17c987" stop-opacity=".34"/>' +
            '<stop offset="100%" stop-color="#17c987" stop-opacity="0"/>' +
          '</linearGradient></defs>' +
          '<line x1="0" y1="' + (h - 20) + '" x2="' + w + '" y2="' + (h - 20) + '" stroke="#e3ece8" stroke-width="1" stroke-dasharray="3 4"/>' +
          '<path d="' + geo.area + '" fill="url(#' + gradId + ')"/>' +
          '<path d="' + geo.line + '" fill="none" stroke="#0f9a70" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
          geo.coords.map((c, i) =>
            '<circle cx="' + c.x + '" cy="' + c.y + '" r="' + (i === geo.coords.length - 1 ? 4.2 : 2.4) + '" fill="' +
            (i === geo.coords.length - 1 ? '#073b2f' : '#17c987') + '" stroke="#fff" stroke-width="1.6"><title>' +
            R.fmtDate(c.p.d.date, { short: true }) + ': ' + (chartState.metric === 'ec' ? c.p.d.ec + ' outlet' : R.rp(c.p.d.value)) + '</title></circle>'
          ).join('') +
        '</svg>' +
        '<div class="chart-x"><span>' + R.fmtDate(first.date, { short: true }) + '</span>' +
          '<span>' + R.fmtDate(data[Math.floor(data.length / 2)].date, { short: true }) + '</span>' +
          '<span>' + R.fmtDate(last.date, { short: true }) + '</span></div>' +
      '</div>' +
      '<div class="chart-range">' +
        [7, 14, 30].map((d) => '<button class="' + (chartState.range === d ? 'on' : '') + '" data-chart-range="' + d + '">' + d + ' HARI</button>').join('') +
      '</div>'
    );
  }

  function bindChart(view, trend) {
    R.$$('[data-chart-metric]', view).forEach((b) => {
      b.onclick = () => { chartState.metric = b.dataset.chartMetric; R.$('#trendCard', view).innerHTML = chartHtml(trend); bindChart(view, trend); };
    });
    R.$$('[data-chart-range]', view).forEach((b) => {
      b.onclick = () => { chartState.range = +b.dataset.chartRange; R.$('#trendCard', view).innerHTML = chartHtml(trend); bindChart(view, trend); };
    });
  }

  /* ---------------- render ---------------- */
  R.defineScreen('home', async function (route, view) {
    const user = S.user;
    R.header({ variant: 'home' });
    let home;
    try {
      home = await R.getHome(false);
    } catch (e) {
      view.innerHTML = '<div class="card" style="margin-top:8px"><div class="empty"><div class="em-ic">' + R.icon('wifiOff') +
        '</div><h4>Tidak dapat memuat data</h4><p>' + R.esc(e.message || 'Periksa koneksi internet Anda.') + '</p>' +
        '<button class="btn btn-ghost btn-sm mt14" id="retryHome">Coba lagi</button></div></div>';
      const b = R.$('#retryHome', view);
      if (b) b.onclick = () => R.nav('home');
      return;
    }
    if (R.homeCacheUserId && R.homeCacheUserId !== user.kode) home = await R.getHome(true);

    const scope = scopeOf(home, user);
    const pct = scope.target > 0 ? (scope.real / scope.target) * 100 : 0;
    const ecPct = scope.targetEc > 0 ? (scope.realEc / scope.targetEc) * 100 : 0;
    const ins = insightFor(scope, home.misi, user);
    const ach = home.achievement;
    const monthPct = ach && ach.target > 0 ? (ach.real / ach.target) * 100 : 0;
    const rank = home.rank;
    const updated = scope.waktu ? R.timeAgo(scope.waktu) : '—';
    const menus = visibleMenus(user);
    const depoName = R.normDepo(user.depo);

    view.innerHTML =
      /* live hero */
      '<div class="hero">' +
        '<div class="hero-orb o1"></div><div class="hero-orb o2"></div>' +
        '<div class="hero-top">' +
          '<div class="hero-kicker">' + R.icon('bolt') + '<span>REALTIME MONITORING</span></div>' +
          '<div class="row gap6"><span class="live-badge"><i></i>LIVE</span>' +
          '<button class="hero-refresh" id="homeRefresh" aria-label="Perbarui">' + R.icon('refresh') + '</button></div>' +
        '</div>' +
        '<div class="hero-label">' + (user.isAss ? 'DEPO PERFORMANCE' : 'MY PERFORMANCE') + ' · HARI INI</div>' +
        '<div class="hero-value mono">' + R.rp(scope.real) + '</div>' +
        '<div class="hero-sub">' +
          '<span class="hero-pct">' + R.pct(pct, 1) + '</span>' +
          '<span>dari target ' + R.rpShort(scope.target) + '</span>' +
        '</div>' +
        '<div class="hero-bar"><i style="width:' + R.clampPct(pct) + '%"></i><b class="hero-mark" style="left:50%"></b></div>' +
        '<div class="hero-grid">' +
          '<div><span>TARGET</span><b>' + R.rpShort(scope.target) + '</b></div>' +
          '<div><span>EC REAL</span><b>' + scope.realEc + '<em>/' + scope.targetEc + '</em></b></div>' +
          '<div><span>EC %</span><b>' + R.pct(ecPct, 0) + '</b></div>' +
        '</div>' +
        '<div class="hero-foot">' +
          '<span>' + R.icon('clock') + ' Update ' + R.esc(updated) + '</span>' +
          '<span>' + R.esc(depoName) + (user.isAss ? ' · ' + home.depoRows.filter((r) => r.nama.includes('-')).length + ' sales' : '') + '</span>' +
        '</div>' +
      '</div>' +

      /* insight */
      '<div class="insight-card">' +
        '<div class="insight-ic">' + R.icon('sparkle') + '</div>' +
        '<div class="insight-body">' +
          '<span class="insight-k">RAYA INSIGHT</span>' +
          '<p>' + R.esc(ins.text) + '</p>' +
          '<ul class="insight-list">' + ins.actions.map((a) => '<li>' + R.esc(a) + '</li>').join('') + '</ul>' +
        '</div>' +
      '</div>' +

      /* summary duel */
      '<div class="mini-duo">' +
        '<div class="mini-card">' +
          '<div class="mini-head"><span class="mini-ic gold">' + R.icon('trophy') + '</span><span>PERINGKAT</span></div>' +
          '<div class="mini-value">' + (rank ? '#' + rank.rank : '—') + '</div>' +
          '<div class="mini-sub">' + (rank ? 'dari ' + rank.total + ' sales' + (user.isAss ? ' se-depo' : '') : 'Belum tersedia') + '</div>' +
        '</div>' +
        '<div class="mini-card">' +
          '<div class="mini-head"><span class="mini-ic green">' + R.icon('target') + '</span><span>BULAN INI</span></div>' +
          '<div class="mini-value">' + (ach ? R.pct(monthPct, 1) : '—') + '</div>' +
          '<div class="mini-sub">' + (ach ? R.rpShort(ach.real) + ' / ' + R.rpShort(ach.target) : 'Belum tersedia') + '</div>' +
        '</div>' +
      '</div>' +

      /* trend */
      '<div class="section">' +
        '<div class="section-head"><h2><span class="bar"></span>Tren Omset</h2>' +
          '<button class="more" data-nav="scorecard">Detail ' + R.iconSvg('chevron') + '</button></div>' +
        '<div class="card chart-card" id="trendCard">' + chartHtml(home.trend) + '</div>' +
      '</div>' +

      /* monthly achievement */
      (ach ?
        '<div class="section">' +
          '<div class="section-head"><h2><span class="bar"></span>Achievement Bulan</h2></div>' +
          '<div class="card ach-card">' +
            '<div class="ach-top">' +
              '<div>' +
                '<span class="ach-k">' + (user.isAss ? 'OMSET DEPO' : 'OMSET ANDA') + '</span>' +
                '<div class="ach-value">' + R.rp(ach.real) + '</div>' +
              '</div>' +
              '<span class="ach-badge ' + (monthPct >= 100 ? 'good' : monthPct >= 70 ? 'mid' : 'low') + '">' + R.pct(monthPct, 1) + '</span>' +
            '</div>' +
            '<div class="progress thick mt10"><i style="width:' + R.clampPct(monthPct) + '%"></i></div>' +
            '<div class="between mt6"><span class="tiny muted">Target ' + R.rp(ach.target) + '</span><span class="tiny muted">Sisa ' + R.rp(Math.max(0, ach.target - ach.real)) + '</span></div>' +
            '<div class="ach-note">' + R.icon('info') + '<span>' + R.esc(monthlyInsight(ach, user)) + '</span></div>' +
          '</div>' +
        '</div>' : '') +

      /* misi harian */
      (home.misi.length ?
        '<div class="section">' +
          '<div class="section-head"><h2><span class="bar"></span>Misi Harian</h2><span class="tiny muted">Target per divisi</span></div>' +
          '<div class="misi-grid">' +
            home.misi.map((m, i) =>
              '<div class="misi-card m' + (i % 3) + '">' +
                '<span class="misi-div">' + R.esc(m.label) + '</span>' +
                '<span class="misi-val">' + R.esc(m.value) + '</span>' +
                '<span class="misi-sub">target hari ini</span>' +
              '</div>').join('') +
          '</div>' +
        '</div>' : '') +

      /* layanan */
      '<div class="section">' +
        '<div class="section-head"><h2><span class="bar"></span>Layanan Utama</h2><span class="tiny muted">' + menus.length + ' menu</span></div>' +
        '<div class="menu-grid">' +
          menus.map((m) =>
            '<button class="menu-tile" data-nav="' + m.route + '" style="--tile:' + m.color + ';--tile-soft:' + m.soft + '">' +
              '<span class="tile-ic">' + R.icon(m.icon) + '</span>' +
              '<span><span class="tile-t">' + R.esc(m.title) + '</span><br><span class="tile-s">' + R.esc(m.sub) + '</span></span>' +
            '</button>').join('') +
        '</div>' +
      '</div>' +

      '<div class="home-foot">' +
        '<img src="assets/raya-logo.webp" alt="RAYA">' +
        '<span>RAYA · Heroes Medan Raya</span>' +
        '<span class="tiny muted">Terakhir sinkron ' + R.fmtDate(new Date(), { time: true }) + '</span>' +
      '</div>';

    bindChart(view, home.trend);

    const refresh = R.$('#homeRefresh', view);
    if (refresh) refresh.onclick = async () => {
      refresh.classList.add('spinning');
      try {
        await R.getHome(true);
        R.toast('Data terbaru dimuat.');
        R.nav('home');
      } catch (e) {
        R.toast(e.message || 'Gagal memperbarui data.', 'error');
      } finally {
        refresh.classList.remove('spinning');
      }
    };

    // Background refresh when cache is older than 45s, without blocking.
    if (Date.now() - home.at > 45000) {
      R.data.home(user, true).then((fresh) => {
        fresh.at = Date.now();
        R.homeCache = fresh;
        if (S.route.name === 'home') {
          const current = R.$('#homeRefresh', view);
          if (current) current.dataset.stale = '1';
        }
      }).catch(() => {});
    }
  });
})();
