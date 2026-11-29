(() => {
    'use strict';
    const CFG = { base: '/api/player', register: '/register', me: '/me', questions: t => `/questions?type=${encodeURIComponent(t)}`, answer: '/answers', myAnswers: '/answers/my-answers' };
    const TOKEN_KEY = 'hay_player_token';
    const TYPES = [
        { key: 'trueFalse', label: 'صحیح یا غلط' },
        { key: 'multiChoice', label: 'چهارگزینه‌ای' },
        { key: 'connections', label: 'ارتباط' },
        { key: 'shortAnswer', label: 'پاسخ کوتاه' },
        { key: 'puzzle', label: 'پازل' },
    ];
    // مقدارهایی که سرور ممکن است برای پارامتر type بپذیرد؛ به ترتیب امتحان می‌شوند
    const TYPE_PARAMS = {
        trueFalse: ['trueFalse', 'TRUE_FALSE', 'true-false'],
        multiChoice: ['multiChoice', 'MULTI_CHOICE', 'multi-choice'],
        connections: ['connections', 'CONNECTIONS', 'connection'],
        shortAnswer: ['shortAnswer', 'SHORT_ANSWER', 'short-answer'],
        puzzle: ['puzzle', 'PUZZLE', 'puzzles'],
    };
    // نام نوع سؤال در پاسخ‌های سرور به هر شکلی بیاید به کلید داخلی تبدیل می‌شود
    const NORM = { truefalse: 'trueFalse', multichoice: 'multiChoice', multiplechoice: 'multiChoice', connections: 'connections', connection: 'connections', shortanswer: 'shortAnswer', puzzle: 'puzzle', puzzles: 'puzzle' };
    const COLORS = ['#168653', '#c2410c', '#7c3aed', '#0e7490', '#be185d', '#a16207'];
    const LOGO_FALLBACK = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="56" fill="#075B35"/><path d="M60 26c-9 11-22 15-22 30 0 10 8 17 22 28 14-11 22-18 22-28 0-15-13-19-22-30z" fill="#E5B85C"/></svg>');

    const st = { token: localStorage.getItem(TOKEN_KEY), me: null, topics: [], qmap: new Map(), answered: new Set(), cur: null, qi: 0, drafts: {} };

    const $ = (s, e = document) => e.querySelector(s);
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fa = n => Number(n || 0).toLocaleString('fa-IR');
    const keyOf = (t, id) => `${t}:${id}`;
    const norm = t => NORM[String(t || '').toLowerCase().replace(/[^a-z]/g, '')] || t;
    const typeLabel = k => TYPES.find(t => t.key === k)?.label || '';
    const isDone = x => st.answered.has(keyOf(x._type, x.id));

    let tt;
    function toast(m, type = '', ms = 2800) { const t = $('#toast'); t.textContent = m; t.className = `toast show ${type}`; clearTimeout(tt); tt = setTimeout(() => t.className = 'toast', ms) }

    async function api(path, { method = 'GET', body } = {}) {
        const headers = {};
        if (body !== undefined) headers['Content-Type'] = 'application/json';
        if (st.token) headers.Authorization = `Bearer ${st.token}`;
        const res = await fetch(CFG.base + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
        const data = await res.json().catch(() => ({}));
        if (res.status === 401 && path !== CFG.register) { logout(true); throw new Error('نشست شما تمام شده است. دوباره وارد شوید.') }
        if (!res.ok) throw Object.assign(new Error(data.message || data.error || `خطا (${res.status})`), { status: res.status });
        return data;
    }
    const list = r => Array.isArray(r?.data) ? r.data : (Object.values(r?.data || {}).find(Array.isArray) || []);

    /* ---------- ورود ---------- */
    $('#regForm').addEventListener('submit', async e => {
        e.preventDefault();
        const f = new FormData(e.target), btn = $('#regBtn');
        $('#regError').textContent = '';
        if (!f.get('gender')) { $('#regError').textContent = 'لطفاً خانم یا آقا بودن را مشخص کن.'; return }
        btn.disabled = true;
        try {
            const r = await api(CFG.register, { method: 'POST', body: { username: String(f.get('username')).trim(), gender: String(f.get('gender') || ''), accessCode: String(f.get('accessCode')).trim() } });
            st.token = r.data?.token;
            if (!st.token) throw new Error('پاسخ سرور نامعتبر است.');
            localStorage.setItem(TOKEN_KEY, st.token);
            st.me = r.data.player;
            e.target.reset();
            await start(true);
        } catch (err) { $('#regError').textContent = err.message }
        btn.disabled = false;
    });

    function logout(silent) {
        localStorage.removeItem(TOKEN_KEY);
        Object.assign(st, { token: null, me: null, topics: [], qmap: new Map(), answered: new Set(), cur: null, drafts: {} });
        closeSheet(true);
        $('#contest').classList.add('hidden');
        $('#regForm').classList.remove('hidden');
        if (!silent) toast('خارج شدید');
    }

    /* ---------- بارگذاری سؤال‌ها: هر پنج نوع، با صفحه‌بندی و امتحان چند فرمت ---------- */
    async function fetchPaged(typeParam) {
        const out = [];
        let page = 1, totalPages = 1;
        do {
            let r;
            try {
                r = await api(`${CFG.questions(typeParam)}&page=${page}&limit=100`);
            } catch (e) {
                // اگر سرور page/limit را نپذیرفت، یک‌بار بدون آن‌ها
                if (page === 1 && (e.status === 400 || e.status === 422)) return list(await api(CFG.questions(typeParam)));
                throw e;
            }
            out.push(...list(r));
            totalPages = r.pagination?.totalPages || r.data?.pagination?.totalPages || 1;
            page++;
        } while (page <= totalPages && page <= 50);
        return out;
    }
    async function loadType(t) {
        let lastErr;
        for (const v of TYPE_PARAMS[t.key]) {
            try { return await fetchPaged(v) }
            catch (e) { if (e.status === 401) throw e; lastErr = e }
        }
        throw lastErr;
    }

    /* ---------- شروع و ساخت موضوع‌ها ---------- */
    const prio = q => { const c = q.category || {}; const v = c.priority ?? c.order ?? c.sortOrder; return v == null ? 9999 : Number(v) };

    async function start(scroll) {
        const [me, ans, ...qres] = await Promise.allSettled([
            api(CFG.me), api(CFG.myAnswers),
            ...TYPES.map(loadType),
        ]);
        if (me.status === 'fulfilled') st.me = me.value.data;
        if (ans.status === 'fulfilled') st.answered = new Set(list(ans.value).map(a => keyOf(norm(a.questionType), a.questionId)));
        st.qmap = new Map();
        const groups = new Map(), failed = [];
        TYPES.forEach((t, ti) => {
            if (qres[ti].status !== 'fulfilled') {
                failed.push(t.label);
                console.warn(`بارگذاری سؤال‌های «${t.label}» ناموفق بود:`, qres[ti].reason);
            }
            const arr = qres[ti].status === 'fulfilled' ? qres[ti].value : [];
            arr.forEach((q, qi) => {
                const x = { ...q, _type: t.key, _ti: ti, _qi: qi };
                st.qmap.set(keyOf(t.key, q.id), x);
                const c = q.category || {}, id = String(c.id ?? c.title ?? 'other');
                if (!groups.has(id)) groups.set(id, { id, title: c.title || 'سایر', prio: prio(q), qs: [] });
                const g = groups.get(id); g.prio = Math.min(g.prio, prio(q)); g.qs.push(x);
            });
        });
        st.topics = [...groups.values()]
            .map(g => ({ ...g, qs: g.qs.sort((a, b) => a._ti - b._ti || a._qi - b._qi) })) // داخل هر موضوع: به ترتیب نوع سؤال
            .sort((a, b) => a.prio - b.prio || a.title.localeCompare(b.title, 'fa'));
        $('#playerName').textContent = st.me?.username || 'بازیکن';
        $('#regForm').classList.add('hidden');
        $('#contest').classList.remove('hidden');
        showTopics();
        if (failed.length) toast(`سؤال‌های این بخش‌ها بارگذاری نشد: ${failed.join('، ')}`, 'error', 6000);
        if (scroll) $('#contest').scrollIntoView({ behavior: 'smooth' });
    }

    function updateProgress() {
        const total = st.qmap.size, done = [...st.qmap.values()].filter(isDone).length;
        $('#progBar').style.width = (total ? done / total * 100 : 0) + '%';
        $('#progText').textContent = `${fa(done)} از ${fa(total)} سؤال`;
    }

    /* ---------- انتخاب موضوع ---------- */
    function showTopics() {
        st.cur = null;
        $('#mapView').classList.add('hidden');
        $('#topicsView').classList.remove('hidden');
        $('#topics').innerHTML = st.topics.length ? st.topics.map((t, i) => {
            const n = t.qs.length, d = t.qs.filter(isDone).length, full = d === n;
            return `<button class="topic ${full ? 'full' : ''}" data-k="${i}">
      <svg class="rose" viewBox="0 0 60 60" aria-hidden="true"><use href="#rose"/></svg>
      <b>${esc(t.title)}</b>
      <span>${full ? '✓ کامل شد' : `${fa(d)} از ${fa(n)} سؤال`}</span>
      <i class="tbar"><u style="width:${n ? d / n * 100 : 0}%"></u></i>
    </button>`;
        }).join('') : '<div class="card empty">هنوز موضوعی ثبت نشده است.</div>';
        updateProgress();
    }
    $('#topics').addEventListener('click', e => {
        const b = e.target.closest('[data-k]'); if (!b) return;
        st.cur = Number(b.dataset.k);
        $('#topicsView').classList.add('hidden');
        $('#mapView').classList.remove('hidden');
        $('#topicTitle').textContent = st.topics[st.cur].title;
        renderMap();
        $('#mapView').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('#backBtn').addEventListener('click', () => { showTopics(); $('#topicsView').scrollIntoView({ behavior: 'smooth', block: 'start' }) });

    /* ---------- نقشهٔ هر موضوع: هر سؤال یک گره ---------- */
    function renderMap() { $('#map').innerHTML = mapHTML(st.topics[st.cur]); updateProgress() }

    function mapHTML(tp) {
        const qs = tp.qs, N = qs.length, X = i => i === N ? 180 : (i % 2 === 0 ? 270 : 90), Y = i => 62 + i * 98, H = Y(N) + 78;
        const open = i => qs.slice(0, i).every(isDone);
        const seg = (a, b) => `M${X(a)},${Y(a)} C${X(a)},${Y(a) + 52} ${X(b)},${Y(b) - 52} ${X(b)},${Y(b)}`;
        let h = `<svg viewBox="0 0 360 ${H}" role="group" aria-label="نقشهٔ ${esc(tp.title)}"><g fill="#168653" opacity=".08">`;
        for (let k = 0; k * 130 < H; k++)h += `<ellipse cx="${k % 2 ? 318 : 46}" cy="${70 + k * 130}" rx="58" ry="25"/>`;
        h += '</g>';
        for (let k = 0; 130 + k * 190 < H - 40; k++)h += `<use href="#rose" x="${k % 2 ? 14 : 314}" y="${130 + k * 190}" width="32" height="32"/>`;
        for (let j = 0; j < N; j++) {
            const on = isDone(qs[j]);
            h += `<path d="${seg(j, j + 1)}" fill="none" stroke="${on ? '#E5B85C' : '#e9e0cc'}" stroke-width="18" stroke-linecap="round"/><path d="${seg(j, j + 1)}" fill="none" stroke="${on ? '#FFF8EE' : '#c9bb98'}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>`;
        }
        const next = qs.findIndex(x => !isDone(x));
        qs.forEach((q, i) => {
            const lock = !open(i), done = isDone(q), x = X(i), y = Y(i), isNext = i === next;
            const fill = lock ? '#efe6d2' : done ? '#168653' : '#E5B85C', stroke = isNext ? '#075B35' : lock ? '#cdbf9f' : '#fff';
            h += `<g class="node" data-i="${i}" role="button" tabindex="0" aria-disabled="${lock}" aria-label="سؤال ${i + 1}${lock ? ' (قفل)' : ''}">
      ${!lock && !done ? `<circle class="ring" cx="${x}" cy="${y}" r="30" fill="#E5B85C"/>` : ''}
      <circle class="main" cx="${x}" cy="${y}" r="30" fill="${fill}" stroke="${stroke}" stroke-width="${isNext ? 5 : 3}"/>
      <text class="nn" x="${x}" y="${y + 8}" fill="${done ? '#fff' : '#0E2A1D'}">${lock ? '🔒' : done ? '✓' : fa(i + 1)}</text>
      <text class="nl" x="180" y="${y - 2}">${typeLabel(q._type)}</text>
      <text class="nc" x="180" y="${y + 18}">${lock ? 'قفل' : done ? 'پاسخ داده شد' : 'باز'}</text>
    </g>`;
        });
        const fin = next < 0;
        h += `<g>${fin ? `<circle class="ring" cx="180" cy="${Y(N)}" r="34" fill="#E5B85C"/>` : ''}<circle cx="180" cy="${Y(N)}" r="34" fill="${fin ? '#E5B85C' : '#efe6d2'}" stroke="${fin ? '#075B35' : '#cdbf9f'}" stroke-width="3"/><text class="nn" x="180" y="${Y(N) + 10}" style="font-size:30px">🎁</text><text class="nl" x="180" y="${Y(N) + 58}">پایان این موضوع</text></g></svg>`;
        return h;
    }
    function pickNode(g) {
        const i = Number(g.dataset.i), tp = st.topics[st.cur];
        if (!tp.qs.slice(0, i).every(isDone)) return toast('اول سؤال قبلی را جواب بده', 'error');
        openSheet(i);
    }
    $('#map').addEventListener('click', e => { const g = e.target.closest('[data-i]'); if (g) pickNode(g) });
    $('#map').addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const g = e.target.closest('[data-i]'); if (g) { e.preventDefault(); pickNode(g) }
    });

    /* ---------- برگهٔ سؤال ---------- */
    function navHTML(tp, i) {
        if (!isDone(tp.qs[i])) return '';
        return (i < tp.qs.length - 1
            ? `<button class="btn gold block" data-nav="next">سؤال بعدی باز شد</button>`
            : `<div class="ok" style="text-align:center">🎉 این موضوع را تمام کردی</div>`)
            + `<button class="btn ghost block" data-nav="close">بازگشت به نقشه</button>`;
    }
    function openSheet(i) {
        const tp = st.topics[st.cur], q = tp.qs[i]; st.qi = i;
        $('#sheetQ').innerHTML = card(q._type, q);
        $('#sheetNav').innerHTML = navHTML(tp, i);
        $('#sheet').classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        $('#sheetBox').scrollTop = 0;
    }
    function closeSheet(quiet) {
        if ($('#sheet').classList.contains('hidden')) return;
        $('#sheet').classList.add('hidden');
        document.body.style.overflow = '';
        if (quiet || st.cur == null) return;
        renderMap();
        const tp = st.topics[st.cur], n = tp.qs.findIndex(x => !isDone(x));
        $(`#map [data-i="${n < 0 ? tp.qs.length - 1 : n}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    $('#sheetX').addEventListener('click', () => closeSheet());
    $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet() });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet() });

    /* ---------- کارت سؤال ---------- */
    function draft(type, q) {
        const k = keyOf(type, q.id);
        if (!st.drafts[k]) {
            const d = {};
            if (type === 'connections') {
                d.left = q.leftItems || (q.pairs || []).map(p => p.leftValue);
                d.right = (q.rightItems || (q.pairs || []).map(p => p.rightValue)).slice();
                if (!q.rightItems) d.right.sort(() => Math.random() - .5);
                d.map = {}; d.sel = null;
            }
            if (type === 'puzzle') { d.letters = q.letters || [...String(q.scrambled || q.scrambledWord || '').replace(/\s/g, '')]; d.pick = [] }
            st.drafts[k] = d;
        }
        return st.drafts[k];
    }

    function card(type, q) {
        const k = keyOf(type, q.id), done = st.answered.has(k), dis = done ? 'disabled' : '';
        let body = '';
        if (type === 'trueFalse') {
            body = `<div class="opts two"><button class="opt" data-a="tf" data-v="true" ${dis}>✔️ درست</button><button class="opt" data-a="tf" data-v="false" ${dis}>✖️ نادرست</button></div>`;
        } else if (type === 'multiChoice') {
            body = `<div class="opts">${(q.options || []).map(o => `<button class="opt" data-a="mc" data-v="${esc(o.id)}" ${dis}>${esc(o.title)}</button>`).join('')}</div>`;
        } else if (type === 'shortAnswer') {
            body = `<div class="row"><input name="ans" placeholder="پاسخ را بنویس" ${dis}><button class="btn" data-a="short" ${dis}>ارسال</button></div>`;
        } else if (type === 'connections') {
            const d = draft(type, q), pairedR = Object.values(d.map);
            const num = l => Object.keys(d.map).indexOf(l);
            body = `<div class="cn-grid">
      <div class="opts">${d.left.map((l, i) => { const n = num(l), p = n >= 0; return `<button class="cn ${p ? 'paired' : ''} ${d.sel === l ? 'sel' : ''}" ${p ? `style="--c:${COLORS[n % 6]}"` : ''} data-a="L" data-v="${i}" ${dis}>${p ? `<span class="n">${fa(n + 1)}</span>` : ''}${esc(l)}</button>` }).join('')}</div>
      <div class="opts">${d.right.map((r, i) => { const l = Object.keys(d.map).find(x => d.map[x] === r), n = l ? num(l) : -1; return `<button class="cn ${l ? 'paired' : ''}" ${l ? `style="--c:${COLORS[n % 6]}"` : ''} data-a="R" data-v="${i}" ${dis}>${l ? `<span class="n">${fa(n + 1)}</span>` : ''}${esc(r)}</button>` }).join('')}</div>
    </div>
    <div class="row"><button class="btn ghost" data-a="cclear" ${dis}>پاک کردن</button><button class="btn" style="flex:1" data-a="csend" ${done || pairedR.length < d.left.length ? 'disabled' : ''}>ارسال</button></div>`;
        } else if (type === 'puzzle') {
            const d = draft(type, q);
            body = `<div class="slots" aria-label="پاسخ تو">${d.pick.map(i => `<button class="tile in" data-a="unpick" data-v="${i}" ${dis}>${esc(d.letters[i])}</button>`).join('')}</div>
    <div class="pool">${d.letters.map((c, i) => `<button class="tile ${d.pick.includes(i) ? 'used' : ''}" data-a="pick" data-v="${i}" ${done || d.pick.includes(i) ? 'disabled' : ''}>${esc(c)}</button>`).join('')}</div>
    <div class="row"><button class="btn ghost" data-a="pclear" ${dis}>پاک کردن</button><button class="btn" style="flex:1" data-a="psend" ${done || d.pick.length < d.letters.length ? 'disabled' : ''}>ارسال</button></div>`;
        }
        return `<article class="q ${done ? 'done' : ''}" data-t="${type}" data-id="${esc(q.id)}">
    <div class="q-top"><span>${typeLabel(type)}</span><span class="pts">${fa(q.points)} امتیاز</span></div>
    <div class="q-title">${esc(q.title)}</div>
    ${q.description ? `<div class="q-desc">${esc(q.description)}</div>` : ''}
    ${q.imageUrl ? `<img class="q-img" src="${esc(q.imageUrl)}" alt="" loading="lazy">` : ''}
    ${body}
    <div class="ok">${done ? '✓ پاسخ ثبت شد' : ''}</div>
  </article>`;
    }

    const qOf = el => st.qmap.get(keyOf(el.dataset.t, el.dataset.id));
    function repaint(el) { const q = qOf(el); el.outerHTML = card(q._type, q) }

    async function submit(el, answer) {
        const type = el.dataset.t, id = el.dataset.id, k = keyOf(type, id);
        if (st.answered.has(k)) return;
        el.querySelectorAll('button').forEach(b => b.disabled = true);
        const finish = () => { // نتیجه نمایش داده نمی‌شود؛ فقط ثبت شدن
            st.answered.add(k);
            const tp = st.topics[st.cur];
            $('#sheetQ').innerHTML = card(type, qOf(el) || st.qmap.get(k));
            $('#sheetNav').innerHTML = navHTML(tp, st.qi);
            renderMap();
        };
        try {
            await api(CFG.answer, { method: 'POST', body: { questionType: type, questionId: id, answer } });
            finish();
        } catch (err) {
            if (err.status === 409) { finish(); return toast(err.message, 'error') }
            el.querySelectorAll('button').forEach(b => b.disabled = false);
            repaint(el);
            $('#sheetQ .q')?.classList.add('shake');
            toast(err.message, 'error');
        }
    }

    $('#sheet').addEventListener('click', e => {
        const nv = e.target.closest('[data-nav]');
        if (nv) { return nv.dataset.nav === 'next' ? openSheet(st.qi + 1) : closeSheet() }
        const b = e.target.closest('[data-a]'); if (!b) return;
        const el = b.closest('.q'), type = el.dataset.t, v = b.dataset.v, q = qOf(el);
        const d = type === 'connections' || type === 'puzzle' ? draft(type, q) : null;
        switch (b.dataset.a) {
            case 'tf': return submit(el, v === 'true');
            case 'mc': return submit(el, v);
            case 'short': { const val = $('input[name=ans]', el).value.trim(); return val ? submit(el, val) : toast('پاسخ را بنویس', 'error') }
            case 'L': {
                const l = d.left[+v];
                if (d.map[l]) { delete d.map[l]; d.sel = null } else d.sel = d.sel === l ? null : l;
                return repaint(el)
            }
            case 'R': {
                const r = d.right[+v], owner = Object.keys(d.map).find(x => d.map[x] === r);
                if (owner) { delete d.map[owner]; return repaint(el) }
                if (d.sel) { d.map[d.sel] = r; d.sel = null }
                return repaint(el)
            }
            case 'cclear': d.map = {}; d.sel = null; return repaint(el);
            case 'csend': return submit(el, d.left.map(l => ({ leftValue: l, rightValue: d.map[l] })));
            case 'pick': d.pick.push(+v); return repaint(el);
            case 'unpick': d.pick = d.pick.filter(i => i !== +v); return repaint(el);
            case 'pclear': d.pick = []; return repaint(el);
            case 'psend': return submit(el, d.pick.map(i => d.letters[i]).join(''));
        }
    });
    $('#sheet').addEventListener('keydown', e => {
        if (e.key === 'Enter' && e.target.matches('input[name=ans]')) e.target.closest('.q').querySelector('[data-a=short]').click();
    });

    /* ===== اطلاعات هیئت و کارت (اینجا را ویرایش کنید) ===== */
    const NAZR = { bank: 'نام بانک', number: '6037000000000000', holder: 'نام صاحب کارت' };
    const ABOUT = [
        ['آدرس', 'آدرس هیئت را اینجا بنویسید'],
        ['زمان برگزاری', 'روز و ساعت برنامه‌ها'],
        ['تماس', 'شمارهٔ تماس یا آیدی'],
    ];
    $('#bankName').textContent = NAZR.bank;
    $('#bankHolder').textContent = NAZR.holder;
    $('#bankNum').textContent = NAZR.number.replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1 ');
    $('#aboutRows').innerHTML = ABOUT.map(([k, v]) => `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('');
    $('#copyBtn').addEventListener('click', async () => {
        const n = NAZR.number.replace(/\D/g, '');
        try { await navigator.clipboard.writeText(n) }
        catch { const t = document.createElement('textarea'); t.value = n; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove() }
        toast('شمارهٔ کارت کپی شد');
    });

    /* ریسمان: پرچم‌های کوچک و فانوس */
    (() => {
        const cols = ['#F2C6D0', '#E5B85C', '#FFF8EE', '#3fb27a']; let h = '', i = 0;
        const Y = t => 12 * (1 - t) ** 2 + 152 * t * (1 - t) + 12 * t * t;
        for (let k = 0; k < 2; k++)for (let s = 1; s < 8; s++) {
            const t = s / 8, x = k * 400 + 400 * t, y = Y(t);
            if (s === 4) {
                h += `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 22}" stroke="#E5B85C" stroke-width="1.5"/><rect x="${x - 9}" y="${y + 22}" width="18" height="26" rx="8" fill="#E5B85C"/><rect x="${x - 5}" y="${y + 27}" width="10" height="16" rx="5" fill="#F2C6D0"/><circle cx="${x}" cy="${y + 52}" r="3" fill="#E5B85C"/>`;
            } else {
                h += `<path d="M${x - 10},${y} L${x + 10},${y} L${x},${y + 24}Z" fill="${cols[i++ % 4]}" stroke="#E5B85C" stroke-width="1"/>`;
            }
        }
        h += `<line x1="400" y1="12" x2="400" y2="34" stroke="#E5B85C" stroke-width="1.5"/><circle cx="400" cy="44" r="10" fill="#F2C6D0" stroke="#E5B85C" stroke-width="2"/><circle cx="400" cy="44" r="4" fill="#E5B85C"/>`;
        $('#flags').innerHTML = h;
    })();
    /* گلبرگ‌های در حال ریزش */
    (() => {
        const box = $('#petals'); let h = '';
        for (let i = 0; i < 16; i++) {
            const l = Math.random() * 100, d = Math.random() * 12, t = 9 + Math.random() * 9, s = .7 + Math.random() * .8;
            h += `<span class="petal" style="left:${l}%;animation-duration:${t}s;animation-delay:-${d}s;scale:${s}"></span>`;
        }
        box.innerHTML = h;
    })();
    $('#logo').addEventListener('error', e => { e.target.src = LOGO_FALLBACK }, { once: true });

    if (st.token) start(false).catch(() => logout(true));
})();