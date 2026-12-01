/* ==========================================================================
   RAYA Web — app shell, auth, router
   ========================================================================== */
(function () {
  'use strict';
  const R = window.RAYA;
  const S = (R.state = {
    user: null,
    route: { name: 'home', parts: [] },
    home: null,
    loadingHome: false,
    booted: false,
    notif: []
  });
  R.screens = {};

  /* ---------------- route registration ---------------- */
  R.defineScreen = function (name, fn) { R.screens[name] = fn; };

  R.parseHash = function () {
    const raw = (location.hash || '#/home').replace(/^#\/?/, '');
    const parts = raw.split('/').filter(Boolean);
    return { name: parts[0] || 'home', parts: parts.slice(1), raw };
  };

  R.nav = function (path, opts) {
    const target = '#/' + String(path).replace(/^#?\/?/, '');
    if (opts && opts.replace) {
      history.replaceState(null, '', target);
      renderRoute();
    } else if (location.hash === target) {
      renderRoute();
    } else {
      location.hash = target;
    }
  };
  R.back = function (fallback) {
    if (history.length > 1) history.back();
    else R.nav(fallback || 'home');
  };

  /* ---------------- header ---------------- */
  R.header = function (opts) {
    const el = R.$('#appHeader');
    const user = S.user;
    if (opts.variant === 'home') {
      const initials = R.initials(user.nama);
      const foto = R.photoFor(user);
      const photo = foto
        ? '<img src="' + R.esc(foto) + '" alt="" onerror="this.style.display=\'none\';this.parentNode.querySelector(\'.fallback\').style.display=\'grid\'"><span class="fallback" style="display:none">' + R.esc(initials) + '</span>'
        : '<span class="fallback">' + R.esc(initials) + '</span>';
      el.innerHTML =
        '<div class="hdr-home">' +
          '<div class="hdr-avatar" data-nav="profile">' + photo + '<i class="status-dot"></i></div>' +
          '<div class="hdr-greet">' +
            '<span class="hi">' + R.greeting() + ',</span>' +
            '<div class="nm">' + R.esc(user.nama) + '</div>' +
            '<div class="dp">' + R.icon('location') + R.esc(R.normDepo(user.depo)) + ' · ' + R.esc(user.level || 'SALES') + '</div>' +
          '</div>' +
          '<button class="icon-btn" data-nav="chat" aria-label="Chat admin">' + R.icon('chat') + '</button>' +
          '<button class="icon-btn" data-nav="notifications" aria-label="Notifikasi">' + R.icon('bell') +
            '<span class="dot-badge hidden" id="notifDot"></span></button>' +
        '</div>';
    } else {
      const action = opts.action || '';
      el.innerHTML =
        '<div class="hdr-page">' +
          (opts.back === false ? '' : '<button class="hdr-back" data-back aria-label="Kembali">' + R.iconSvg('back') + '</button>') +
          '<div class="hdr-titles">' +
            (opts.kicker ? '<span class="kick">' + R.esc(opts.kicker) + '</span>' : '') +
            '<h1>' + R.esc(opts.title || 'RAYA') + '</h1>' +
          '</div>' +
          '<div class="hdr-action">' + action + '</div>' +
        '</div>';
    }
    el.classList.toggle('is-scrolled', window.scrollY > 8);
  };
  R.updateHeader = function (opts) {
    if (opts) { R.header(opts); return; }
    if (S.route.name === 'home') R.header({ variant: 'home' });
  };

  /* ---------------- navigation ---------------- */
function renderNav() {
    const user = S.user;
    if (!user) { S.hideSideBar ? '' : R.$('#appShell').classList.add('hidden'); R.$('#bottomNav').classList.add('hidden'); showLogin(); return; }
    S.hideSideBar = window.innerWidth < 760 && !S.sideBarToggled;
    R.$('#bottomNav').classList.add('hidden');
    R.$('#appShell').classList.remove('hidden');
    const showLaporan = !user.isAss && !user.isManager;
    const active = S.route.name;
    const navItems = [
      { route: 'home', icon: 'home', label: 'HOME', on: active === 'home' },
      showLaporan ? { route: 'laporan', icon: 'doc', label: 'LAPORAN', on: active === 'laporan' } : null,
      { route: 'profile', icon: 'user', label: 'PROFILE', on: active === 'profile' }
    ].filter(Boolean);

    // Render bottom nav (kept for fallback/desktop if needed)
    const nav = R.$('#bottomNav');
    nav.innerHTML = navItems.map((it) =>
      '<button class="nav-item ' + (it.on ? 'is-active' : '') + '" data-nav="' + it.route + '">' +
        R.icon(it.icon) + '<span>' + it.label + '</span><i class="nav-dot"></i></button>'
    ).join('');

    // Render side bar
    const sideBar = '<div class="side-bar" id="sideBar">' +
      '<div class="hdr">' +
        '<span class="side-bar-title">RAYA</span>' +
        '<button class="close-side-bar" aria-label="Tutup menu"><i class="icon-arrow-left" aria-hidden="true"></i></button>' +
      '</div>' +
      '<div class="side-nav">' +
        navItems.map((it) =>
          '<div class="nav-item ' + (it.on ? 'is-active' : '') + '" data-nav="' + it.route + '">' +
            R.icon(it.icon) + '<span>' + it.label + '</span>' +
            (it.route !== 'home' && it.route !== 'profile' ? '<span class="side-badge">NEW</span>' : '') +
          '</div>'
        ).join('') +
      '</div>' +
    '</div>';

    // Insert side bar after header, before main content
    const header = R.$('#appHeader');
    if (header) {
      header.insertAdjacentHTML('afterend', sideBar);
    }

    // Add toggle click handlers for mobile
    const hamburger = R.$('.hamburger');
    if (hamburger) {
      hamburger.onclick = () => {
        S.sideBarToggled = !S.sideBarToggled;
        const sideBar = R.$('#sideBar');
        if (sideBar) sideBar.classList.toggle('expanded', S.sideBarToggled);
      };
    }

    const closeBtn = R.$('.close-side-bar');
    if (closeBtn) {
      closeBtn.onclick = () => {
        S.sideBarToggled = false;
        const sideBar = R.$('#sideBar');
        if (sideBar) sideBar.classList.remove('expanded');
      };
    }

    // Click outside to close on mobile
    document.addEventListener('click', (e) => {
      if (window.innerWidth < 760 && !e.target.closest('.side-bar') && !e.target.closest('.hamburger')) {
        S.sideBarToggled = false;
        const sideBar = R.$('#sideBar');
        if (sideBar) sideBar.classList.remove('expanded');
      }
    });

    // Attach data-nav handlers to side bar items
    R.$$('.side-nav .nav-item', document.querySelector('#sideBar')).forEach((el) => {
      el.onclick = () => {
        const route = el.dataset.nav;
        R.nav(route);
        if (window.innerWidth < 760) {
          S.sideBarToggled = false;
          const sb = R.$('#sideBar');
          if (sb) sb.classList.remove('expanded');
        }
      };
    });
}

  /* ---------------- router ---------------- */
  let rendering = false;
  let pendingRender = false;
  async function renderRoute() {
    if (!S.user) { showLogin(); return; }
    const route = R.parseHash();
    if (rendering) {
      pendingRender = true;
      return;
    }
    rendering = true;
    const hashAtStart = location.hash;
    S.route = route;
    renderNav();
    if (route.name !== 'home') R.header({ title: 'RAYA' });
    const view = R.$('#view');
    view.innerHTML = '<div class="skeleton sk-card" style="height:150px;margin-top:6px"></div>' +
      '<div class="skeleton sk-card" style="height:110px"></div>' +
      '<div class="skeleton sk-card" style="height:180px"></div>';
    window.scrollTo(0, 0);
    const def = R.screens[route.name] || R.screens.home;
    try {
      await def(route, view);
      view.style.animation = 'none';
      void view.offsetWidth;
      view.style.animation = '';
    } catch (e) {
      console.error(e);
      view.innerHTML = '<div class="card" style="margin-top:10px"><div class="empty"><div class="em-ic">' +
        R.icon('cloudOff') + '</div><h4>Gagal memuat halaman</h4><p>' + R.esc(e.message || e) +
        '</p><button class="btn btn-ghost btn-sm mt14" data-nav="home">Kembali ke Home</button></div></div>';
    } finally {
      rendering = false;
      renderNav();
      R.updateHeader();
      if (window.RAYA.notify) RAYA.notify.refreshDot();
      if (pendingRender || location.hash !== hashAtStart) {
        pendingRender = false;
        renderRoute();
      }
    }
  }
  R.render = renderRoute;

  /* ---------------- splash ---------------- */
  function typeSplash() {
    const target = 'Kerja cerdas, omset tuntas.';
    const el = R.$('#splashTyped');
    if (!el) return;
    let i = 0;
    el.textContent = '';
    const tick = () => {
      if (i <= target.length) {
        el.textContent = target.slice(0, i);
        i++;
        setTimeout(tick, 38 + Math.random() * 40);
      }
    };
    setTimeout(tick, 650);
  }

  function finishSplash() {
    const sp = R.$('#splash');
    if (!sp) return;
    sp.classList.add('is-out');
    setTimeout(() => sp.classList.add('hidden'), 650);
  }

  /* ---------------- login ---------------- */
  let loginTab = 'sales';
  function bindLogin() {
    const tabs = R.$('#loginTabs');
    if (!tabs) return;
    R.$$('.seg-btn', tabs).forEach((btn) => {
      btn.addEventListener('click', () => {
        loginTab = btn.dataset.tab;
        tabs.dataset.tab = loginTab;
        R.$$('.seg-btn', tabs).forEach((b) => b.classList.toggle('is-active', b === btn));
      });
    });
    R.$('#togglePass').addEventListener('click', () => {
      const inp = R.$('#loginPass');
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });
    R.$('#forgotBtn').addEventListener('click', () => {
      R.sheet('<div class="modal-head"><div><h3>Lupa Password?</h3><p>Password RAYA dikelola oleh admin cabang.</p></div>' +
        '<button class="modal-x" data-close>' + R.iconSvg('x') + '</button></div>' +
        '<div class="forgot-modal"><p>Silakan hubungi ASS / Supervisor depo Anda atau admin cabang untuk reset password. Anda juga dapat meminta bantuan melalui menu <b>Chat Admin</b> setelah masuk.</p></div>' +
        '<div class="modal-actions"><button class="btn btn-primary" data-close>Mengerti</button></div>', { center: true });
    });
    const form = R.$('#loginForm');
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      await doLogin(R.$('#loginUser').value, R.$('#loginPass').value,
        loginTab === 'ass', R.$('#rememberMe').checked);
    });
    const dateEl = R.$('#loginDate');
    if (dateEl) dateEl.textContent = R.fmtDate(new Date(), { day: true });
  }

  function loginError(msg) {
    const el = R.$('#loginError');
    el.textContent = msg;
    el.classList.remove('hidden');
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  }

  async function doLogin(kode, pass, isAssTab, remember) {
    kode = String(kode || '').trim();
    pass = String(pass || '').trim();
    const err = R.$('#loginError');
    if (err) err.classList.add('hidden');
    if (!kode || !pass) return loginError('Kode Sales dan Password tidak boleh kosong.');
    const btn = R.$('#loginBtn');
    const label = btn.querySelector('.btn-label');
    const spinner = btn.querySelector('.spinner');
    const arrow = btn.querySelector('.btn-arrow');
    btn.disabled = true;
    if (spinner) spinner.classList.remove('hidden');
    if (label) label.textContent = 'MEMPROSES…';
    if (arrow) arrow.style.display = 'none';
    try {
      const users = await R.data.users(true);
      if (!users.length) throw new Error('Gagal mengambil data user. Periksa koneksi internet.');
      const user = users.find((u) => u.kode.toLowerCase() === kode.toLowerCase());
      if (!user) throw new Error("User dengan Kode Sales '" + kode + "' tidak ditemukan.");
      if (user.pass !== pass) throw new Error('Password salah.');
      if (user.isAss !== isAssTab) {
        const target = user.isAss ? 'ASS / SPV' : 'SALES';
        throw new Error('User ini terdaftar sebagai ' + target + '. Silakan pindah tab ke ' + target + '.');
      }
      R.store.set('session', { kode, pass: remember ? pass : '', remember, tab: isAssTab ? 'ass' : 'sales' });
      R.store.set('user', user);
      enterApp(user, true);
      R.toast('Selamat datang, ' + user.nama.split(' ')[0] + '!');
    } catch (e) {
      loginError(e.message || 'Gagal masuk. Coba lagi.');
    } finally {
      btn.disabled = false;
      if (spinner) spinner.classList.add('hidden');
      if (label) label.textContent = 'MASUK';
      if (arrow) arrow.style.display = '';
    }
  }
  R.doLogin = doLogin;

  function showLogin() {
    R.$('#appShell').classList.add('hidden');
    R.$('#loginScreen').classList.remove('hidden');
    R.$('#bottomNav').classList.add('hidden');
    window.scrollTo(0, 0);
    R.$('#loginScreen').style.animation = 'none';
    void R.$('#loginScreen').offsetWidth;
    R.$('#loginScreen').style.animation = '';
    const saved = R.store.get('session', null);
    if (saved) {
      R.$('#loginUser').value = saved.kode || '';
      if (saved.pass) R.$('#loginPass').value = saved.pass;
      R.$('#rememberMe').checked = !!saved.remember;
      loginTab = saved.tab || 'sales';
      const tabs = R.$('#loginTabs');
      tabs.dataset.tab = loginTab;
      R.$$('.seg-btn', tabs).forEach((b) => b.classList.toggle('is-active', b.dataset.tab === loginTab));
    }
  }

  function enterApp(user, fresh) {
    S.user = user;
    R.$('#loginScreen').classList.add('hidden');
    R.$('#appShell').classList.remove('hidden');
    renderNav();
    if (fresh) R.nav('home', { replace: true });
    else renderRoute();
    if (R.notify) R.notify.start();
  }
  R.enterApp = enterApp;

  R.logout = async function () {
    const yes = await R.confirm({ title: 'Keluar dari RAYA?', message: 'Anda akan kembali ke halaman login.', yes: 'Keluar', danger: true });
    if (!yes) return;
    R.store.del('session');
    R.store.del('user');
    S.user = null;
    S.home = null;
    if (R.notify && R.notify.stop) R.notify.stop();
    showLogin();
    // After showing login, navigate to home hash so router renders login screen
    const target = '#/' + String('home').replace(/^#?\/?/, '');
    if (location.hash !== target) {
      history.replaceState(null, '', target);
      renderRoute();
    }
    R.toast('Anda telah keluar.', 'gold');
  };

  /* ---------------- boot ---------------- */
  R.boot = function () {
    S.booted = true;
    const d = R.$('#loginDate');
    if (d) d.textContent = R.fmtDate(new Date(), { day: true });
    typeSplash();
    bindLogin();

    // Global navigation / back handlers
    document.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-nav]');
      if (nav) { e.preventDefault(); R.nav(nav.dataset.nav); return; }
      const back = e.target.closest('[data-back]');
      if (back) { e.preventDefault(); R.back(); return; }
    });
    window.addEventListener('hashchange', () => {
      renderRoute();
    });
    window.addEventListener('scroll', () => {
      const h = R.$('#appHeader');
      if (h) h.classList.toggle('is-scrolled', window.scrollY > 8);
    }, { passive: true });

    const savedUser = R.store.get('user', null);
    const savedSession = R.store.get('session', null);
    const bootDelay = 2500;

    setTimeout(async () => {
      finishSplash();
      if (savedUser && savedSession) {
        // Refresh the user record silently so WA/level changes flow through.
        try {
          const users = await R.data.users();
          const fresh = users.find((u) => u.kode === savedUser.kode);
          if (fresh) R.store.set('user', fresh);
          enterApp(fresh || savedUser, false);
          return;
        } catch (e) {
          enterApp(savedUser, false);
          return;
        }
      }
      showLogin();
    }, bootDelay);
  };
})();
