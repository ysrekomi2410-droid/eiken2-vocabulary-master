'use strict';
/* =============================================================
   みんなの まち すごろく — 画面（ブラウザ）
   ============================================================= */
(() => {
  const app = document.getElementById('app');
  const overlay = document.getElementById('overlay');
  const toastEl = document.getElementById('toast');
  const connEl = document.getElementById('conn');
  const floaters = document.getElementById('floaters');

  // ---------- 文字の 表示 ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // {漢字|かんじ} → <ruby>
  const furi = (s) => esc(s).replace(/\{([^|{}]+)\|([^{}]+)\}/g, '<ruby>$1<rt>$2</rt></ruby>');

  // ---------- 保存（このブラウザだけ） ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('sugoroku.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('sugoroku.' + k, JSON.stringify(v)); } catch { /* ignore */ } },
    del(k) { try { localStorage.removeItem('sugoroku.' + k); } catch { /* ignore */ } },
  };
  const prefs = store.get('prefs', { furi: true, sound: true });
  let session = store.get('session', null); // { code, token, playerId }
  const profile = store.get('profile', { name: '', avatar: '' });

  let meta = { avatars: ['🐱', '🐶', '🐼', '🦊', '🐸', '🐧', '🐰', '🐻'], maxPlayers: 8 };
  let state = null;
  let es = null;
  let firstState = true;
  let lastRollId = null;
  let animUntil = 0;
  let animTimer = null;
  let lastPhase = null;
  let lastCardKey = null;
  const seenReactions = new Set();
  const myAnswers = {}; // カードごとの じぶんの こたえ
  let busy = false;
  let shownCardKey = null;

  // ---------- 効果音 ----------
  let actx = null;
  function beep(freq, dur = 0.1, type = 'sine', when = 0, vol = 0.15) {
    if (!prefs.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime + when;
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(actx.destination);
      o.start(t);
      o.stop(t + dur);
    } catch { /* 音が でなくても OK */ }
  }
  const sfx = {
    dice() { for (let i = 0; i < 8; i++) beep(300 + Math.random() * 300, 0.05, 'square', i * 0.11, 0.06); },
    good() { [523, 659, 784].forEach((f, i) => beep(f, 0.18, 'triangle', i * 0.1)); },
    bad() { [392, 330].forEach((f, i) => beep(f, 0.22, 'sawtooth', i * 0.15, 0.07)); },
    pop() { beep(880, 0.08, 'triangle'); },
    win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => beep(f, 0.2, 'triangle', i * 0.12)); },
    turn() { [660, 880].forEach((f, i) => beep(f, 0.12, 'sine', i * 0.12)); },
  };

  // ---------- トップバー ----------
  const furiBtn = document.getElementById('furiToggle');
  const soundBtn = document.getElementById('soundToggle');
  function applyPrefs() {
    document.body.classList.toggle('no-furi', !prefs.furi);
    furiBtn.setAttribute('aria-pressed', String(prefs.furi));
    soundBtn.setAttribute('aria-pressed', String(prefs.sound));
    soundBtn.textContent = prefs.sound ? '🔊' : '🔇';
    store.set('prefs', prefs);
  }
  furiBtn.onclick = () => { prefs.furi = !prefs.furi; applyPrefs(); };
  soundBtn.onclick = () => { prefs.sound = !prefs.sound; applyPrefs(); if (prefs.sound) sfx.pop(); };
  applyPrefs();

  // ---------- 通信 ----------
  async function api(path, body) {
    const res = await fetch(path, body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    let data = {};
    try { data = await res.json(); } catch { /* ignore */ }
    if (!res.ok) { const e = new Error(data.error || 'エラーが おきました'); e.status = res.status; throw e; }
    return data;
  }

  let toastTimer = null;
  function toast(msg, ms = 3200) {
    toastEl.innerHTML = furi(msg);
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), ms);
  }

  async function send(action) {
    if (!session || busy) return;
    busy = true;
    try {
      await api(`/api/rooms/${session.code}/action`, { token: session.token, action });
    } catch (e) {
      toast(e.message);
    } finally {
      busy = false;
    }
  }

  function connect() {
    if (es) es.close();
    firstState = true;
    es = new EventSource(`/api/rooms/${encodeURIComponent(session.code)}/stream?token=${encodeURIComponent(session.token)}`);
    es.onopen = () => connEl.classList.add('hidden');
    es.onmessage = (ev) => { connEl.classList.add('hidden'); onState(JSON.parse(ev.data)); };
    es.onerror = () => {
      connEl.classList.remove('hidden');
      if (es.readyState === EventSource.CLOSED) setTimeout(checkRoom, 2500);
    };
  }

  async function checkRoom() {
    if (!session) return;
    try {
      await api(`/api/rooms/${session.code}`);
      connect();
    } catch (e) {
      if (e.status === 404) { leaveLocal(); toast('へやが みつかりませんでした'); } else setTimeout(checkRoom, 4000);
    }
  }

  function leaveLocal() {
    if (es) es.close();
    es = null;
    session = null;
    state = null;
    store.del('session');
    overlay.classList.add('hidden');
    connEl.classList.add('hidden');
    history.replaceState(null, '', '/');
    renderHome();
  }

  // ---------- 状態を うけとった ----------
  function onState(s) {
    if (session && !s.players.some((p) => p.id === session.playerId)) { leaveLocal(); return; }
    const prev = state;
    // サイコロ
    if (s.roll && s.roll.id !== lastRollId) {
      if (!firstState) {
        animUntil = Date.now() + 1200;
        sfx.dice();
        clearTimeout(animTimer);
        animTimer = setTimeout(() => { render(); afterAnim(); }, 1250);
      }
      lastRollId = s.roll.id;
    }
    // スタンプ
    if (s.card && s.card.type === 'talk') {
      for (const r of s.card.reactions) {
        if (!seenReactions.has(r.id)) {
          seenReactions.add(r.id);
          if (!firstState) { floatStamp(r.stamp); sfx.pop(); }
        }
      }
    }
    // クイズの こたえ
    if (!firstState && s.card && s.card.type === 'quiz' && s.card.revealed && prev && prev.card && prev.card.type === 'quiz' && !prev.card.revealed) {
      const me = s.card.answers[session.playerId];
      if (me !== undefined) (me === s.card.answer ? sfx.good : sfx.bad)();
    }
    // じぶんの ばん
    if (!firstState && s.phase === 'roll' && s.currentId === session.playerId && !(prev && prev.phase === 'roll' && prev.currentId === s.currentId)) {
      setTimeout(sfx.turn, Date.now() < animUntil ? 1300 : 0);
    }
    if (s.phase === 'ended' && lastPhase && lastPhase !== 'ended') { confetti(); sfx.win(); }
    lastPhase = s.phase;
    state = s;
    firstState = false;
    if (Date.now() >= animUntil) { render(); afterAnim(); } else render();
  }

  function afterAnim() {
    if (!state || !state.card) return;
    const key = cardKey();
    if (key === lastCardKey) return;
    lastCardKey = key;
    const c = state.card;
    if (c.type === 'goal') { confetti(); sfx.win(); } else if (c.type === 'event') (c.tone === 'bad' ? sfx.bad : sfx.good)();
  }
  const cardKey = () => (state && state.card ? `${state.roll && state.roll.id}:${state.card.type}` : null);

  // ---------- ヘルパー ----------
  const player = (id) => state && state.players.find((p) => p.id === id);
  const isMe = (id) => session && id === session.playerId;
  const nameOf = (p) => (p ? esc(p.name) : '');

  function floatStamp(stamp) {
    const el = document.createElement('div');
    el.className = 'floater';
    el.textContent = stamp;
    el.style.left = 10 + Math.random() * 80 + '%';
    floaters.appendChild(el);
    setTimeout(() => el.remove(), 2100);
  }
  function confetti() {
    const items = ['🎉', '🎊', '⭐', '🌸', '🎈', '✨'];
    for (let i = 0; i < 36; i++) {
      const el = document.createElement('div');
      el.className = 'confetti';
      el.textContent = items[i % items.length];
      el.style.left = Math.random() * 100 + 'vw';
      el.style.animationDuration = 2 + Math.random() * 2.5 + 's';
      el.style.animationDelay = Math.random() * 0.8 + 's';
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 5500);
    }
  }

  // ---------- ホーム ----------
  function roomFromUrl() {
    const q = new URLSearchParams(location.search).get('room');
    const p = location.pathname.replace(/^\/+|\/+$/g, '');
    const c = (q || (/^[A-Za-z0-9]{4,6}$/.test(p) ? p : '') || '').toUpperCase();
    return c;
  }

  function avatarPicker() {
    if (!profile.avatar || !meta.avatars.includes(profile.avatar)) profile.avatar = meta.avatars[Math.floor(Math.random() * meta.avatars.length)];
    return `<div class="avatars" role="group" aria-label="アイコン">${meta.avatars.map((a) =>
      `<button type="button" class="avatar-btn" data-av="${esc(a)}" aria-pressed="${a === profile.avatar}">${esc(a)}</button>`).join('')}</div>`;
  }

  function renderHome(msg) {
    overlay.classList.add('hidden');
    const code = roomFromUrl();
    const joinPanel = `
      <section class="panel">
        <h2>🚪 へやに はいる</h2>
        <p class="muted">へやを つくった {人|ひと}に コードを きいてね</p>
        <div class="field"><label for="code">へやコード</label>
          <input id="code" class="input code" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABCD" value="${esc(code)}"></div>
        <p></p>
        <button class="btn blue wide" id="joinBtn" type="button">はいる ▶</button>
      </section>`;
    const createPanel = `
      <section class="panel">
        <h2>🏠 へやを つくる</h2>
        <p class="muted">あたらしい ゲームを はじめます。コードを みんなに おしえてね</p>
        <button class="btn wide" id="createBtn" type="button">へやを つくる ✨</button>
      </section>`;
    app.innerHTML = furiAll(`
      <div class="hero">
        <div class="emoji">🏘️🎲🤝</div>
        <h1>みんなの まち すごろく</h1>
        <p>サイコロを ふって、{地域|ちいき}の ルールを {学|まな}ぼう！<br>おはなしして、なかよく なろう！</p>
      </div>
      ${msg ? `<div class="panel center">${esc(msg)}</div>` : ''}
      <section class="panel">
        <h2>① あなたの こと</h2>
        <div class="field"><label for="name">なまえ（ニックネーム OK）</label>
          <input id="name" class="input" maxlength="12" autocomplete="nickname" placeholder="れい：マリア / たなか" value="${esc(profile.name)}"></div>
        <p style="margin:12px 0 4px;font-weight:700">すきな アイコンを えらんでね</p>
        ${avatarPicker()}
      </section>
      <h2 style="margin-left:4px">② あそぶ</h2>
      <div class="home-grid">${code ? joinPanel + createPanel : createPanel + joinPanel}</div>
      ${howtoHtml()}
    `);
    app.querySelectorAll('.avatar-btn').forEach((b) => b.onclick = () => {
      profile.avatar = b.dataset.av;
      app.querySelectorAll('.avatar-btn').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      sfx.pop();
    });
    const nameEl = document.getElementById('name');
    const codeEl = document.getElementById('code');
    nameEl.oninput = () => { profile.name = nameEl.value; };
    codeEl.oninput = () => { codeEl.value = codeEl.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
    codeEl.onkeydown = (e) => { if (e.key === 'Enter') join(); };
    document.getElementById('createBtn').onclick = create;
    document.getElementById('joinBtn').onclick = join;

    function checkName() {
      profile.name = nameEl.value.trim();
      if (!profile.name) { toast('なまえを {入|い}れてください'); nameEl.focus(); return false; }
      store.set('profile', profile);
      return true;
    }
    async function create() {
      if (!checkName()) return;
      try {
        const r = await api('/api/rooms', { name: profile.name, avatar: profile.avatar });
        startSession(r);
      } catch (e) { toast(e.message); }
    }
    async function join() {
      if (!checkName()) return;
      const c = codeEl.value.trim().toUpperCase();
      if (!c) { toast('へやコードを {入|い}れてください'); codeEl.focus(); return; }
      try {
        const r = await api(`/api/rooms/${encodeURIComponent(c)}/join`, { name: profile.name, avatar: profile.avatar });
        startSession(r);
      } catch (e) { toast(e.message); }
    }
  }

  function startSession(r) {
    session = { code: r.code, token: r.token, playerId: r.playerId };
    store.set('session', session);
    history.replaceState(null, '', `/?room=${r.code}`);
    app.innerHTML = '<div class="panel center">⏳ よみこみ{中|ちゅう}…</div>';
    connect();
  }

  const furiAll = (html) => html.replace(/\{([^|{}<>]+)\|([^{}<>]+)\}/g, '<ruby>$1<rt>$2</rt></ruby>');

  function howtoHtml() {
    return `<section class="panel">
      <h2>📖 あそびかた</h2>
      <div class="howto">
        <div><b>🎲</b>じぶんの ばんに サイコロを ふる</div>
        <div><b>❓</b>クイズは みんなで こたえる。せいかいで +1</div>
        <div><b>💬</b>おはなしカードは みんなで はなす</div>
        <div><b>👍</b>スタンプを おくると ❤ つながりポイント</div>
        <div><b>🏆</b>ゴールを めざそう！</div>
      </div>
    </section>`;
  }

  // ---------- 画面の きりかえ ----------
  function render() {
    if (!state || !session) return;
    if (state.phase === 'lobby') renderLobby();
    else if (state.phase === 'ended') renderResult();
    else renderGame();
  }

  // ---------- ロビー ----------
  function renderLobby() {
    overlay.classList.add('hidden');
    const url = `${location.origin}/?room=${state.code}`;
    const s = state.settings;
    const seg = (key, opts) => `<div class="seg">${opts.map(([v, label]) =>
      `<button type="button" data-set="${key}" data-val="${v}" aria-pressed="${s[key] === v}">${label}</button>`).join('')}</div>`;
    app.innerHTML = furiAll(`
      <section class="panel code-box">
        <div class="muted">へやコード</div>
        <div class="code-big">${esc(state.code)}</div>
        <p class="muted" style="margin:4px 0">この コードか URLを みんなに おしえてね</p>
        <div class="share-url" id="shareUrl">${esc(url)}</div>
        <div class="row" style="justify-content:center;margin-top:10px">
          <button class="btn ghost small" id="copyBtn" type="button">📋 URLを コピー</button>
          ${navigator.share ? '<button class="btn ghost small" id="shareBtn" type="button">📤 シェア</button>' : ''}
        </div>
      </section>
      <section class="panel">
        <h2>👥 さんかしている {人|ひと}（${state.players.length}/${meta.maxPlayers}）</h2>
        <ul class="plist">${state.players.map((p) => `
          <li><span class="dot ${p.online ? 'on' : ''}" title="${p.online ? 'オンライン' : 'オフライン'}"></span>
          <span class="av">${esc(p.avatar)}</span><span>${nameOf(p)}${isMe(p.id) ? '<br><small class="muted">（あなた）</small>' : ''}</span></li>`).join('')}
        </ul>
      </section>
      <section class="panel">
        <h2>⚙️ せってい</h2>
        <p style="margin:0 0 4px;font-weight:700">ながさ</p>
        ${seg('length', [['short', '⏱️ みじかい（20マス・{約|やく}20{分|ぷん}）'], ['normal', '🕐 ふつう（30マス・{約|やく}40{分|ぷん}）']])}
        <p style="margin:12px 0 4px;font-weight:700">ゲームが おわる とき</p>
        ${seg('endMode', [['first', '🥇 だれか 1{人|ひとり}が ゴール'], ['all', '🤝 みんなが ゴール']])}
      </section>
      <section class="panel center">
        <button class="btn huge green" id="startBtn" type="button">▶ ゲーム スタート！</button>
        <p class="muted">みんな そろったら おしてね（だれが おしても OK）</p>
        <button class="btn ghost small" id="leaveBtn" type="button">へやから でる</button>
      </section>
      ${howtoHtml()}
    `);
    app.querySelectorAll('[data-set]').forEach((b) => b.onclick = () => send({ type: 'settings', settings: { [b.dataset.set]: b.dataset.val } }));
    document.getElementById('startBtn').onclick = () => send({ type: 'start' });
    document.getElementById('leaveBtn').onclick = async () => {
      if (!confirm('へやから でますか？')) return;
      await send({ type: 'leave' });
      leaveLocal();
    };
    document.getElementById('copyBtn').onclick = async () => {
      try { await navigator.clipboard.writeText(url); toast('コピーしました！'); } catch {
        const r = document.createRange(); r.selectNodeContents(document.getElementById('shareUrl'));
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); toast('URLを えらびました。コピーしてね');
      }
    };
    const sb = document.getElementById('shareBtn');
    if (sb) sb.onclick = () => navigator.share({ title: 'みんなの まち すごろく', text: `へやコード: ${state.code}`, url }).catch(() => {});
  }

  // ---------- ゲーム画面 ----------
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const diceHtml = (v, rolling) => `<div class="dice v${v} ${rolling ? 'rolling' : ''}" id="dice" aria-label="サイコロ ${v}">${
    Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[v].includes(i) ? 'on' : ''}"></i>`).join('')}</div>`;

  let diceSpin = null;
  function renderGame() {
    const animating = Date.now() < animUntil;
    const cur = player(state.currentId);
    const me = player(session.playerId);
    const myTurn = cur && isMe(cur.id);
    const cols = window.innerWidth < 640 ? 5 : 10;
    const goal = state.board.length - 1;

    // ボード
    const posOf = (p) => (animating && state.roll && p.id === state.roll.by ? state.roll.from : p.pos);
    const hot = !animating && state.phase === 'card' && cur ? cur.pos : -1;
    const squares = state.board.map((sq, i) => {
      const r = Math.floor(i / cols);
      const c = r % 2 === 0 ? i % cols : cols - 1 - (i % cols);
      const toks = state.players.filter((p) => state.order.includes(p.id) && posOf(p) === i)
        .map((p) => `<span class="tok ${cur && p.id === cur.id ? 'cur' : ''}" title="${nameOf(p)}">${esc(p.avatar)}</span>`).join('');
      return `<div class="sq ${sq.kind} ${i === hot ? 'hot' : ''}" style="grid-row:${r + 1};grid-column:${c + 1}">
        <span class="no">${i === 0 || i === goal ? '' : i}</span>
        <span class="ic">${esc(sq.icon)}</span><span class="lb">${esc(sq.label)}</span>
        <div class="tokens">${toks}</div></div>`;
    }).join('');

    // ばんの 表示
    let banner;
    if (state.phase === 'roll' && myTurn && !animating) {
      banner = `<div class="turn-banner mine"><span class="av">${esc(me.avatar)}</span>
        <div class="grow"><div class="who">あなたの ばん！</div><div class="muted">サイコロを ふろう</div></div></div>`;
    } else if (cur) {
      banner = `<div class="turn-banner"><span class="av">${esc(cur.avatar)}</span>
        <div class="grow"><div class="who">${nameOf(cur)}さんの ばん</div>
        <div class="muted">${state.phase === 'roll' ? (cur.online ? 'サイコロを まっています…' : '⚠️ つながっていません') : 'カードを {見|み}ています'}</div></div></div>`;
    } else banner = '';

    const rollValue = state.roll ? state.roll.value : 1;
    let diceControls = '';
    if (state.phase === 'roll' && !animating) {
      if (myTurn) diceControls = '<button class="btn huge" id="rollBtn" type="button">🎲 サイコロを ふる</button>';
      else if (cur && !cur.online) diceControls = `<button class="btn ghost small" id="skipBtn" type="button">⏭️ ${nameOf(cur)}さんの ばんを とばす</button>`;
    }

    const playersHtml = state.order.map((id) => player(id)).filter(Boolean).map((p) => `
      <div class="pcard ${cur && p.id === cur.id ? 'cur' : ''} ${isMe(p.id) ? 'me' : ''} ${p.online ? '' : 'off'}">
        <span class="av">${esc(p.avatar)}</span>
        <div style="min-width:0"><span class="nm">${nameOf(p)}</span>
          <span>${p.rank ? `🏆 ${p.rank}ばん` : p.pos === 0 ? 'スタート' : `${p.pos}マス`} ・ ❤ ${p.hearts}${p.rest ? ' ・ 💤' : ''}${p.online ? '' : ' ・ 📴'}</span></div>
      </div>`).join('');

    app.innerHTML = furiAll(`
      <div class="game">
        <div>
          ${banner}
          <div class="panel dice-area" style="margin-top:12px">
            ${diceHtml(rollValue, animating)}
            ${diceControls}
            ${animating && state.roll ? `<div class="who" style="font-weight:800">${nameOf(player(state.roll.by))}さんが ふっています…</div>` : ''}
          </div>
          <div class="board" style="grid-template-columns:repeat(${cols},1fr)">${squares}</div>
          <div class="legend">
            <span style="--c:#9fdcb7">いいこと</span><span style="--c:#f4b0b0">ざんねん</span>
            <span style="--c:#f2d36b">みんなで</span><span style="--c:#a7c6fb">❓ クイズ</span><span style="--c:#c8b2fb">💬 おはなし</span>
          </div>
        </div>
        <aside class="side">
          <section class="panel" style="margin:0">
            <h3>👥 プレイヤー <small class="muted">（${state.round}{周目|しゅうめ}）</small></h3>
            <div class="players">${playersHtml}</div>
          </section>
          <section class="panel" style="margin:0">
            <h3>📝 できごと</h3>
            <ul class="log">${state.log.slice().reverse().map((l) => `<li>${esc(l.text)}</li>`).join('')}</ul>
          </section>
          <section class="panel center" style="margin:0">
            <div class="muted">へやコード <b style="letter-spacing:.15em">${esc(state.code)}</b></div>
            <button class="btn ghost small" id="endBtn" type="button">🏁 ゲームを おわる</button>
          </section>
        </aside>
      </div>
    `);

    // サイコロの くるくる
    clearInterval(diceSpin);
    if (animating) {
      diceSpin = setInterval(() => {
        const d = document.getElementById('dice');
        if (!d || Date.now() >= animUntil) { clearInterval(diceSpin); return; }
        const v = 1 + Math.floor(Math.random() * 6);
        d.className = `dice v${v} rolling`;
        d.querySelectorAll('i').forEach((el, i) => el.classList.toggle('on', PIPS[v].includes(i)));
      }, 90);
    }

    const rb = document.getElementById('rollBtn');
    if (rb) rb.onclick = () => { rb.disabled = true; send({ type: 'roll' }); };
    const sk = document.getElementById('skipBtn');
    if (sk) sk.onclick = () => send({ type: 'skip' });
    document.getElementById('endBtn').onclick = () => { if (confirm('みんなの ゲームを おわりにしますか？')) send({ type: 'end' }); };

    if (state.phase === 'card' && state.card && !animating) renderCard();
    else overlay.classList.add('hidden');
  }

  // ---------- カード ----------
  const STAMP_LABELS = { '👍': 'いいね', '😊': 'にこにこ', '😲': 'びっくり', '🙌': 'わたしも' };

  function nextButtons(owner, label) {
    const mine = isMe(owner.id);
    if (mine || !owner.online) return `<button class="btn huge ${mine ? '' : 'blue'}" data-next type="button">${label}</button>`;
    return `<div class="hint center">${nameOf(owner)}さんが「つぎへ」を おします</div>
      <button class="btn ghost small" data-next type="button">かわりに すすめる ▶</button>`;
  }

  function renderCard() {
    const c = state.card;
    const owner = player(c.playerId) || { id: '', name: '', avatar: '', online: false };
    const who = `<span>${esc(owner.avatar)} ${nameOf(owner)}さん</span>`;
    let html = '';

    if (c.type === 'event') {
      const tagText = { good: '🌟 いいこと', bad: '💦 ざんねん', all: '🤝 みんなで' }[c.tone];
      const diff = c.to - c.from;
      const effect = c.tone === 'all' ? 'みんな すすむ！' : diff > 0 ? `${diff}マス すすむ！` : diff < 0 ? `${-diff}マス もどる` : '1{回|かい} {休|やす}み';
      html = `<div class="card ${c.tone}">
        <div class="card-head"><span class="tag ${c.tone}">${tagText}</span>${who}</div>
        <div class="big-ic">${esc(c.icon)}</div>
        <div class="q center">${furi(c.text)}</div>
        <div class="sub">${furi(c.sub)}</div>
        <div class="effect ${c.tone}">${effect}</div>
        <div class="card-actions">${nextButtons(owner, 'OK！ つぎへ ▶')}</div></div>`;
    } else if (c.type === 'quiz') {
      const key = `${state.roll && state.roll.id}`;
      const mine = myAnswers[key];
      const answeredIds = c.revealed ? Object.keys(c.answers) : c.answered;
      const notYet = state.players.filter((p) => p.online && !answeredIds.includes(p.id));
      const choices = c.choices.map((ch, i) => {
        if (!c.revealed) {
          return `<button class="choice" type="button" data-choice="${i}" aria-pressed="${mine === i}"><span class="mk">${'ABCD'[i]}</span><span>${furi(ch)}</span></button>`;
        }
        const pickers = Object.entries(c.answers).filter(([, v]) => v === i).map(([pid]) => esc(player(pid)?.avatar || '')).join('');
        const right = i === c.answer;
        return `<div class="choice ${right ? 'right' : 'wrong'}"><span class="mk">${'ABCD'[i]}</span><span>${furi(ch)}</span>
          <span class="who">${pickers}</span><span class="res">${right ? '⭕' : ''}</span></div>`;
      }).join('');
      html = `<div class="card quiz">
        <div class="card-head"><span class="tag quiz">❓ クイズ</span>${who}</div>
        <div class="big-ic">${esc(c.icon)}</div>
        <div class="q">${furi(c.q)}</div>
        <div class="muted" style="margin-bottom:6px">みんなで こたえよう！ ${nameOf(owner)}さんが せいかいすると +1マス</div>
        <div class="choices">${choices}</div>
        ${c.revealed ? `
          <div class="effect ${c.bonus ? 'good' : ''}">${c.bonus ? `⭕ ${nameOf(owner)}さん せいかい！ +1マス` : 'こたえを たしかめよう！'}</div>
          <div class="explain">💡 ${furi(c.explain)}</div>
          <div class="hint" style="margin-top:10px">💬 あなたの {国|くに}や {地域|ちいき}では どうですか？ みんなで はなしてみよう！</div>
          <div class="card-actions">${nextButtons(owner, 'つぎへ ▶')}</div>` : `
          <div class="hint" style="margin-top:10px">✅ こたえた：${answeredIds.map((id) => esc(player(id)?.avatar || '')).join(' ') || 'まだ だれも'}
            ${notYet.length ? `<br>⏳ まだ：${notYet.map((p) => esc(p.avatar)).join(' ')}` : ''}</div>
          <div class="card-actions"><button class="btn blue" type="button" id="revealBtn">👀 こたえを {見|み}る</button></div>`}
      </div>`;
    } else if (c.type === 'talk') {
      const counts = {};
      for (const r of c.reactions) counts[r.stamp] = (counts[r.stamp] || 0) + 1;
      const mineSpeaker = isMe(owner.id);
      const stamps = state.stamps.map((s) => `<button class="stamp" type="button" data-stamp="${esc(s)}" ${mineSpeaker ? 'disabled' : ''} aria-label="${STAMP_LABELS[s] || ''}">${esc(s)}${counts[s] ? `<span class="n">${counts[s]}</span>` : ''}</button>`).join('');
      html = `<div class="card talk">
        <div class="card-head"><span class="tag talk">💬 おはなし</span>${who}</div>
        <div class="big-ic">${esc(c.icon)}</div>
        <div class="q">${furi(c.q)}</div>
        <div class="hint">${mineSpeaker
          ? '🎤 あなたから はなしてね！ そのあと、みんなにも きいてみよう。<br>せいかいは ありません。'
          : `🎤 ${nameOf(owner)}さんから はなします。あなたの ことも おしえてね！<br>👇 スタンプを おくると ${nameOf(owner)}さんに ❤`}</div>
        <div style="margin-top:12px" class="stamps">${stamps}</div>
        <div class="stamp-labels">${state.stamps.map((s) => `<span>${STAMP_LABELS[s] || ''}</span>`).join('')}</div>
        <div class="card-actions">${nextButtons(owner, '🙆 おわり！ つぎへ ▶')}</div>
      </div>`;
    } else if (c.type === 'goal') {
      html = `<div class="card goal">
        <div class="card-head"><span class="tag goal">🏆 ゴール</span>${who}</div>
        <div class="big-ic">🎉🏆🎉</div>
        <div class="q center">${nameOf(owner)}さん ゴール！<br>${c.rank}ばんめ です！</div>
        <div class="sub">おめでとう！ ゴールしても、クイズや おはなしに さんか できるよ</div>
        <div class="card-actions">${nextButtons(owner, 'つぎへ ▶')}</div></div>`;
    }
    const ok = cardKey();
    if (ok !== shownCardKey || overlay.classList.contains('hidden')) html = html.replace('class="card ', 'class="card enter ');
    shownCardKey = ok;
    const scroll = overlay.firstElementChild ? overlay.firstElementChild.scrollTop : 0;
    overlay.innerHTML = furiAll(html);
    overlay.classList.remove('hidden');
    if (overlay.firstElementChild) overlay.firstElementChild.scrollTop = scroll;

    overlay.querySelectorAll('[data-next]').forEach((b) => b.onclick = () => { b.disabled = true; send({ type: 'next' }); });
    overlay.querySelectorAll('[data-choice]').forEach((b) => b.onclick = () => {
      const i = Number(b.dataset.choice);
      myAnswers[`${state.roll && state.roll.id}`] = i;
      overlay.querySelectorAll('[data-choice]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      sfx.pop();
      send({ type: 'answer', choice: i });
    });
    const rv = document.getElementById('revealBtn');
    if (rv) rv.onclick = () => {
      if (c.answered.length === 0 && !confirm('まだ だれも こたえていません。こたえを 見ますか？')) return;
      send({ type: 'reveal' });
    };
    overlay.querySelectorAll('[data-stamp]').forEach((b) => b.onclick = () => send({ type: 'react', stamp: b.dataset.stamp }));
  }

  // ---------- けっか ----------
  function renderResult() {
    overlay.classList.add('hidden');
    const list = state.players.filter((p) => state.order.includes(p.id)).sort((a, b) =>
      (a.rank || 99) - (b.rank || 99) || b.pos - a.pos || b.hearts - a.hearts);
    const medals = ['🥇', '🥈', '🥉'];
    const total = list.reduce((s, p) => s + p.hearts, 0);
    const bestHeart = Math.max(0, ...list.map((p) => p.hearts));
    app.innerHTML = furiAll(`
      <section class="panel center">
        <div style="font-size:60px">🎊🏆🎊</div>
        <h1>ゲーム おわり！</h1>
        <p>みんな、おつかれさまでした！</p>
      </section>
      <section class="panel">
        <div class="together">🤝 みんなの つながりポイント<br><b>❤ ${total}</b></div>
        <p class="muted center">はなしたり、スタンプを おくったり すると ふえます</p>
      </section>
      <section class="panel">
        <h2>🏅 けっか</h2>
        <ol class="podium">${list.map((p, i) => `
          <li><span class="rk">${medals[i] || i + 1}</span><span class="av">${esc(p.avatar)}</span>
            <div><div class="nm">${nameOf(p)}${isMe(p.id) ? ' <small class="muted">（あなた）</small>' : ''}</div>
            <div class="muted">${p.rank ? 'ゴール！' : `${p.pos}マス`}${p.hearts === bestHeart && bestHeart > 0 ? ' ・ 💖 はなし{上手|じょうず}賞' : ''}</div></div>
            <div class="stats">❤ ${p.hearts}<br>⭕ ${p.correct}{問|もん}</div></li>`).join('')}
        </ol>
      </section>
      <section class="panel">
        <h2>🌱 きょうの ふりかえり</h2>
        <ul>
          <li>あたらしく {知|し}った ルールは ありましたか？</li>
          <li>みんなの {国|くに}や {地域|ちいき}の はなしで、おもしろかった ことは？</li>
          <li>あした、{近所|きんじょ}の {人|ひと}に あいさつ してみよう！</li>
        </ul>
      </section>
      <section class="panel center">
        <div class="row" style="justify-content:center">
          <button class="btn green" id="againBtn" type="button">🔁 もう いちど あそぶ</button>
          <button class="btn ghost" id="homeBtn" type="button">🏠 ホームへ</button>
        </div>
      </section>
    `);
    document.getElementById('againBtn').onclick = () => send({ type: 'restart' });
    document.getElementById('homeBtn').onclick = leaveLocal;
  }

  // ---------- はじまり ----------
  document.getElementById('brand').onclick = () => { if (!session) renderHome(); };
  let resizeTimer = null;
  let lastCols = window.innerWidth < 640 ? 5 : 10;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const cols = window.innerWidth < 640 ? 5 : 10;
      if (cols !== lastCols && state && (state.phase === 'roll' || state.phase === 'card')) { lastCols = cols; renderGame(); }
      lastCols = cols;
    }, 200);
  });

  (async function init() {
    try { meta = await api('/api/meta'); } catch { /* つかえる デフォルトで つづける */ }
    const urlCode = roomFromUrl();
    if (session && (!urlCode || urlCode === session.code)) {
      app.innerHTML = '<div class="panel center">⏳ よみこみ中…</div>';
      try {
        const s = await api(`/api/rooms/${session.code}`);
        if (!s.players.some((p) => p.id === session.playerId)) throw Object.assign(new Error(''), { status: 404 });
        history.replaceState(null, '', `/?room=${session.code}`);
        connect();
        return;
      } catch (e) {
        if (e.status === 404) { store.del('session'); session = null; } else { connect(); return; }
      }
    }
    renderHome();
  })();
})();
