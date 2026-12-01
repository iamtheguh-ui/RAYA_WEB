/* ==========================================================================
   RAYA Web — Data screens
   Score Card · Rekap Depo · ROA · Laporan · Loyalti · Insentif · Heroes
   ========================================================================== */
(function () {
  'use strict';
  const R = window.RAYA;
  const S = R.state;
  const D = R.data;

  const sameDepo = (a, b) =>
    R.normDepo(a).toUpperCase() !== '' && R.normDepo(a).toUpperCase() === R.normDepo(b).toUpperCase();

  function loading(view, n) {
    let html = '';
    for (let i = 0; i < (n || 3); i++) html += '<div class="skeleton sk-card" style="height:' + (i === 0 ? 120 : 86) + 'px"></div>';
    view.innerHTML = html;
  }

  function emptyState(icon, title, msg, action) {
    return '<div class="empty-state"><div class="es-ic">' + R.icon(icon) + '</div><h4>' + R.esc(title) +
      '</h4><p>' + R.esc(msg) + '</p>' + (action || '') + '</div>';
  }

  function errState(msg) {
    return '<div class="info-banner red">' + R.icon('alert') + '<span>' + R.esc(msg) + '</span></div>';
  }

  function metricCard(label, value, opts) {
    const o = opts || {};
    return '<div class="metric ' + (o.cls || '') + '"><span class="k">' + R.esc(label) +
      '</span><span class="v">' + (o.raw ? value : R.esc(value)) + '</span>' +
      (o.sub ? '<span class="s">' + R.esc(o.sub) + '</span>' : '') + '</div>';
  }

  function metricGrid(pairs, max) {
    const list = max ? pairs.slice(0, max) : pairs;
    return '<div class="metric-grid">' + list.map((p) => metricCard(p[0], p[1])).join('') + '</div>';
  }

  function pctTone(pct) {
    const n = Number(pct) || 0;
    if (n >= 100) return 'good';
    if (n >= 70) return 'mid';
    return 'low';
  }

  /* ==========================================================================
     SCORE CARD
     ========================================================================== */
  function groupName(g) { return String(g.category || 'DETAIL').trim().toUpperCase(); }

  function scoreGroups(groups) {
    return groups.map((g) => {
      const metrics = g.metrics
        .map((m) => [String(m[0]).trim(), String(m[1]).trim()])
        .filter((m) => m[0] && m[1] && m[1] !== '-');
      if (!metrics.length) return '';
      return '<div class="sc-group">' +
        '<div class="sc-group-head"><i></i><span>' + R.esc(groupName(g)) + '</span></div>' +
        '<div class="sc-metrics">' +
          metrics.map((m) => '<div class="sc-metric"><span class="sm-k">' + R.esc(m[0]) +
            '</span><span class="sm-v">' + R.esc(m[1]) + '</span></div>').join('') +
        '</div>' +
      '</div>';
    }).join('');
  }

  function openScoreSheet(card) {
    R.sheet(
      '<div class="modal-head"><div><h3>' + R.esc(card.nama || card.kode) + '</h3>' +
        '<p>' + R.esc(card.kode) + ' · ' + R.esc(R.normDepo(card.depo) || '-') + '</p></div>' +
        '<button class="modal-x" data-close aria-label="Tutup">' + R.iconSvg('x') + '</button></div>' +
      scoreGroups(card.groups),
      {}
    );
  }

  R.defineScreen('scorecard', async function (route, view) {
    const user = S.user;
    R.header({ title: 'Score Card', kicker: 'MONITORING PENCAPAIAN' });
    loading(view, 3);
    let cards = [];
    try {
      cards = await D.scorecards();
    } catch (e) {
      view.innerHTML = errState('Gagal memuat Score Card: ' + (e.message || e)) +
        '<button class="btn btn-ghost btn-block mt14" data-nav="home">Kembali</button>';
      return;
    }
    if (!cards.length) {
      view.innerHTML = emptyState('analytics', 'Score Card belum tersedia', 'Data pencapaian belum dapat dibaca dari server.');
      return;
    }

    if (user.isManager) {
      view.innerHTML =
        '<div class="info-strip">' + R.icon('info') + '<span>Mode manager: menampilkan seluruh salesman cabang. Ketuk kartu untuk melihat rincian metrik.</span></div>' +
        '<div class="search-box">' + R.icon('search', 'sb-ic') +
          '<input id="scSearch" placeholder="Cari nama atau kode sales…" autocomplete="off">' +
        '</div>' +
        '<div id="scList"></div>';
      const input = R.$('#scSearch', view);
      const list = R.$('#scList', view);
      const draw = (q) => {
        const term = String(q || '').toLowerCase();
        const rows = cards.filter((c) =>
          !term || String(c.nama).toLowerCase().includes(term) ||
          String(c.kode).toLowerCase().includes(term) || String(c.depo).toLowerCase().includes(term));
        list.innerHTML = rows.length ? rows.map((c, i) =>
          '<button class="rekap-card" data-card="' + i + '" style="display:block;width:100%;text-align:left">' +
            '<div class="between"><div style="min-width:0"><h4>' + R.esc(c.nama || c.kode) + '</h4>' +
              '<p class="tiny muted">' + R.esc(c.kode) + ' · ' + R.esc(R.normDepo(c.depo) || '-') + '</p></div>' +
              '<span class="chip green">' + c.groups.length + ' grup</span></div>' +
          '</button>').join('')
          : emptyState('search', 'Tidak ditemukan', 'Tidak ada salesman yang cocok dengan pencarian.');
        R.$$('[data-card]', list).forEach((b) => {
          b.onclick = () => openScoreSheet(rows[+b.dataset.card]);
        });
      };
      draw('');
      if (input) input.oninput = R.debounce(() => draw(input.value), 180);
      return;
    }

    const clean = (v) => String(v || '').trim().replace(/\.0$/, '').toLowerCase();
    const mine = cards.find((c) => clean(c.kode) === clean(user.kode));
    if (!mine) {
      view.innerHTML = emptyState('analytics', 'Belum ada Score Card', 'Akun ' + user.kode + ' belum memiliki data pencapaian pada sheet Score Card.');
      return;
    }

    const omsetGroup = mine.groups.find((g) => /OMSET|DIV/i.test(groupName(g)));
    const findMetric = (label) => {
      if (!omsetGroup) return '';
      const hit = omsetGroup.metrics.find((m) => String(m[0]).trim().toUpperCase() === label);
      return hit ? String(hit[1]).trim() : '';
    };
    const target = R.parseNum(findMetric('TARGET'));
    const real = R.parseNum(findMetric('REAL'));
    const pctRaw = findMetric('%').replace('%', '');
    const pct = R.parseNum(pctRaw) || (target > 0 ? (real / target) * 100 : 0);

    view.innerHTML =
      '<div class="sc-hero">' +
        '<span class="sch-k">SCORE CARD PRIBADI</span>' +
        '<h2>' + R.esc(user.nama) + '</h2>' +
        '<p>' + R.esc(user.kode) + ' · ' + R.esc(R.normDepo(user.depo) || '-') + ' · ' + R.esc(user.level || 'SALES') + '</p>' +
        '<div class="sch-badges"><span class="chip">' + R.esc(R.fmtDate(new Date(), { month: true })) + '</span>' +
          '<span class="chip">' + mine.groups.length + ' grup metrik</span></div>' +
        (target > 0 ?
          '<div class="hero-bar" style="margin-top:13px;position:relative"><i style="width:' + R.clampPct(pct) + '%"></i></div>' +
          '<div style="position:relative;display:flex;justify-content:space-between;margin-top:6px;font-size:9px;color:rgba(255,255,255,.65)">' +
            '<span>Real ' + R.rpShort(real) + '</span><span>Target ' + R.rpShort(target) + '</span></div>' : '') +
      '</div>' +
      (target > 0 ?
        '<div class="metric-grid" style="margin-bottom:12px">' +
          metricCard('Pencapaian', R.pct(pct, 1), { cls: 'accent' }) +
          metricCard('Sisa Target', R.rpShort(Math.max(0, target - real)), { cls: 'gold' }) +
        '</div>' : '') +
      '<div class="section-label" style="margin:14px 0 10px">Rincian Metrik</div>' +
      scoreGroups(mine.groups) +
      '<div class="pull-hint">' + R.icon('info') + 'Data Score Card hanya untuk akun yang sedang login.</div>';
  });

  /* ==========================================================================
     REKAP DEPO
     ========================================================================== */
  function rekapWaText(user, groups) {
    const depoName = R.normDepo(user.depo);
    const todayStr = R.fmtDate(new Date(), { day: true });
    const totalT = groups.reduce((n, g) => n + g.target, 0);
    const totalR = groups.reduce((n, g) => n + g.real, 0);
    const totalPct = totalT > 0 ? (totalR / totalT) * 100 : 0;
    const totalTe = groups.reduce((n, g) => n + g.targetEc, 0);
    const totalRe = groups.reduce((n, g) => n + g.realEc, 0);
    const lines = ['*REKAP OMSET HARIAN*', 'Depo: ' + depoName, 'Tanggal: ' + todayStr];
    groups.forEach((g) => {
      lines.push('');
      lines.push('*' + g.divisi + '*');
      lines.push('Target: ' + R.rp(g.target));
      lines.push('Real: ' + R.rp(g.real));
      lines.push('Ach: ' + R.fmtNum(g.pct, 1) + '%');
      lines.push('EC: ' + g.realEc + '/' + g.targetEc);
    });
    lines.push('');
    lines.push('*TOTAL DEPO*');
    lines.push('Target: ' + R.rp(totalT));
    lines.push('Real: ' + R.rp(totalR));
    lines.push('Ach: ' + R.fmtNum(totalPct, 1) + '%');
    lines.push('EC: ' + totalRe + '/' + totalTe);
    return lines.join('\n');
  }

  R.defineScreen('rekap-depo', async function (route, view) {
    const user = S.user;
    R.header({ title: 'Rekap Depo', kicker: 'OMSET HARIAN' });

    if (!(user.isAss || user.isSpv || user.isManager)) {
      view.innerHTML = emptyState('lock', 'Akses terbatas', 'Rekap Depo hanya tersedia untuk ASS / SPV / Manager depo.');
      return;
    }

    loading(view, 3);
    let rows = [], users = [];
    const results = await Promise.allSettled([D.realtime(true), D.users()]);
    if (results[0].status === 'fulfilled') rows = results[0].value;
    if (results[1].status === 'fulfilled') users = results[1].value;

    const depoRows = rows.filter((r) => sameDepo(r.depo, user.depo) && String(r.nama || '').includes('-'));
    if (!depoRows.length) {
      view.innerHTML = emptyState('share', 'Belum ada data omset depo', 'Data realtime untuk ' + R.normDepo(user.depo) + ' belum tersedia hari ini.');
      return;
    }

    const map = new Map();
    depoRows.forEach((r) => {
      const key = String(r.div || r.nama.split('-')[0] || 'LAINNYA').trim().toUpperCase() || 'LAINNYA';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(r);
    });
    const groups = Array.from(map.entries()).map(([divisi, list]) => {
      const target = list.reduce((n, r) => n + r.target, 0);
      const real = list.reduce((n, r) => n + r.real, 0);
      const targetEc = list.reduce((n, r) => n + r.targetEc, 0);
      const realEc = list.reduce((n, r) => n + r.realEc, 0);
      return {
        divisi, rows: list.sort((a, b) => String(a.nama).localeCompare(String(b.nama))),
        target, real, targetEc, realEc,
        pct: target > 0 ? (real / target) * 100 : 0,
        pctEc: targetEc > 0 ? (realEc / targetEc) * 100 : 0
      };
    }).sort((a, b) => a.divisi.localeCompare(b.divisi));

    const totalT = groups.reduce((n, g) => n + g.target, 0);
    const totalR = groups.reduce((n, g) => n + g.real, 0);
    const totalPct = totalT > 0 ? (totalR / totalT) * 100 : 0;
    const totalTe = groups.reduce((n, g) => n + g.targetEc, 0);
    const totalRe = groups.reduce((n, g) => n + g.realEc, 0);
    const wa = D.waForDepo(users, user) || '';
    const waText = rekapWaText(user, groups);

    view.innerHTML =
      '<div class="depo-summary">' +
        '<span class="ds-k">DEPO PERFORMANCE · ' + R.esc(R.fmtDate(new Date(), { short: true }).toUpperCase()) + '</span>' +
        '<div class="ds-v mono">' + R.rp(totalR) + '</div>' +
        '<div class="tiny" style="position:relative;color:rgba(255,255,255,.66);margin-top:2px">' + R.pct(totalPct, 1) +
          ' dari target ' + R.rpShort(totalT) + '</div>' +
        '<div class="hero-bar" style="position:relative;margin-top:11px"><i style="width:' + R.clampPct(totalPct) + '%"></i></div>' +
        '<div class="ds-row">' +
          '<div><span>TARGET</span><b>' + R.rpShort(totalT) + '</b></div>' +
          '<div><span>REAL</span><b>' + R.rpShort(totalR) + '</b></div>' +
          '<div><span>EC</span><b>' + totalRe + '/' + totalTe + '</b></div>' +
        '</div>' +
      '</div>' +
      '<div class="info-strip">' + R.icon('whatsapp') +
        '<span>' + (wa ? 'Rekap akan dikirim ke WA <b>' + R.esc(wa) + '</b> (nomor pada kolom WhatsApp akun / supervisor depo).' : 'Nomor WhatsApp tujuan belum tersedia di sheet user. Hubungi admin cabang.') + '</span></div>' +
      '<div class="section-label" style="margin-bottom:10px">Rincian per Divisi</div>' +
      groups.map((g) =>
        '<div class="div-card">' +
          '<div class="div-head">' +
            '<span class="div-badge">' + R.esc(g.divisi.slice(0, 3)) + '</span>' +
            '<div><h4>' + R.esc(g.divisi) + '</h4><span>' + g.rows.length + ' sales</span></div>' +
            '<span class="div-pct">' + R.pct(g.pct, 1) + '</span>' +
          '</div>' +
          '<div class="progress thin" style="margin-bottom:8px"><i style="width:' + R.clampPct(g.pct) + '%"></i></div>' +
          '<div class="metric-grid" style="margin-bottom:6px">' +
            metricCard('Target', R.rpShort(g.target)) +
            metricCard('Real', R.rpShort(g.real)) +
            metricCard('EC', g.realEc + ' / ' + g.targetEc) +
            metricCard('EC %', R.pct(g.pctEc, 0)) +
          '</div>' +
          '<div style="margin-top:7px">' +
            g.rows.map((r) => {
              const rp = r.target > 0 ? (r.real / r.target) * 100 : 0;
              return '<div class="sales-line">' +
                '<span style="width:7px;height:7px;border-radius:50%;background:' + (rp >= 100 ? '#17c987' : rp >= 70 ? '#f3b64a' : '#e5484d') + ';flex:0 0 auto"></span>' +
                '<span class="sl-name">' + R.esc(r.nama) + '</span>' +
                '<span class="sl-val">' + R.rpShort(r.real) + '</span>' +
                '<span class="sl-pct ' + (rp >= 100 ? 'good' : '') + '">' + R.pct(rp, 0) + '</span>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>').join('') +
      '<button class="btn btn-primary btn-block" id="waSend" style="height:50px;margin-top:6px">' +
        R.icon('whatsapp') + 'KIRIM REKAP VIA WHATSAPP</button>' +
      '<button class="btn btn-ghost btn-block" id="waCopy" style="margin-top:8px">' + R.icon('copy') + 'Salin Teks Rekap</button>';

    const send = R.$('#waSend', view);
    if (send) send.onclick = () => {
      if (!wa) {
        R.toast('Nomor WhatsApp tujuan belum tersedia.', 'error');
        return;
      }
      window.open(R.waLink(wa, waText), '_blank');
    };
    const copy = R.$('#waCopy', view);
    if (copy) copy.onclick = async () => {
      const ok = await R.clip(waText);
      R.toast(ok ? 'Teks rekap disalin.' : 'Gagal menyalin teks.', ok ? '' : 'error');
    };
  });

  /* ==========================================================================
     ROA / MONITORING
     ========================================================================== */
  function roaMetricPairs(item) {
    return item.metrics.map((m) => [String(m[0]).trim(), String(m[1]).trim()]).filter((m) => m[0] && m[1]);
  }

  function openRoaSheet(item) {
    const pairs = roaMetricPairs(item);
    R.sheet(
      '<div class="modal-head"><div><h3>' + R.esc(item.namaToko || item.kodeToko) + '</h3>' +
        '<p>' + R.esc(item.kodeToko) + ' · ' + R.esc(item.sales || '-') + '<br>' +
        R.esc(R.normDepo(item.depo)) + ' · Rayon ' + R.esc(item.rayon || '-') + ' · ' + R.esc(item.cycle || '-') + '</p></div>' +
        '<button class="modal-x" data-close aria-label="Tutup">' + R.iconSvg('x') + '</button></div>' +
      '<div class="metric-grid">' + pairs.map((p) => metricCard(p[0], p[1])).join('') + '</div>',
      {}
    );
  }

  R.defineScreen('roa', async function (route, view) {
    const user = S.user;
    R.header({ title: 'ROA Monitoring', kicker: 'MONITORING TOKO' });
    loading(view, 3);

    const todayCycle = R.cycleToday();
    const cycleList = ['M1', 'M2C13', 'M2C24'];
    let cycle = route.parts[0] && cycleList.includes(route.parts[0]) ? route.parts[0] : todayCycle;
    let query = '';
    let result = { items: [], usedCycle: cycle, fallback: false };

    async function load(c) {
      view.innerHTML = '<div class="skeleton sk-card" style="height:70px"></div><div class="skeleton sk-card" style="height:120px"></div><div class="skeleton sk-card" style="height:160px"></div>';
      try {
        result = await D.roa(user, c);
      } catch (e) {
        view.innerHTML = errState('Gagal memuat ROA: ' + (e.message || e));
        return;
      }
      draw();
    }

    function filtered() {
      const q = query.trim().toLowerCase();
      if (!q) return result.items;
      return result.items.filter((it) => {
        if (String(it.namaToko).toLowerCase().includes(q) || String(it.kodeToko).toLowerCase().includes(q) ||
          String(it.sales).toLowerCase().includes(q)) return true;
        return it.metrics.some((m) => String(m[0]).toLowerCase().includes(q) || String(m[1]).toLowerCase().includes(q));
      });
    }

    function draw() {
      const items = filtered();
      const rayon = R.rayonToday();
      const info = !result.items.length
        ? 'Tidak ada data untuk akun ini pada rayon ' + (rayon || '-')
        : result.fallback
          ? 'Cycle ' + cycle + ' kosong — menampilkan ' + result.usedCycle + ' • ' + result.items.length + ' outlet'
          : 'Rayon ' + (rayon || '-') + ' • Cycle ' + result.usedCycle + ' • ' + result.items.length + ' outlet';

      view.innerHTML =
        '<div class="card pad-sm" style="margin-bottom:11px">' +
          '<div class="between"><div><span class="tiny muted strong">HARI INI</span>' +
            '<div style="font-size:16px;font-weight:800;color:var(--green-deep);letter-spacing:.02em">' + R.esc(rayon || 'SEMUA RAYON') + '</div></div>' +
            '<div style="text-align:right"><span class="tiny muted strong">CYCLE</span>' +
            '<div style="font-size:12px;font-weight:800;color:var(--emerald-900)">' + R.esc(result.usedCycle) + '</div></div>' +
          '</div>' +
          '<div class="tabs" style="margin-top:10px">' +
            cycleList.map((c) => '<button class="tab ' + (cycle === c ? 'is-active' : '') + '" data-cycle="' + c + '">' + c +
              (c === todayCycle ? '<span class="count">HARI INI</span>' : '') + '</button>').join('') +
          '</div>' +
        '</div>' +
        '<div class="info-strip">' + R.icon('info') + '<span>' + R.esc(info) + '</span></div>' +
        '<div class="search-box">' + R.icon('search', 'sb-ic') +
          '<input id="roaSearch" placeholder="Cari outlet, sales, atau metrik…" value="' + R.esc(query) + '" autocomplete="off">' +
          (query ? '<button class="sb-clear" id="roaClear">' + R.icon('x') + '</button>' : '') +
        '</div>' +
        (items.length ? items.map((it) =>
          '<div class="mon-item">' +
            '<div class="mon-head"><div style="min-width:0;flex:1">' +
              '<span class="mon-kode">' + R.esc(it.kodeToko) + '</span>' +
              '<h4>' + R.esc(it.namaToko || '-') + '</h4>' +
              '<div class="tiny muted" style="margin-top:1px">' + R.esc(it.sales || '-') + '</div>' +
            '</div>' +
            '<button class="pill-btn" data-roa="' + R.esc(it.kodeToko) + '">' + R.icon('info') + 'Detail</button></div>' +
            '<div class="mon-tags"><span class="chip">' + R.esc(R.normDepo(it.depo) || '-') + '</span>' +
              '<span class="chip dark">' + R.esc(it.rayon || '-') + '</span>' +
              '<span class="chip violet">' + R.esc(it.cycle || '-') + '</span></div>' +
            '<div class="mon-metrics">' +
              roaMetricPairs(it).slice(0, 4).map((p) =>
                '<div class="mon-m"><span>' + R.esc(p[0]) + '</span><b>' + R.esc(p[1]) + '</b></div>').join('') +
            '</div>' +
          '</div>').join('')
          : emptyState('barChart', 'Tidak ada outlet', 'Coba pilih cycle lain atau ubah kata kunci pencarian.')) +
        '<div class="pull-hint">' + R.icon('info') + 'Rayon mengikuti jadwal kunjungan hari ini.</div>';

      R.$$('[data-cycle]', view).forEach((b) => {
        b.onclick = () => { cycle = b.dataset.cycle; load(cycle); };
      });
      const search = R.$('#roaSearch', view);
      if (search) search.oninput = R.debounce(() => {
        query = search.value;
        draw();
        const next = R.$('#roaSearch', view);
        if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
      }, 220);
      const clear = R.$('#roaClear', view);
      if (clear) clear.onclick = () => { query = ''; draw(); };
      R.$$('[data-roa]', view).forEach((b) => {
        b.onclick = () => {
          const item = result.items.find((x) => String(x.kodeToko) === b.dataset.roa);
          if (item) openRoaSheet(item);
        };
      });
    }

    await load(cycle);
  });

  /* ==========================================================================
     LAPORAN
     ========================================================================== */
  function laporanGroups(laporan) {
    return (laporan ? laporan.groups : []).filter((g) => String(g.category).toUpperCase().indexOf('IDENTITAS') < 0);
  }

  R.defineScreen('laporan', async function (route, view) {
    const user = S.user;
    R.header({ title: 'Laporan', kicker: 'LAPORAN SORE' });
    loading(view, 3);
    let all = [];
    try {
      all = await D.laporan(user);
    } catch (e) {
      view.innerHTML = errState('Gagal memuat laporan: ' + (e.message || e));
      return;
    }

    if (user.isAss || user.isManager) {
      if (!all.length) {
        view.innerHTML = emptyState('doc', 'Belum ada laporan tim', 'Data laporan untuk depo ini belum tersedia pada sheet.');
        return;
      }
      view.innerHTML =
        '<div class="info-strip">' + R.icon('info') + '<span>Mode ' + (user.isManager ? 'manager' : 'ASS') +
          ': menampilkan laporan seluruh sales' + (user.isManager ? ' cabang' : ' depo') + '. Ketuk untuk melihat rincian.</span></div>' +
        all.map((l, i) => {
          const grps = laporanGroups(l);
          const filled = grps.reduce((n, g) => n + g.fields.filter((f) => String(f.value).trim()).length, 0);
          const total = grps.reduce((n, g) => n + g.fields.length, 0);
          return '<button class="rekap-card" data-lap="' + i + '" style="display:block;width:100%;text-align:left">' +
            '<div class="between"><div style="min-width:0"><h4>' + R.esc(l.nama || l.kode) + '</h4>' +
              '<p class="tiny muted">' + R.esc(l.kode) + ' · ' + R.esc(R.normDepo(l.depo) || '-') + '</p></div>' +
              '<span class="chip ' + (filled ? 'green' : 'warn') + '">' + filled + '/' + total + ' terisi</span></div>' +
          '</button>';
        }).join('');
      R.$$('[data-lap]', view).forEach((b) => {
        b.onclick = () => {
          const l = all[+b.dataset.lap];
          R.sheet(
            '<div class="modal-head"><div><h3>' + R.esc(l.nama || l.kode) + '</h3>' +
              '<p>' + R.esc(l.kode) + ' · ' + R.esc(R.normDepo(l.depo) || '-') + '</p></div>' +
              '<button class="modal-x" data-close aria-label="Tutup">' + R.iconSvg('x') + '</button></div>' +
            laporanGroups(l).map((g) =>
              '<div class="sc-group"><div class="sc-group-head"><i></i><span>' + R.esc(String(g.category).trim().toUpperCase()) + '</span></div>' +
                '<div class="sc-metrics">' + g.fields.map((f) =>
                  '<div class="sc-metric"><span class="sm-k">' + R.esc(f.label) + '</span><span class="sm-v">' +
                  (String(f.value).trim() ? R.esc(f.value) : '—') + '</span></div>').join('') + '</div></div>').join(''),
            {}
          );
        };
      });
      return;
    }

    const mine = all.find((l) => String(l.kode).replace(/\.0$/, '') === String(user.kode).trim()) || all[0];
    if (!mine) {
      view.innerHTML = emptyState('doc', 'Laporan belum tersedia', 'Akun ' + user.kode + ' belum memiliki baris laporan pada sheet.');
      return;
    }

    const groups = laporanGroups(mine);
    const values = {};
    const extraOffsets = {};
    groups.forEach((g) => g.fields.forEach((f) => {
      values[f.offset] = String(f.value || '');
      if (f.extra) extraOffsets[f.offset] = true;
    }));

    view.innerHTML =
      '<div class="profile-hero" style="padding:18px;text-align:left">' +
        '<div style="position:relative;display:flex;align-items:center;gap:12px">' +
          '<span class="avatar lg" style="background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.18);color:#fff">' +
            R.icon('doc') + '</span>' +
          '<div><h2 style="margin:0;font-size:16px">' + R.esc(mine.nama || user.nama) + '</h2>' +
            '<p class="ph-sub">' + R.esc(mine.kode || user.kode) + ' · ' + R.esc(R.normDepo(mine.depo || user.depo)) + '</p>' +
            '<div class="ph-chips" style="justify-content:flex-start"><span class="chip">' + R.esc(R.fmtDate(new Date(), { day: true })) + '</span></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="info-strip">' + R.icon('info') + '<span>Isi angka realisasi sore ini. Kosongkan bila belum ada. Data dikirim ke sheet Laporan Sore.</span></div>' +
      groups.map((g) =>
        '<div class="form-section">' +
          '<div class="form-section-head"><span class="fs-ic">' + R.icon('analytics') + '</span><h3>' +
            R.esc(String(g.category).trim().toUpperCase()) + '</h3><span>' + g.fields.length + ' kolom</span></div>' +
          '<div class="form-grid">' +
            g.fields.map((f) => '<label class="field"><span class="lbl">' + R.esc(f.label) + '</span>' +
              '<input class="input" data-off="' + f.offset + '" inputmode="decimal" value="' + R.esc(f.value) + '" placeholder="0"></label>').join('') +
          '</div>' +
        '</div>').join('') +
      '<button class="btn btn-primary btn-block" id="lapSend" style="height:50px;margin-bottom:12px">' +
        R.icon('send') + 'KIRIM LAPORAN SEKARANG</button>';

    R.$$('[data-off]', view).forEach((inp) => {
      inp.oninput = () => { values[inp.dataset.off] = inp.value; };
    });

    const btn = R.$('#lapSend', view);
    btn.onclick = async () => {
      if (btn.disabled) return;
      const anyFilled = Object.keys(values).some((k) => String(values[k]).trim());
      if (!anyFilled) { R.toast('Isi minimal satu kolom laporan.', 'error'); return; }
      const yes = await R.confirm({ title: 'Kirim laporan?', message: 'Laporan sore akan dikirim ke sheet dan tidak dapat diedit dari sini.', yes: 'Kirim' });
      if (!yes) return;
      btn.disabled = true;
      const label = btn.innerHTML;
      btn.innerHTML = '<span class="spinner" style="border-color:rgba(255,255,255,.3);border-top-color:#fff"></span>MENGIRIM…';
      // Map form values to 9-column LS sheet format (gid 1184629556):
      // col_0=Waktu, col_1=Depo, col_2=KodeSales, col_3=NamaSales,
      // col_4=Brand(EC), col_5=ECValue, col_6=Omset, col_7=IPT, col_8=NOO
      const primaryBrand = Object.keys(values).find(
        k => /^NXC|^CSD|^WFR-E02K|^NXT/.test(k)
      );
      const primaryEc = primaryBrand ? String(values[primaryBrand] || '').trim() : '';
      const omsetVal = Object.keys(values).find(
        k => /^WFR-E05K|^EC WFR-E05K|IPT WFR-E02K/.test(k) && String(values[k] || '').trim()
      );
      const iptVal = Object.keys(values).find(
        k => /^IPT WAFER 2k|^BMA|^PTA|^TIDAK ADA UANG/.test(k) && String(values[k] || '').trim()
      );
      const nooVal = Object.keys(values).find(
        k => k === 'NOO' || (k.includes('NOO') && String(values[k] || '').trim())
      );
      const formValues = {
        'col_0': R.fmtDate(new Date(), { iso: true }),  // Waktu ISO format
        'col_1': (values['depo'] || values['Depo'] || '').trim(),
        'col_2': user.kode,
        'col_3': user.nama || '',
        'col_4': primaryBrand || 'KSNI',              // Brand/EC code
        'col_5': primaryEc || '',                     // EC value
        'col_6': omsetVal ? String(values[omsetVal] || '').trim() : '',  // Omset
        'col_7': iptVal ? String(values[iptVal] || '').trim() : '',      // IPT
        'col_8': nooVal ? String(values[nooVal] || '').trim() : '',      // NOO
      };
      const params = { sheet: 'LS', kodeSales: user.kode };
      Object.keys(formValues).forEach((k) => {
        const val = String(formValues[k] || '').trim();
        if (!val) return;
        params['col_' + k] = val;
      });
      const res = await R.api.legacy(params);
      const success = res.ok && (!res.json || res.json.success !== false);
      if (success) {
        R.toast('Laporan sore terkirim.');
        D.clearCache();
      } else {
        R.toast((res.json && res.json.message) || 'Gagal mengirim laporan.', 'error');
      }
      btn.disabled = false;
      btn.innerHTML = label;
    };
  });

  /* ==========================================================================
     LOYALTI
     ========================================================================== */
  function loyaltyCardPencapaian(it) {
    return '<div class="rekap-card">' +
      '<div class="between" style="align-items:flex-start">' +
        '<div style="min-width:0"><h4>' + R.esc(it.namaOutlet || it.kodeOutlet) + '</h4>' +
          '<p class="tiny muted">' + R.esc(it.kodeOutlet) + ' · ' + R.esc(it.depo || '-') + '</p></div>' +
        '<span class="ach-badge ' + pctTone(it.pct) + '" style="padding:4px 8px;border-radius:8px;font-size:9.5px;font-weight:800">' +
          R.pct(it.pct, 1) + '</span>' +
      '</div>' +
      '<div class="progress thin" style="margin-top:9px"><i style="width:' + R.clampPct(it.pct) + '%"></i></div>' +
      '<div class="between" style="margin-top:5px"><span class="tiny muted">Real ' + R.rpShort(it.real) + '</span>' +
        '<span class="tiny muted">Target ' + R.rpShort(it.target) + '</span></div>' +
      (it.kekurangan < 0 ? '<div class="tiny" style="margin-top:4px;color:var(--danger);font-weight:700">Kurang ' + R.rp(Math.abs(it.kekurangan)) + '</div>' : '') +
      '<div class="metric-grid" style="margin-top:9px">' +
        it.periods.map((p) => '<div class="metric"><span class="k">' + p.label + ' · ' + R.pct(p.pct, 0) + '</span>' +
          '<span class="v" style="font-size:12px">' + R.rpShort(p.real) + '</span>' +
          '<span class="s">dari ' + R.rpShort(p.target) + '</span></div>').join('') +
      '</div>' +
    '</div>';
  }

  function loyaltyCardPlan(it) {
    return '<div class="rekap-card">' +
      '<div class="between" style="align-items:flex-start"><div style="min-width:0">' +
        '<h4>' + R.esc(it.namaOutlet || it.kodeOutlet) + '</h4>' +
        '<p class="tiny muted">' + R.esc(it.kodeOutlet) + ' · ' + R.esc(it.area || '-') + '</p></div>' +
        '<span class="chip">' + R.esc(it.ass || '-') + '</span></div>' +
      '<div class="metric-grid" style="margin-top:9px">' +
        metricCard('Target', R.rpShort(it.target)) +
        metricCard('Total Plan', R.rpShort(it.totalPlan || it.plan)) +
        metricCard('Real', R.rpShort(it.real), { cls: 'accent' }) +
        metricCard('Voucher', R.fmtNum(it.voucher)) +
      '</div>' +
      '<div class="between" style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--line)">' +
        '<span class="tiny muted">Total pencapaian</span><b style="font-size:12px;color:var(--emerald-900)">' + R.rp(it.total || it.real) + '</b>' +
      '</div>' +
    '</div>';
  }

  function loyaltyCardNon(it) {
    return '<div class="rekap-card">' +
      '<div class="between" style="align-items:flex-start"><div style="min-width:0">' +
        '<h4>' + R.esc(it.namaToko || it.kodeToko) + '</h4>' +
        '<p class="tiny muted">' + R.esc(it.kodeToko) + ' · ' + R.esc(R.normDepo(it.depo) || '-') + '</p></div>' +
        '<span class="ach-badge ' + pctTone(it.pct) + '" style="padding:4px 8px;border-radius:8px;font-size:9.5px;font-weight:800">' +
          R.pct(it.pct, 1) + '</span></div>' +
      '<div class="metric-grid" style="margin-top:9px">' +
        metricCard('Target', R.rpShort(it.target)) +
        metricCard('Plan', R.fmtNum(it.plan)) +
        metricCard('Real', R.rpShort(it.real), { cls: 'accent' }) +
        metricCard('Sales', it.nama || '-') +
      '</div>' +
    '</div>';
  }

  R.defineScreen('loyalty', async function (route, view) {
    const user = S.user;
    R.header({ title: 'Loyalti', kicker: 'PROGRAM TOKO' });
    loading(view, 3);
    let data = { pencapaian: [], plan: [], non: [] };
    try {
      data = await D.loyalty(user);
    } catch (e) {
      view.innerHTML = errState('Gagal memuat data loyalti: ' + (e.message || e));
      return;
    }

    const totalTarget = data.pencapaian.reduce((n, x) => n + x.target, 0);
    const totalReal = data.pencapaian.reduce((n, x) => n + x.real, 0);
    const totalPct = totalTarget > 0 ? (totalReal / totalTarget) * 100 : 0;
    let tab = 'pencapaian';
    let query = '';

    function listFor(t) {
      const src = t === 'pencapaian' ? data.pencapaian : t === 'plan' ? data.plan : data.non;
      const q = query.trim().toLowerCase();
      if (!q) return src;
      return src.filter((it) => JSON.stringify(it).toLowerCase().includes(q));
    }

    function draw() {
      const items = listFor(tab);
      view.innerHTML =
        '<div class="loyalty-hero">' +
          '<span class="lh-k">PENCAPAIAN LOYALTI</span>' +
          '<div class="lh-v mono">' + R.rp(totalReal) + '</div>' +
          '<div class="lh-s">' + R.pct(totalPct, 1) + ' dari target ' + R.rpShort(totalTarget) + ' · ' + data.pencapaian.length + ' outlet</div>' +
          '<div class="hero-bar" style="position:relative;margin-top:10px"><i style="width:' + R.clampPct(totalPct) + '%"></i></div>' +
        '</div>' +
        '<div class="seg-tabs">' +
          [['pencapaian', 'PENCAPAIAN', data.pencapaian.length], ['plan', 'PLAN', data.plan.length], ['non', 'NON PLAN', data.non.length]]
            .map(([k, label, n]) => '<button class="' + (tab === k ? 'on' : '') + '" data-ltab="' + k + '">' + label +
              '<span class="cnt">' + n + '</span></button>').join('') +
        '</div>' +
        '<div class="search-box">' + R.icon('search', 'sb-ic') +
          '<input id="loySearch" placeholder="Cari outlet atau sales…" value="' + R.esc(query) + '" autocomplete="off">' +
          (query ? '<button class="sb-clear" id="loyClear">' + R.icon('x') + '</button>' : '') +
        '</div>' +
        (items.length ? items.map((it) => tab === 'pencapaian' ? loyaltyCardPencapaian(it) : tab === 'plan' ? loyaltyCardPlan(it) : loyaltyCardNon(it)).join('')
          : emptyState('star', 'Belum ada data', 'Data ' + tab + ' belum tersedia untuk akun ini.'));

      R.$$('[data-ltab]', view).forEach((b) => {
        b.onclick = () => { tab = b.dataset.ltab; draw(); };
      });
      const search = R.$('#loySearch', view);
      if (search) search.oninput = R.debounce(() => {
        query = search.value;
        draw();
        const next = R.$('#loySearch', view);
        if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
      }, 220);
      const clear = R.$('#loyClear', view);
      if (clear) clear.onclick = () => { query = ''; draw(); };
    }
    draw();
  });

  /* ==========================================================================
     INSENTIF & HEROES
     ========================================================================== */
  function filterHeroRows(rows, user) {
    if (user.isManager) return rows;
    if (user.isAss) {
      const mine = rows.filter((r) => !r.area || sameDepo(r.area, user.depo));
      if (mine.length) return mine;
    }
    return rows;
  }

  function insentifValue(row) {
    const hit = row.metrics.find((m) => /INSENTIF/i.test(String(m[0])));
    return hit ? R.parseNum(hit[1]) : 0;
  }

  function heroMetricPairs(row) {
    return row.metrics
      .map((m) => [String(m[0]).trim(), String(m[1]).trim()])
      .filter((m) => m[0] && m[1] && m[1] !== '-');
  }

  R.defineScreen('insentif', async function (route, view) {
    const user = S.user;
    R.header({ title: 'Insentif', kicker: 'HELLO PANDA · SIMBA' });
    loading(view, 3);
    let heroes = { nabati: [], hello: [], simba: [] };
    try {
      heroes = await D.heroes(user);
    } catch (e) {
      view.innerHTML = errState('Gagal memuat insentif: ' + (e.message || e));
      return;
    }
    const hello = filterHeroRows(heroes.hello, user);
    const simba = filterHeroRows(heroes.simba, user);
    const helloTotal = hello.reduce((n, r) => n + insentifValue(r), 0);
    const simbaTotal = simba.reduce((n, r) => n + insentifValue(r), 0);

    if (!hello.length && !simba.length) {
      view.innerHTML = emptyState('wallet', 'Belum ada data insentif', 'Data Hello Panda / Simba untuk akun ini belum tersedia.');
      return;
    }

    view.innerHTML =
      '<div class="depo-summary">' +
        '<span class="ds-k">TOTAL INSENTIF</span>' +
        '<div class="ds-v mono">' + R.rp(helloTotal + simbaTotal) + '</div>' +
        '<div class="tiny" style="position:relative;color:rgba(255,255,255,.66);margin-top:2px">' +
          R.esc(R.fmtDate(new Date(), { month: true })) + '</div>' +
        '<div class="ds-row">' +
          '<div><span>HELLO PANDA</span><b>' + R.rp(helloTotal) + '</b></div>' +
          '<div><span>SIMBA</span><b>' + R.rp(simbaTotal) + '</b></div>' +
          '<div><span>OUTLET</span><b>' + (hello.length + simba.length) + '</b></div>' +
        '</div>' +
      '</div>' +
      (hello.length ? '<div class="section-label" style="margin-bottom:9px">Hello Panda</div>' +
        hello.map((r) => {
          const pairs = heroMetricPairs(r);
          return '<div class="insentif-card">' +
            '<div class="ic-head"><span class="avatar sm" style="background:var(--coral-soft);color:#b04a2e">' + R.icon('star') + '</span>' +
              '<div><h4>' + R.esc(r.nama || r.kode) + '</h4><span class="tiny muted" style="margin:0;background:none;color:var(--muted)">' + R.esc(r.kode) + ' · ' + R.esc(R.normDepo(r.area) || '-') + '</span></div>' +
              '<span>' + R.rp(insentifValue(r)) + '</span></div>' +
            '<div class="insentif-grid">' + pairs.map((p) =>
              '<div class="insentif-m ' + (/INSENTIF/i.test(p[0]) ? 'hl' : '') + '"><span>' + R.esc(p[0]) + '</span><b>' + R.esc(p[1]) + '</b></div>').join('') + '</div>' +
          '</div>';
        }).join('') : '') +
      (simba.length ? '<div class="section-label" style="margin:14px 0 9px">Simba</div>' +
        simba.map((r) => {
          const pairs = heroMetricPairs(r);
          return '<div class="insentif-card">' +
            '<div class="ic-head"><span class="avatar sm" style="background:var(--violet-soft);color:#5b4bd6">' + R.icon('bolt') + '</span>' +
              '<div><h4>' + R.esc(r.nama || r.kode) + '</h4><span class="tiny muted" style="margin:0;background:none;color:var(--muted)">' + R.esc(r.kode) + ' · ' + R.esc(R.normDepo(r.area) || '-') + '</span></div>' +
              '<span>' + R.rp(insentifValue(r)) + '</span></div>' +
            '<div class="insentif-grid">' + pairs.map((p) =>
              '<div class="insentif-m ' + (/INSENTIF/i.test(p[0]) ? 'hl' : '') + '"><span>' + R.esc(p[0]) + '</span><b>' + R.esc(p[1]) + '</b></div>').join('') + '</div>' +
          '</div>';
        }).join('') : '') +
      '<div class="pull-hint">' + R.icon('info') + 'Insentif dihitung otomatis oleh sheet monitoring cabang.</div>';
  });

  R.defineScreen('heroes', async function (route, view) {
    const user = S.user;
    R.header({ title: 'Heroes', kicker: 'MISI NABATI' });
    loading(view, 3);
    let heroes = { nabati: [], hello: [], simba: [] };
    try {
      heroes = await D.heroes(user);
    } catch (e) {
      view.innerHTML = errState('Gagal memuat misi Heroes: ' + (e.message || e));
      return;
    }
    const nabati = filterHeroRows(heroes.nabati, user);
    if (!nabati.length) {
      view.innerHTML = emptyState('sparkle', 'Misi belum tersedia', 'Data misi Nabati untuk akun ini belum tersedia.');
      return;
    }
    const totalPoint = nabati.reduce((n, r) => {
      const hit = r.metrics.find((m) => /TOTAL POINT/i.test(String(m[0])));
      return n + (hit ? R.parseNum(hit[1]) : 0);
    }, 0);

    view.innerHTML =
      '<div class="depo-summary">' +
        '<span class="ds-k">HEROES MEDAN RAYA · NABATI</span>' +
        '<div class="ds-v mono">' + R.fmtNum(totalPoint) + ' <span style="font-size:13px;font-weight:700">poin</span></div>' +
        '<div class="tiny" style="position:relative;color:rgba(255,255,255,.66);margin-top:2px">' +
          nabati.length + ' sales · update ' + R.esc(R.fmtDate(new Date(), { short: true })) + '</div>' +
      '</div>' +
      '<div class="info-strip gold">' + R.icon('sparkle') +
        '<span>Selesaikan misi harian, mingguan, dan bulanan untuk mengumpulkan poin Heroes. Data mengikuti sheet monitoring Nabati.</span></div>' +
      nabati.map((r) => {
        const pairs = heroMetricPairs(r);
        const point = pairs.find((p) => /TOTAL POINT/i.test(p[0]));
        const kelas = pairs.find((p) => /TYPE KELAS|KELAS/i.test(p[0]));
        const rest = pairs.filter((p) => p !== point && p !== kelas);
        return '<div class="rekap-card">' +
          '<div class="between" style="align-items:flex-start">' +
            '<div style="min-width:0"><h4>' + R.esc(r.nama || r.kode) + '</h4>' +
              '<p class="tiny muted">' + R.esc(r.kode) + ' · ' + R.esc(R.normDepo(r.area) || '-') + '</p></div>' +
            (kelas ? '<span class="chip gold">' + R.esc(kelas[1]) + '</span>' : '') +
          '</div>' +
          '<div class="metric-grid" style="margin-top:9px">' +
            metricCard('Total Poin', point ? point[1] : '—', { cls: 'gold' }) +
            metricCard('Misi Terpenuhi', pairs.filter((p) => /DONE|ON GOING/i.test(p[1])).length + ' / ' + pairs.length) +
          '</div>' +
          '<div class="sc-group" style="margin-top:9px;border:none;box-shadow:none">' +
            '<div class="sc-metrics">' + rest.map((p) =>
              '<div class="sc-metric"><span class="sm-k">' + R.esc(p[0]) + '</span><span class="sm-v">' + R.esc(p[1]) + '</span></div>').join('') +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('') +
      '<div class="pull-hint">' + R.icon('info') + 'Poin dan status misi diperbarui oleh tim cabang.</div>';
  });

  /* ==========================================================================
     PRICE ENGINE / SIMULASI NETTO
     ========================================================================== */
  R.defineScreen('price-engine', async function (route, view) {
    R.header({ title: 'Price Engine', kicker: 'SIMULASI HARGA NETTO' });
    loading(view, 3);
    let promo = { products: [], stores: [] };
    try {
      promo = await D.promo();
    } catch (e) {
      view.innerHTML = errState('Gagal memuat data promo: ' + (e.message || e));
      return;
    }
    if (!promo.products.length) {
      view.innerHTML = emptyState('calc', 'Data promo kosong', 'Sheet promo belum dapat dibaca atau belum berisi SKU.');
      return;
    }

    const names = [];
    promo.products.forEach((p) => { if (names.indexOf(p.nama) < 0) names.push(p.nama); });
    names.sort((a, b) => a.localeCompare(b));

    const tiersFor = (name) => promo.products.filter((p) => p.nama === name);
    const baseOf = (name) => { const t = tiersFor(name)[0]; return t ? t.hargaList : 0; };

    const cart = {};
    let storeQuery = '';
    let selectedStore = null;
    let cod = false;
    let reward = false;
    let query = '';

    function unitPotFor(name, qty) {
      if (qty <= 0) return 0;
      const pick = (n) => {
        const t = tiersFor(n).find((x) => qty >= x.minQty && qty <= x.maxQty);
        return t ? t.potongan : 0;
      };
      let pot = pick(name);
      if (/^(AHH 500|SIIP 500)$/i.test(name)) pot += pick(name + ' NEW');
      return pot;
    }

    function calc() {
      let gross = 0, potTier = 0, qty = 0;
      const lines = [];
      names.forEach((name) => {
        const q = cart[name] || 0;
        if (!q) return;
        const unitPot = unitPotFor(name, q);
        const list = baseOf(name);
        const after = (list - unitPot) * q;
        gross += list * q;
        potTier += unitPot * q;
        qty += q;
        lines.push({ name, q, list, unitPot, after, tier: tiersFor(name).find((x) => q >= x.minQty && q <= x.maxQty) || null });
      });
      const afterTier = gross - potTier;
      const codVal = cod ? afterTier * 0.01 : 0;
      const rewVal = reward && selectedStore ? (afterTier - codVal) * selectedStore.rewardPct : 0;
      const netto = afterTier - codVal - rewVal;
      return { gross, potTier, codVal, rewVal, netto, qty, lines };
    }

    function summaryHtml() {
      const s = calc();
      return '<div class="pe-summary" id="peSummary">' +
        '<div class="between" style="align-items:flex-end">' +
          '<div><span class="pes-k">ESTIMASI NETTO · ' + s.qty + ' ITEM</span>' +
            '<div class="pes-v">' + R.rp(s.netto) + '</div></div>' +
          '<button class="btn btn-gold btn-sm" id="peDetail">Rincian</button>' +
        '</div>' +
        '<div class="pes-row"><span>Gross ' + R.rp(s.gross) + '</span>' +
          '<span>Potongan -' + R.rp(s.potTier + s.codVal + s.rewVal) + '</span></div>' +
      '</div>';
    }

    function rowHtml(name) {
      const q = cart[name] || 0;
      const list = baseOf(name);
      const unitPot = unitPotFor(name, q);
      const tier = tiersFor(name).find((x) => q >= x.minQty && q <= x.maxQty);
      const activeStore = reward && selectedStore;
      const unitNet = q > 0
        ? (list - unitPot) * (cod ? 0.99 : 1) * (activeStore ? (1 - selectedStore.rewardPct) : 1)
        : 0;
      return '<div class="pe-item" data-name="' + R.esc(name) + '">' +
        '<div class="pe-main"><b>' + R.esc(name) + '</b>' +
          '<span>List ' + R.rp(list) + (tier ? ' · Tier ' + tier.minQty + '-' + (tier.maxQty >= 9999 ? 'UP' : tier.maxQty) + ' pot ' + R.rp(tier.potongan) : '') + '</span>' +
          '<div class="pe-netto">' + (q > 0 ? 'Netto ' + R.rp(unitNet) + '/pcs' : 'Isi qty untuk lihat netto') + '</div>' +
        '</div>' +
        '<div class="qty-stepper"><button data-minus="' + R.esc(name) + '">−</button>' +
          '<span data-qty="' + R.esc(name) + '">' + q + '</span>' +
          '<button data-plus="' + R.esc(name) + '">+</button></div>' +
      '</div>';
    }

    function productListHtml() {
      const q = query.trim().toLowerCase();
      const list = names.filter((n) => !q || n.toLowerCase().includes(q));
      return list.length
        ? list.map(rowHtml).join('')
        : '<div class="empty" style="padding:20px"><div class="em-ic">' + R.icon('search') + '</div><h4>SKU tidak ditemukan</h4><p>Coba kata kunci lain.</p></div>';
    }

    function draw() {
      view.innerHTML =
        '<div class="pe-hero">' +
          '<div style="display:flex;align-items:center;gap:10px;position:relative">' +
            '<span class="pe-hero-ic">' + R.icon('calc') + '</span>' +
            '<div style="flex:1"><b>Simulasi Harga Netto</b><span>Pilih toko, atur qty & lihat netto</span></div>' +
            '<div class="pe-qty-badge"><b id="peQtyTop">' + calc().qty + '</b><span>ITEM</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="form-section">' +
          '<div class="form-section-head"><span class="fs-ic">' + R.icon('store') + '</span><h3>Pilih Toko</h3><span>Untuk reward loyalti</span></div>' +
          '<div class="autocomplete" id="peStoreWrap">' +
            '<input class="input" id="peStore" placeholder="Ketik kode / nama toko…" value="' + R.esc(selectedStore ? selectedStore.kode : '') + '" autocomplete="off">' +
          '</div>' +
          '<div id="peStoreInfo">' + (selectedStore ?
            '<div class="info-strip green" style="margin:9px 0 0">' + R.icon('checkCircle') +
              '<span><b>' + R.esc(selectedStore.nama) + '</b> · Kelas ' + R.esc(selectedStore.kelas || '-') +
              ' · Reward ' + R.pct(selectedStore.rewardPct * 100, 2) + '</span></div>' : '') + '</div>' +
          '<div class="pe-toggles">' +
            '<label class="pe-toggle"><input type="checkbox" id="peCod" ' + (cod ? 'checked' : '') + '><span class="pe-switch"></span>' +
              '<span><b>COD</b><i>Diskon 1%</i></span></label>' +
            '<label class="pe-toggle ' + (!selectedStore ? 'disabled' : '') + '"><input type="checkbox" id="peReward" ' + (reward ? 'checked' : '') + '><span class="pe-switch"></span>' +
              '<span><b>REWARD</b><i>' + (selectedStore ? R.esc(selectedStore.kelas || 'Loyalti') : 'Butuh kode toko') + '</i></span></label>' +
          '</div>' +
        '</div>' +
        '<div class="search-box">' + R.icon('search', 'sb-ic') +
          '<input id="peSearch" placeholder="Cari SKU promo…" value="' + R.esc(query) + '" autocomplete="off">' +
        '</div>' +
        '<div class="form-section" style="padding:6px 13px">' +
          '<div id="peProducts">' + productListHtml() + '</div>' +
        '</div>' +
        '<div id="peSummaryWrap">' + summaryHtml() + '</div>';

      bindProducts();
      bindToggles();
      const search = R.$('#peSearch', view);
      if (search) search.oninput = R.debounce(() => {
        query = search.value;
        R.$('#peProducts', view).innerHTML = productListHtml();
        bindProducts();
        const next = R.$('#peSearch', view);
        if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
      }, 200);
      bindSummary();
      const storeInput = R.$('#peStore', view);
      if (storeInput) {
        R.attachAutocomplete(R.$('#peStoreWrap', view), storeInput, async (q) => {
          const ql = q.toLowerCase();
          return promo.stores.filter((s) => s.kode.toLowerCase().includes(ql) || s.nama.toLowerCase().includes(ql))
            .slice(0, 6).map((s) => ({ title: s.nama, sub: 'Kelas ' + (s.kelas || '-') + ' · Reward ' + R.pct(s.rewardPct * 100, 2), code: s.kode, s }));
        }, {
          inputValue: (it) => it.s.kode,
          onPick: (it) => {
            selectedStore = it.s;
            storeInput.value = it.s.kode;
            storeInput.blur();
            reward = false;
            draw();
          }
        });
        storeInput.addEventListener('change', () => {
          const match = promo.stores.find((s) => s.kode.toLowerCase() === storeInput.value.trim().toLowerCase());
          if (match) { selectedStore = match; reward = false; draw(); }
        });
      }
    }

    function refreshSummary() {
      const s = calc();
      const wrap = R.$('#peSummaryWrap', view);
      if (wrap) { wrap.innerHTML = summaryHtml(); bindSummary(); }
      const top = R.$('#peQtyTop', view);
      if (top) top.textContent = s.qty;
    }

    function refreshRow(name) {
      const el = R.$$('.pe-item', view).find((n) => n.dataset.name === name);
      if (!el) return;
      const q = cart[name] || 0;
      const span = R.$('[data-qty]', el);
      if (span) span.textContent = q;
      const list = baseOf(name);
      const unitPot = unitPotFor(name, q);
      const tier = tiersFor(name).find((x) => q >= x.minQty && q <= x.maxQty);
      const activeStore = reward && selectedStore;
      const unitNet = q > 0 ? (list - unitPot) * (cod ? 0.99 : 1) * (activeStore ? (1 - selectedStore.rewardPct) : 1) : 0;
      const sub = el.querySelector('.pe-main span');
      if (sub) sub.textContent = 'List ' + R.rp(list) + (tier ? ' · Tier ' + tier.minQty + '-' + (tier.maxQty >= 9999 ? 'UP' : tier.maxQty) + ' pot ' + R.rp(tier.potongan) : '');
      const netto = el.querySelector('.pe-netto');
      if (netto) netto.textContent = q > 0 ? 'Netto ' + R.rp(unitNet) + '/pcs' : 'Isi qty untuk lihat netto';
    }

    function bindProducts() {
      R.$$('[data-plus]', view).forEach((b) => {
        b.onclick = () => { const n = b.dataset.plus; cart[n] = (cart[n] || 0) + 1; refreshRow(n); refreshSummary(); };
      });
      R.$$('[data-minus]', view).forEach((b) => {
        b.onclick = () => {
          const n = b.dataset.minus;
          cart[n] = Math.max(0, (cart[n] || 0) - 1);
          refreshRow(n); refreshSummary();
        };
      });
    }

    function bindToggles() {
      const codEl = R.$('#peCod', view);
      if (codEl) codEl.onchange = () => {
        cod = codEl.checked;
        names.forEach((n) => { if (cart[n]) refreshRow(n); });
        refreshSummary();
      };
      const rewEl = R.$('#peReward', view);
      if (rewEl) rewEl.onchange = () => {
        if (!selectedStore) { rewEl.checked = false; R.toast('Pilih toko dulu untuk reward loyalti.', 'error'); return; }
        reward = rewEl.checked;
        names.forEach((n) => { if (cart[n]) refreshRow(n); });
        refreshSummary();
      };
    }

    function bindSummary() {
      const btn = R.$('#peDetail', view);
      if (btn) btn.onclick = () => {
        const s = calc();
        if (!s.qty) { R.toast('Isi qty produk terlebih dahulu.', 'error'); return; }
        const rowsHtml = s.lines.map((l) =>
          '<div class="pe-line"><div class="pe-line-main"><b>' + R.esc(l.name) + '</b>' +
            '<span>' + l.q + ' × ' + R.rp(l.list) + (l.unitPot ? ' · pot ' + R.rp(l.unitPot) + '/pcs' : '') +
            (l.tier ? ' · Tier ' + l.tier.minQty + '-' + (l.tier.maxQty >= 9999 ? 'UP' : l.tier.maxQty) : '') + '</span></div>' +
            '<b>' + R.rp(l.after) + '</b></div>').join('');
        R.sheet(
          '<div class="modal-head"><div><h3>Rincian Simulasi</h3><p>' + s.qty + ' item · ' + s.lines.length + ' SKU' +
            (selectedStore ? ' · ' + R.esc(selectedStore.nama) : '') + '</p></div>' +
            '<button class="modal-x" data-close aria-label="Tutup">' + R.iconSvg('x') + '</button></div>' +
          rowsHtml +
          '<div class="detail-rows" style="margin-top:12px">' +
            '<div class="detail-row"><span class="dk">Gross</span><span class="dv">' + R.rp(s.gross) + '</span></div>' +
            '<div class="detail-row"><span class="dk">Potongan tier</span><span class="dv" style="color:var(--danger)">- ' + R.rp(s.potTier) + '</span></div>' +
            (s.codVal > 0 ? '<div class="detail-row"><span class="dk">COD 1%</span><span class="dv" style="color:var(--danger)">- ' + R.rp(s.codVal) + '</span></div>' : '') +
            (s.rewVal > 0 ? '<div class="detail-row"><span class="dk">Reward loyalti</span><span class="dv" style="color:var(--danger)">- ' + R.rp(s.rewVal) + '</span></div>' : '') +
            '<div class="detail-row"><span class="dk"><b>ESTIMASI NETTO</b></span><span class="dv" style="font-size:14px">' + R.rp(s.netto) + '</span></div>' +
          '</div>',
          {}
        );
      };
    }

    draw();
  });

  // Alias used by some deep links.
  R.defineScreen('simulasi-netto', R.screens['price-engine']);
})();
