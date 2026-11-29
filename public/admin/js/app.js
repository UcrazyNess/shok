/* داشبورد مدیریت هیئت | app.js */
(() => {
  'use strict';

  const API = '/api/admin';
  const PAGE_SIZE = 20;
  const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
  const PASSWORD_MSG = 'رمز عبور باید حداقل ۸ کاراکتر و شامل حروف انگلیسی، عدد و علامت باشد.';
  const FALLBACK_LOGO = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#e0457b"/></linearGradient></defs><circle cx="60" cy="60" r="56" fill="url(#g)"/><path d="M60 28c-8 10-20 14-20 28 0 9 7 16 20 26 13-10 20-17 20-26 0-14-12-18-20-28z" fill="#fff" opacity=".95"/></svg>'
  );

  const SECTIONS = [
    { id: 'overview', label: 'خانه', short: 'خانه', icon: '🏠' },
    { id: 'scoreboard', label: 'جدول امتیازات', short: 'امتیاز', icon: '🏆' },
    { id: 'players', label: 'بازیکنان', short: 'بازیکن', icon: '👥' },
    { id: 'codes', label: 'کدهای دسترسی', short: 'کدها', icon: '🔑' },
    { id: 'categories', label: 'دسته‌بندی‌ها', short: 'دسته', icon: '🗂️' },
    { id: 'questions', label: 'سؤالات', short: 'سؤال', icon: '❓' },
    { id: 'puzzles', label: 'پازل‌ها', short: 'پازل', icon: '🧩' },
    { id: 'settings', label: 'تنظیمات', short: 'تنظیم', icon: '⚙️' },
  ];

  const STATUS_OPTS = [['ACTIVE', 'فعال'], ['INACTIVE', 'غیرفعال'], ['PENDING', 'در انتظار']];
  const STATUS_TXT = Object.fromEntries(STATUS_OPTS);
  const CODE_STATUS = [['ACTIVE', 'فعال'], ['INACTIVE', 'غیرفعال']];
  const QTABS = {
    trueFalse: 'درست / نادرست',
    multiChoice: 'چهارگزینه‌ای',
    shortAnswer: 'تشریحی کوتاه',
    connections: 'ارتباطی',
  };

  const state = {
    admin: null,
    categories: null,
    players: null,
    playersAt: 0,
    scored: [],
    lists: {},
    timer: null,
    section: 'overview',
    questionTab: 'trueFalse',
    redraw: null,
  };

  // ---------- ابزار ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fa = (n) => Number(n || 0).toLocaleString('fa-IR');
  const fmtDate = (d) => (d ? new Date(d).toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
  const toLocalInput = (d) => {
    if (!d) return '';
    const x = new Date(d);
    if (Number.isNaN(x.getTime())) return '';
    x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
    return x.toISOString().slice(0, 16);
  };
  const medal = (r) => ({ 1: '🥇', 2: '🥈', 3: '🥉' })[r] ?? fa(r);
  const badge = (s) => {
    const cls = { ACTIVE: 'ok', INACTIVE: 'bad', PENDING: 'warn' }[s] || '';
    return `<span class="badge ${cls}">${esc(STATUS_TXT[s] || s || '—')}</span>`;
  };
  const loader = () => '<div class="loader"><span></span><span></span><span></span></div>';
  const emptyBox = (msg) => `<div class="empty">🌸<p>${esc(msg)}</p></div>`;
  const errorBox = (msg) => `<div class="empty err">⚠️<p>${esc(msg)}</p></div>`;
  const actionBtns = (id) =>
    `<button class="icon-btn" data-edit="${esc(id)}" title="ویرایش">✏️</button>` +
    `<button class="icon-btn danger" data-del="${esc(id)}" title="حذف">🗑️</button>`;

  let toastTimer;
  function toast(msg, type = 'ok') {
    const t = $('#toast');
    t.textContent = msg;
    t.className = `toast show ${type}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.className = 'toast'), 2800);
  }

  async function api(path, { method = 'GET', body, query } = {}) {
    let url = API + path;
    if (query) {
      const qs = new URLSearchParams(
        Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '')
      ).toString();
      if (qs) url += `?${qs}`;
    }
    const res = await fetch(url, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== '/login') {
      showLogin();
      throw new Error('نشست شما منقضی شده است. دوباره وارد شوید.');
    }
    if (!res.ok) throw new Error(data.message || data.error || `خطا (${res.status})`);
    return data;
  }

  // لیست را از پاسخ‌های مختلف سرور بیرون می‌کشد
  function pickList(r, key) {
    const d = r?.data;
    if (Array.isArray(d)) return d;
    if (Array.isArray(d?.[key])) return d[key];
    if (Array.isArray(r?.[key])) return r[key];
    return Object.values(d || {}).find(Array.isArray) || Object.values(r || {}).find(Array.isArray) || [];
  }

  const findItem = (key, id) => state.lists[key]?.find((x) => String(x.id) === String(id));

  function stopTimer() {
    clearInterval(state.timer);
    state.timer = null;
  }

  // ---------- نشست ----------
  function showLogin() {
    stopTimer();
    state.admin = null;
    state.players = null;
    state.categories = null;
    $('#appView').classList.add('hidden');
    $('#loginView').classList.remove('hidden');
  }

  function enterApp() {
    $('#loginView').classList.add('hidden');
    $('#appView').classList.remove('hidden');
    $('#adminName').textContent = state.admin?.username || 'مدیر';
    go(location.hash.slice(1) || 'overview');
  }

  async function boot() {
    try {
      const r = await api('/me');
      state.admin = r.data.admin;
      enterApp();
    } catch {
      showLogin();
    }
  }

  async function login(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    $('#loginError').textContent = '';
    try {
      const r = await api('/login', {
        method: 'POST',
        body: { username: f.get('username'), password: f.get('password') },
      });
      state.admin = r.data.admin;
      e.target.reset();
      enterApp();
    } catch (err) {
      $('#loginError').textContent = err.message;
    }
  }

  async function logout() {
    try {
      await api('/logout', { method: 'POST' });
    } catch {
      /* نشست از قبل بسته شده */
    }
    showLogin();
    toast('با موفقیت خارج شدید');
  }

  // ---------- ناوبری ----------
  function buildNav() {
    const item = (s, cls, text) =>
      `<button type="button" class="${cls}" data-go="${s.id}"><span class="ico">${s.icon}</span><span>${text}</span></button>`;
    $('#sideNav').innerHTML = SECTIONS.map((s) => item(s, 'nav-item', s.label)).join('');
    $('#bottomNav').innerHTML = SECTIONS.map((s) => item(s, 'bn-item', s.short)).join('');
  }

  function go(id) {
    if (!SECTIONS.some((s) => s.id === id)) id = 'overview';
    state.section = id;
    state.redraw = null;
    stopTimer();
    if (location.hash !== `#${id}`) history.replaceState(null, '', `#${id}`);
    $$('.section').forEach((s) => s.classList.toggle('active', s.id === `sec-${id}`));
    $$('.nav-item, .bn-item').forEach((b) => b.classList.toggle('active', b.dataset.go === id));
    $('#pageTitle').textContent = SECTIONS.find((s) => s.id === id).label;
    LOADERS[id]();
  }

  // ---------- دسته‌بندی‌ها (کش) ----------
  async function ensureCategories(force = false) {
    if (!force && state.categories) return state.categories;
    const r = await api('/categories');
    state.categories = pickList(r, 'categories');
    return state.categories;
  }
  const catOptions = () => (state.categories || []).map((c) => [c.id, c.title]);
  const catName = (id) => state.categories?.find((c) => c.id === id)?.title ?? '—';

  // ---------- بازیکنان و رتبه‌بندی ----------
  async function getAllPlayers(force = false) {
    if (!force && state.players && Date.now() - state.playersAt < 60_000) return state.players;
    const all = [];
    for (let page = 1; page <= 50; page++) {
      const r = await api('/players', { query: { page, limit: 100 } });
      const list = pickList(r, 'players');
      all.push(...list);
      const totalPages = r.pagination?.totalPages;
      if (list.length < 100 || (totalPages && page >= totalPages)) break;
    }
    state.players = all;
    state.playersAt = Date.now();
    return all;
  }

  // رتبه‌بندی رقابتی: امتیاز مساوی، رتبه مساوی می‌گیرد
  function rankPlayers(list) {
    const sorted = [...list].sort(
      (a, b) =>
        (Number(b.score) || 0) - (Number(a.score) || 0) ||
        String(a.username).localeCompare(b.username, 'fa')
    );
    let rank = 0;
    let prev = null;
    return sorted.map((p, i) => {
      const s = Number(p.score) || 0;
      if (s !== prev) {
        rank = i + 1;
        prev = s;
      }
      return { ...p, rank };
    });
  }

  function rankList(items) {
    return `<ul class="rank-list">${items
      .map((p) => `<li><span class="rk">${medal(p.rank)}</span><span>${esc(p.username)}</span><b class="sc">${fa(p.score)}</b></li>`)
      .join('')}</ul>`;
  }

  // ---------- جدول و صفحه‌بندی ----------
  function table(cols, rows, actions) {
    const head = cols.map((c) => `<th>${c.h}</th>`).join('') + (actions ? '<th>عملیات</th>' : '');
    const body = rows
      .map(
        (r) =>
          `<tr>${cols.map((c) => `<td data-label="${esc(c.h)}">${c.v(r)}</td>`).join('')}` +
          (actions ? `<td class="actions" data-label="عملیات">${actions(r)}</td>` : '') +
          '</tr>'
      )
      .join('');
    return `<div class="table-scroll"><table class="table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  function drawPager(host, page, meta, count) {
    const totalPages = meta?.totalPages ?? (meta?.total ? Math.ceil(meta.total / PAGE_SIZE) : null);
    const hasNext = totalPages ? page < totalPages : count === PAGE_SIZE;
    host.innerHTML = `
      ${page > 1 ? `<button class="btn ghost small" data-pg="${page - 1}">قبلی</button>` : ''}
      <span class="muted">صفحه ${fa(page)}${totalPages ? ` از ${fa(totalPages)}` : ''}</span>
      ${hasNext ? `<button class="btn ghost small" data-pg="${page + 1}">بعدی</button>` : ''}`;
  }

  // ---------- خانه ----------
  async function loadOverview() {
    const el = $('#sec-overview');
    el.innerHTML = `
      <div class="glass hero">
        <div>
          <h3>سلام ${esc(state.admin?.username || '')} 🌸</h3>
          <p class="muted">میلاد حضرت فاطمه زهرا (س) و روز مادر بر همه مادران مبارک باد.</p>
        </div>
        <div class="hero-icon">🌸</div>
      </div>
      <div class="stats" id="stats">${'<div class="glass stat skeleton"></div>'.repeat(4)}</div>
      <div class="glass card">
        <div class="card-head">
          <h3>🏆 پنج نفر برتر</h3>
          <button class="link" data-go="scoreboard">مشاهده همه</button>
        </div>
        <div id="topFive">${loader()}</div>
      </div>`;
    try {
      const [players, codesRes] = await Promise.all([
        getAllPlayers(),
        api('/access-codes', { query: { limit: 1 } }),
        ensureCategories(),
      ]);
      const codesTotal = codesRes.pagination?.total ?? codesRes.pagination?.totalCount ?? '?';
      const completed = players.filter((p) => p.completed).length;
      $('#stats').innerHTML = [
        ['👥', 'بازیکنان', players.length],
        ['✅', 'تکمیل‌کرده', completed],
        ['🔑', 'کدهای دسترسی', codesTotal],
        ['🗂️', 'دسته‌بندی‌ها', state.categories.length],
      ]
        .map(
          ([ico, label, val]) =>
            `<div class="glass stat"><span class="stat-ico">${ico}</span><b>${typeof val === 'number' ? fa(val) : esc(val)}</b><small>${label}</small></div>`
        )
        .join('');
      const ranked = rankPlayers(players);
      $('#topFive').innerHTML = ranked.length
        ? rankList(ranked.slice(0, 5))
        : emptyBox('هنوز بازیکنی ثبت‌نام نکرده است');
    } catch (err) {
      $('#topFive').innerHTML = errorBox(err.message);
    }
  }

  // ---------- جدول امتیازات ----------
  async function loadScoreboard() {
    const el = $('#sec-scoreboard');
    el.innerHTML = `
      <div class="toolbar">
        <input class="search" type="search" placeholder="جستجوی نام بازیکن..." data-sb-search />
        <span class="live"><i></i>بروزرسانی خودکار</span>
      </div>
      <div id="sbBody">${loader()}</div>`;
    el.oninput = (e) => {
      if (e.target.matches('[data-sb-search]')) drawScoreboard();
    };
    await refreshScoreboard();
    state.timer = setInterval(refreshScoreboard, 60_000);
  }

  async function refreshScoreboard() {
    try {
      state.scored = rankPlayers(await getAllPlayers(true));
      drawScoreboard();
    } catch (err) {
      const body = $('#sbBody');
      if (body) body.innerHTML = errorBox(err.message);
    }
  }

  function drawScoreboard() {
    const body = $('#sbBody');
    if (!body) return;
    const ranked = state.scored || [];
    if (!ranked.length) {
      body.innerHTML = emptyBox('هنوز امتیازی ثبت نشده است');
      return;
    }
    const q = $('[data-sb-search]').value.trim();
    const max = Math.max(1, ...ranked.map((p) => Number(p.score) || 0));

    const podium = [2, 1, 3]
      .map((r) => ranked.find((p) => p.rank === r))
      .filter(Boolean)
      .map(
        (p) => `
        <div class="pod pod-${p.rank}">
          <div class="pod-medal">${medal(p.rank)}</div>
          <div class="pod-name">${esc(p.username)}</div>
          <div class="pod-score">${fa(p.score)}</div>
        </div>`
      )
      .join('');

    const rows = ranked.filter((p) => !q || String(p.username).includes(q));
    const trs = rows
      .map(
        (p) => `
        <tr class="${p.rank <= 3 ? `top-${p.rank}` : ''}">
          <td data-label="رتبه"><span class="rk">${medal(p.rank)}</span></td>
          <td data-label="بازیکن"><span class="avatar">${esc(String(p.username || '?').charAt(0))}</span>${esc(p.username)}</td>
          <td data-label="امتیاز">
            <div class="score-cell">
              <b>${fa(p.score)}</b>
              <div class="bar"><i style="width:${((Number(p.score) || 0) / max) * 100}%"></i></div>
            </div>
          </td>
          <td data-label="وضعیت">${p.completed ? '<span class="badge ok">تکمیل</span>' : '<span class="badge">در حال بازی</span>'}</td>
        </tr>`
      )
      .join('');

    body.innerHTML = `
      ${podium ? `<div class="podium">${podium}</div>` : ''}
      <div class="glass card table-card">
        <div class="table-scroll">
          <table class="table">
            <thead><tr><th>رتبه</th><th>بازیکن</th><th>امتیاز</th><th>وضعیت</th></tr></thead>
            <tbody>${trs || '<tr><td colspan="4" class="center muted">موردی یافت نشد</td></tr>'}</tbody>
          </table>
        </div>
      </div>`;
  }

  // ---------- بازیکنان ----------
  const PLAYER_FIELDS = [
    { name: 'username', label: 'نام بازیکن', required: true, full: true },
    { name: 'score', label: 'امتیاز', type: 'number', min: 0, default: 0, required: true },
    {
      name: 'completed',
      label: 'وضعیت بازی',
      type: 'bool',
      options: [['true', 'تکمیل شده'], ['false', 'در حال بازی']],
      default: 'false',
    },
  ];

  async function loadPlayers() {
    const el = $('#sec-players');
    el.innerHTML = `
      <div class="toolbar">
        <input class="search" type="search" placeholder="جستجوی نام بازیکن..." data-p-search />
        <select data-p-completed>
          <option value="">همه</option>
          <option value="true">تکمیل‌شده</option>
          <option value="false">در حال بازی</option>
        </select>
      </div>
      <div class="glass card table-card" id="pTable">${loader()}</div>
      <div class="pager" id="pPager"></div>`;

    const ctl = { page: 1, search: '', completed: '' };
    const draw = async () => {
      const box = $('#pTable');
      try {
        const r = await api('/players', {
          query: { page: ctl.page, limit: PAGE_SIZE, search: ctl.search, completed: ctl.completed },
        });
        const rows = pickList(r, 'players');
        state.lists.players = rows;
        box.innerHTML = rows.length
          ? table(
              [
                { h: 'نام', v: (p) => `<b>${esc(p.username)}</b>` },
                { h: 'امتیاز', v: (p) => fa(p.score) },
                { h: 'وضعیت', v: (p) => (p.completed ? '<span class="badge ok">تکمیل</span>' : '<span class="badge">در حال بازی</span>') },
                { h: 'ثبت‌نام', v: (p) => fmtDate(p.createdAt) },
              ],
              rows,
              (p) => actionBtns(p.id)
            )
          : emptyBox('بازیکنی یافت نشد');
        drawPager($('#pPager'), ctl.page, r.pagination, rows.length);
      } catch (err) {
        box.innerHTML = errorBox(err.message);
      }
    };
    state.redraw = draw;

    let t;
    el.oninput = (e) => {
      if (!e.target.matches('[data-p-search]')) return;
      clearTimeout(t);
      t = setTimeout(() => {
        ctl.search = e.target.value.trim();
        ctl.page = 1;
        draw();
      }, 350);
    };
    el.onchange = (e) => {
      if (!e.target.matches('[data-p-completed]')) return;
      ctl.completed = e.target.value;
      ctl.page = 1;
      draw();
    };
    el.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.pg) {
        ctl.page = Number(b.dataset.pg);
        return draw();
      }
      if (b.dataset.edit) return editPlayer(b.dataset.edit);
      if (b.dataset.del) return removePlayer(b.dataset.del);
    };
    draw();
  }

  function editPlayer(id) {
    const p = findItem('players', id);
    if (!p) return;
    openForm({
      title: 'ویرایش بازیکن',
      fields: PLAYER_FIELDS,
      values: p,
      onSubmit: async (body) => {
        await api(`/players/${id}`, { method: 'PATCH', body });
        toast('اطلاعات بازیکن ویرایش شد ✓');
        state.players = null;
        await state.redraw?.();
      },
    });
  }

  async function removePlayer(id) {
    if (!confirm('این بازیکن حذف شود؟')) return;
    try {
      await api(`/players/${id}`, { method: 'DELETE' });
      toast('بازیکن حذف شد');
      state.players = null;
      await state.redraw?.();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  // ---------- کدهای دسترسی ----------
  const CODE_FIELDS = [
    { name: 'code', label: 'کد ورود (۴ تا ۱۲ رقم)', required: true, ltr: true, pattern: '\\d{4,12}', full: true },
    { name: 'maxUses', label: 'حداکثر تعداد استفاده', type: 'number', min: 1, nullable: true },
    { name: 'expiresAt', label: 'تاریخ انقضا', type: 'datetime', nullable: true },
    { name: 'status', label: 'وضعیت', type: 'select', options: CODE_STATUS, default: 'ACTIVE' },
  ];

  const BULK_FIELDS = [
    { name: 'count', label: 'تعداد کدها (۱ تا ۱۰۰۰۰)', type: 'number', min: 1, max: 10000, default: 100, required: true },
    { name: 'length', label: 'طول کد (۴ تا ۱۲)', type: 'number', min: 4, max: 12, default: 6, required: true },
    { name: 'maxUses', label: 'حداکثر تعداد استفاده', type: 'number', min: 1, nullable: true },
    { name: 'expiresAt', label: 'تاریخ انقضا', type: 'datetime', nullable: true },
    { name: 'status', label: 'وضعیت', type: 'select', options: CODE_STATUS, default: 'ACTIVE' },
  ];

  async function loadCodes() {
    const el = $('#sec-codes');
    el.innerHTML = `
      <div class="toolbar">
        <input class="search" type="search" placeholder="جستجوی کد..." data-c-search />
        <select data-c-status>
          <option value="">همه وضعیت‌ها</option>
          <option value="ACTIVE">فعال</option>
          <option value="INACTIVE">غیرفعال</option>
        </select>
        <button class="btn primary small" data-bulk>+ ساخت گروهی</button>
      </div>
      <div class="glass card table-card" id="cTable">${loader()}</div>
      <div class="pager" id="cPager"></div>`;

    const ctl = { page: 1, search: '', status: '' };
    const draw = async () => {
      const box = $('#cTable');
      try {
        const r = await api('/access-codes', {
          query: { page: ctl.page, limit: PAGE_SIZE, search: ctl.search, status: ctl.status },
        });
        const rows = pickList(r, 'accessCodes');
        state.lists.codes = rows;
        box.innerHTML = rows.length
          ? table(
              [
                { h: 'کد', v: (c) => `<code class="code-pill ltr">${esc(c.code)}</code>` },
                { h: 'وضعیت', v: (c) => badge(c.status) },
                { h: 'حداکثر استفاده', v: (c) => (c.maxUses ? fa(c.maxUses) : '∞') },
                { h: 'انقضا', v: (c) => fmtDate(c.expiresAt) },
              ],
              rows,
              (c) => actionBtns(c.id)
            )
          : emptyBox('کدی یافت نشد');
        drawPager($('#cPager'), ctl.page, r.pagination, rows.length);
      } catch (err) {
        box.innerHTML = errorBox(err.message);
      }
    };
    state.redraw = draw;

    let t;
    el.oninput = (e) => {
      if (!e.target.matches('[data-c-search]')) return;
      clearTimeout(t);
      t = setTimeout(() => {
        ctl.search = e.target.value.trim();
        ctl.page = 1;
        draw();
      }, 350);
    };
    el.onchange = (e) => {
      if (!e.target.matches('[data-c-status]')) return;
      ctl.status = e.target.value;
      ctl.page = 1;
      draw();
    };
    el.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-bulk')) return openBulk();
      if (b.dataset.pg) {
        ctl.page = Number(b.dataset.pg);
        return draw();
      }
      if (b.dataset.edit) return editCode(b.dataset.edit);
      if (b.dataset.del) return removeCode(b.dataset.del);
    };
    draw();
  }

  function openBulk() {
    openForm({
      title: 'ساخت گروهی کد دسترسی',
      fields: BULK_FIELDS,
      onSubmit: async (body) => {
        const r = await api('/access-codes', { method: 'POST', body });
        toast(r.message || 'کدها با موفقیت ساخته شدند ✓');
        await state.redraw?.();
      },
    });
  }

  function editCode(id) {
    const c = findItem('codes', id);
    if (!c) return;
    openForm({
      title: 'ویرایش کد دسترسی',
      fields: CODE_FIELDS,
      values: c,
      onSubmit: async (body) => {
        await api(`/access-codes/${id}`, { method: 'PATCH', body });
        toast('کد دسترسی ویرایش شد ✓');
        await state.redraw?.();
      },
    });
  }

  async function removeCode(id) {
    if (!confirm('این کد دسترسی حذف شود؟')) return;
    try {
      await api(`/access-codes/${id}`, { method: 'DELETE' });
      toast('کد دسترسی حذف شد');
      await state.redraw?.();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  // ---------- فیلدهای مشترک سؤالات ----------
  const F_TITLE = { name: 'title', label: 'عنوان سؤال', required: true, full: true };
  const F_DESC = { name: 'description', label: 'توضیح (اختیاری)', type: 'textarea', nullable: true, full: true };
  const F_IMG = { name: 'imageUrl', label: 'آدرس تصویر (اختیاری)', ltr: true, nullable: true, full: true };
  const F_POINTS = { name: 'points', label: 'امتیاز', type: 'number', min: 0, default: 1 };
  const F_STATUS = { name: 'status', label: 'وضعیت', type: 'select', options: STATUS_OPTS, default: 'ACTIVE' };
  const F_ORDER = { name: 'order', label: 'ترتیب', type: 'number', min: 0, default: 0 };
  const CAT_FIELD = { name: 'categoryId', label: 'دسته‌بندی', type: 'select', options: catOptions, required: true, full: true };

  const qCols = (extra = []) => [
    { h: 'دسته‌بندی', v: (q) => esc(catName(q.categoryId)) },
    { h: 'سؤال', v: (q) => `<b>${esc(q.title)}</b>` },
    ...extra,
    { h: 'امتیاز', v: (q) => fa(q.points) },
    { h: 'وضعیت', v: (q) => badge(q.status) },
  ];
  const rawCols = () => [
    { h: 'عنوان', v: (x) => `<b>${esc(x.title ?? x.name ?? x.id)}</b>` },
    { h: 'وضعیت', v: (x) => badge(x.status) },
  ];

  // ---------- تنظیمات هر بخش ----------
  const RES = {
    categories: {
      title: 'دسته‌بندی',
      path: '/categories',
      list: 'categories',
      fields: [
        { name: 'title', label: 'عنوان', required: true, full: true },
        { name: 'description', label: 'توضیحات', type: 'textarea', nullable: true, full: true },
        { name: 'imageUrl', label: 'آدرس تصویر', ltr: true, nullable: true, full: true },
        { name: 'status', label: 'وضعیت', type: 'select', options: STATUS_OPTS, default: 'ACTIVE' },
        { name: 'order', label: 'ترتیب نمایش', type: 'number', min: 0, default: 0 },
      ],
      cols: () => [
        { h: 'عنوان', v: (c) => `<b>${esc(c.title)}</b>` },
        { h: 'وضعیت', v: (c) => badge(c.status) },
        { h: 'ترتیب', v: (c) => fa(c.order) },
      ],
    },
    trueFalse: {
      title: 'سؤال درست/نادرست',
      path: '/true-false',
      list: 'questions',
      fields: [
        CAT_FIELD,
        F_TITLE,
        F_DESC,
        F_IMG,
        {
          name: 'correctAnswer',
          label: 'پاسخ صحیح',
          type: 'bool',
          required: true,
          default: 'true',
          options: [['true', 'درست'], ['false', 'نادرست']],
        },
        F_POINTS,
        F_STATUS,
        F_ORDER,
      ],
      cols: () =>
        qCols([
          {
            h: 'پاسخ',
            v: (q) => (q.correctAnswer ? '<span class="badge ok">درست</span>' : '<span class="badge bad">نادرست</span>'),
          },
        ]),
    },
    multiChoice: {
      title: 'سؤال چهارگزینه‌ای',
      path: '/multi-choice',
      list: 'questions',
      fields: [
        CAT_FIELD,
        F_TITLE,
        F_DESC,
        F_IMG,
        F_POINTS,
        F_STATUS,
        F_ORDER,
        { name: 'options', type: 'options', label: 'گزینه‌ها', full: true },
      ],
      cols: () => qCols([{ h: 'گزینه‌ها', v: (q) => fa((q.options || []).length) }]),
    },
    shortAnswer: {
      title: 'سؤال تشریحی کوتاه',
      path: '/short-answer',
      list: 'questions',
      fields: [
        CAT_FIELD,
        F_TITLE,
        F_DESC,
        F_IMG,
        { name: 'correctAnswer', label: 'پاسخ صحیح', required: true, full: true },
        {
          name: 'acceptedAnswers',
          label: 'پاسخ‌های قابل‌قبول دیگر (با ، جدا کنید)',
          type: 'csv',
          nullable: true,
          full: true,
        },
        F_POINTS,
        F_STATUS,
        F_ORDER,
      ],
      cols: () => qCols([{ h: 'پاسخ صحیح', v: (q) => esc(q.correctAnswer) }]),
    },
    connections: {
      title: 'سؤال ارتباطی',
      path: '/connections',
      list: 'questions',
      raw: true,
      cols: rawCols,
    },
    puzzles: {
      title: 'پازل',
      path: '/puzzles',
      list: 'puzzles',
      raw: true,
      cols: rawCols,
    },
  };

  async function renderResource(key, host) {
    const cfg = RES[key];
    host.innerHTML = `
      <div class="toolbar">
        <input class="search" type="search" placeholder="جستجو در ${esc(cfg.title)}..." data-r-search />
        <button class="btn primary small" data-new>+ افزودن</button>
      </div>
      <div class="glass card table-card" data-body>${loader()}</div>`;
    const body = $('[data-body]', host);

    const draw = () => {
      const q = $('[data-r-search]', host).value.trim().toLowerCase();
      const rows = (state.lists[key] || []).filter(
        (r) => !q || Object.values(r).some((v) => typeof v === 'string' && v.toLowerCase().includes(q))
      );
      body.innerHTML = rows.length
        ? table(cfg.cols(), rows, (r) => actionBtns(r.id))
        : emptyBox(q ? 'نتیجه‌ای یافت نشد' : 'موردی ثبت نشده است');
    };

    host.oninput = (e) => {
      if (e.target.matches('[data-r-search]')) draw();
    };
    host.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b || !host.contains(b)) return;
      if (b.hasAttribute('data-new')) return openResourceEditor(key, null, host);
      if (b.hasAttribute('data-edit')) return openResourceEditor(key, findItem(key, b.dataset.edit), host);
      if (b.hasAttribute('data-del')) return removeResource(key, b.dataset.del, host);
    };

    try {
      await ensureCategories();
      const r = await api(cfg.path);
      state.lists[key] = pickList(r, cfg.list);
      draw();
    } catch (err) {
      body.innerHTML = errorBox(err.message);
    }
  }

  const cleanItem = (item) => {
    const copy = { ...item };
    delete copy.id;
    delete copy.createdAt;
    delete copy.updatedAt;
    return copy;
  };

  function openResourceEditor(key, item, host) {
    const cfg = RES[key];
    const fields = cfg.raw ? [{ name: 'raw', type: 'json', label: 'داده‌ها (JSON)', full: true }] : cfg.fields;
    const values = cfg.raw ? { raw: item ? cleanItem(item) : {} } : item || {};
    openForm({
      title: `${item ? 'ویرایش' : 'افزودن'} ${cfg.title}`,
      fields,
      values,
      onSubmit: async (body) => {
        const payload = cfg.raw ? body.raw : body;
        if (item) await api(`${cfg.path}/${item.id}`, { method: 'PATCH', body: payload });
        else await api(cfg.path, { method: 'POST', body: payload });
        toast('با موفقیت ذخیره شد ✓');
        if (key === 'categories') state.categories = null;
        await renderResource(key, host);
      },
    });
  }

  async function removeResource(key, id, host) {
    const cfg = RES[key];
    if (!confirm(`این «${cfg.title}» حذف شود؟`)) return;
    try {
      await api(`${cfg.path}/${id}`, { method: 'DELETE' });
      toast('حذف شد');
      if (key === 'categories') state.categories = null;
      await renderResource(key, host);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function loadQuestions() {
    const el = $('#sec-questions');
    el.innerHTML = `
      <div class="tabs">
        ${Object.entries(QTABS).map(([k, v]) => `<button class="tab" data-qtab="${k}">${v}</button>`).join('')}
      </div>
      <div id="qHost"></div>`;
    const mark = () => $$('[data-qtab]', el).forEach((b) => b.classList.toggle('active', b.dataset.qtab === state.questionTab));
    el.onclick = (e) => {
      const b = e.target.closest('[data-qtab]');
      if (!b) return;
      state.questionTab = b.dataset.qtab;
      mark();
      renderResource(state.questionTab, $('#qHost'));
    };
    mark();
    await renderResource(state.questionTab, $('#qHost'));
  }

  // ---------- تنظیمات ----------
  function loadSettings() {
    const el = $('#sec-settings');
    el.innerHTML = `
      <div class="grid two">
        <div class="glass card">
          <h3>👤 حساب کاربری</h3>
          <p><span class="muted">نام کاربری:</span> <b>${esc(state.admin?.username || '')}</b></p>
          <p><span class="muted">موبایل:</span> <b class="ltr">${esc(state.admin?.mobile || '—')}</b></p>
          <button class="btn ghost" data-logout>🚪 خروج از حساب</button>
        </div>
        <form class="glass card form" id="pwForm">
          <h3>🔐 تغییر رمز عبور</h3>
          <label class="field"><span>رمز فعلی</span><input type="password" name="currentPassword" required autocomplete="current-password" /></label>
          <label class="field"><span>رمز جدید</span><input type="password" name="newPassword" required autocomplete="new-password" /></label>
          <label class="field"><span>تکرار رمز جدید</span><input type="password" name="confirm" required autocomplete="new-password" /></label>
          <small class="muted">حداقل ۸ کاراکتر، شامل حروف انگلیسی، عدد و یک نماد.</small>
          <button class="btn primary" type="submit">ذخیره رمز جدید</button>
        </form>
      </div>`;
    $('#pwForm').onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const newPassword = f.get('newPassword');
      if (newPassword !== f.get('confirm')) return toast('تکرار رمز جدید یکسان نیست', 'error');
      if (!PASSWORD_RE.test(newPassword)) return toast(PASSWORD_MSG, 'error');
      try {
        await api('/change-password', {
          method: 'PATCH',
          body: { currentPassword: f.get('currentPassword'), newPassword },
        });
        e.target.reset();
        toast('رمز عبور با موفقیت تغییر کرد ✓');
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  }

  // ---------- فرم مودال ----------
  const optRow = (o = {}) => `
    <div class="opt-row">
      <input class="opt-title" value="${esc(o.title || '')}" placeholder="متن گزینه" />
      <label class="chip-radio"><input type="radio" name="opt-correct" ${o.isCorrect ? 'checked' : ''} /> صحیح</label>
      <button type="button" class="icon-btn danger opt-del" aria-label="حذف گزینه">✕</button>
    </div>`;

  function initOptions(list) {
    const items = Array.isArray(list) && list.length ? list : [{ isCorrect: true }, { isCorrect: false }];
    $('.opt-list', $('#modalBody')).innerHTML = items.map((o) => optRow(o)).join('');
  }

  function addOptRow() {
    const list = $('.opt-list', $('#modalBody'));
    if (!list) return;
    if (list.children.length >= 10) return toast('حداکثر ۱۰ گزینه مجاز است', 'error');
    list.insertAdjacentHTML('beforeend', optRow({ title: '', isCorrect: false }));
  }

  function collectOptions() {
    const rows = $$('.opt-row', $('#modalBody'));
    const opts = rows.map((r, i) => ({
      title: r.querySelector('.opt-title').value.trim(),
      isCorrect: r.querySelector('input[type=radio]').checked,
      order: i,
    }));
    if (opts.length < 2) throw new Error('حداقل ۲ گزینه لازم است.');
    if (opts.some((o) => !o.title)) throw new Error('متن همه گزینه‌ها را وارد کنید.');
    if (opts.filter((o) => o.isCorrect).length !== 1) throw new Error('دقیقاً یک گزینه را به‌عنوان صحیح انتخاب کنید.');
    return opts;
  }

  function buildField(f, raw) {
    if (f.type === 'options') {
      return `
        <div class="field full">
          <span>${esc(f.label)} <small class="muted">(۲ تا ۱۰ گزینه، فقط یک گزینه صحیح)</small></span>
          <div class="opt-list"></div>
          <button type="button" class="btn ghost small" data-add-opt>+ افزودن گزینه</button>
        </div>`;
    }
    let val = raw ?? f.default ?? '';
    if (f.type === 'csv') {
      if (typeof val === 'string') {
        try { val = JSON.parse(val); } catch { val = [val]; }
      }
      if (Array.isArray(val)) val = val.join('، ');
    }
    if (f.type === 'json' && val === '') val = {};
    const opts = typeof f.options === 'function' ? f.options() : f.options;
    const req = f.required ? 'required' : '';
    const label = `<span>${esc(f.label)}${f.required ? ' <b class="req">*</b>' : ''}</span>`;
    let input;
    switch (f.type) {
      case 'textarea':
        input = `<textarea name="${f.name}" rows="3">${esc(val)}</textarea>`;
        break;
      case 'json':
        input = `<textarea class="ltr mono" name="${f.name}" rows="10">${esc(JSON.stringify(val, null, 2))}</textarea>`;
        break;
      case 'select':
      case 'bool':
        input = `<select name="${f.name}">${(opts || [])
          .map(([k, l]) => `<option value="${esc(k)}"${String(k) === String(val) ? ' selected' : ''}>${esc(l)}</option>`)
          .join('')}</select>`;
        break;
      case 'number':
        input = `<input type="number" name="${f.name}" value="${esc(val)}" inputmode="numeric"
          ${f.min !== undefined ? `min="${f.min}"` : ''} ${f.max !== undefined ? `max="${f.max}"` : ''} ${req}>`;
        break;
      case 'datetime':
        input = `<input type="datetime-local" name="${f.name}" value="${esc(toLocalInput(val))}">`;
        break;
      default:
        input = `<input name="${f.name}" value="${esc(val)}" ${f.ltr ? 'class="ltr"' : ''}
          ${f.pattern ? `pattern="${f.pattern}"` : ''} ${req}>`;
    }
    return `<label class="field ${f.full ? 'full' : ''}">${label}${input}</label>`;
  }

  function collect(fields) {
    const form = $('#modalForm');
    const out = {};
    for (const f of fields) {
      if (f.type === 'options') {
        out.options = collectOptions();
        continue;
      }
      const el = form.elements.namedItem(f.name);
      if (!el) continue;
      let v = String(el.value ?? '').trim();
      if (v === '') {
        if (f.required) throw new Error(`«${f.label}» را وارد کنید.`);
        if (f.nullable) out[f.name] = null;
        continue;
      }
      switch (f.type) {
        case 'number':
          v = Number(v);
          if (Number.isNaN(v)) throw new Error(`«${f.label}» باید عدد باشد.`);
          break;
        case 'bool':
          v = v === 'true';
          break;
        case 'datetime':
          v = new Date(v).toISOString();
          break;
        case 'csv':
          v = v.split(/[,،]/).map((s) => s.trim()).filter(Boolean);
          break;
        case 'json':
          try { v = JSON.parse(v); } catch { throw new Error(`فرمت JSON در «${f.label}» معتبر نیست.`); }
          break;
      }
      out[f.name] = v;
    }
    return out;
  }

  function openForm({ title, fields, values = {}, onSubmit }) {
    $('#modalTitle').textContent = title;
    $('#modalBody').innerHTML = `<div class="form-grid">${fields.map((f) => buildField(f, values[f.name])).join('')}</div>`;
    if (fields.some((f) => f.type === 'options')) initOptions(values.options);

    const form = $('#modalForm');
    form.onsubmit = async (e) => {
      e.preventDefault();
      const btn = form.querySelector('[type=submit]');
      btn.disabled = true;
      try {
        const body = collect(fields);
        await onSubmit(body);
        closeModal();
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    };
    $('#modal').classList.remove('hidden');
    document.body.classList.add('no-scroll');
  }

  function closeModal() {
    $('#modal').classList.add('hidden');
    document.body.classList.remove('no-scroll');
    $('#modalBody').innerHTML = '';
  }

  // ---------- بارگذاری بخش‌ها ----------
  const LOADERS = {
    overview: loadOverview,
    scoreboard: loadScoreboard,
    players: loadPlayers,
    codes: loadCodes,
    categories: () => renderResource('categories', $('#sec-categories')),
    questions: loadQuestions,
    puzzles: () => renderResource('puzzles', $('#sec-puzzles')),
    settings: loadSettings,
  };

  // ---------- راه‌اندازی ----------
  function init() {
    $$('img[data-fallback-logo]').forEach((img) =>
      img.addEventListener('error', () => { img.src = FALLBACK_LOGO; }, { once: true })
    );
    buildNav();

    $('#loginForm').addEventListener('submit', login);
    $('#refreshBtn').addEventListener('click', () => {
      state.players = null;
      state.categories = null;
      go(state.section);
    });

    $('#modal').addEventListener('click', (e) => {
      if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal();
    });
    $('#modalBody').addEventListener('click', (e) => {
      if (e.target.closest('[data-add-opt]')) return addOptRow();
      const del = e.target.closest('.opt-del');
      if (del) del.closest('.opt-row').remove();
    });

    document.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-go]');
      if (nav) return go(nav.dataset.go);
      if (e.target.closest('[data-logout]')) logout();
    });

    window.addEventListener('hashchange', () => go(location.hash.slice(1)));
    boot();
  }

  init();
})(); 