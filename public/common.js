'use strict';
/* =============================================================
   ホスト画面・参加者画面で つかう 共通の 部品
   ============================================================= */
window.SG = (() => {
  // ---------- 文字 ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const RUBY = /\{([^|{}<>]+)\|([^{}<>]+)\}/g;
  const furi = (s) => esc(s).replace(RUBY, '<ruby>$1<rt>$2</rt></ruby>'); // データ用（さきに エスケープ）
  const furiAll = (html) => html.replace(RUBY, '<ruby>$1<rt>$2</rt></ruby>'); // 画面の テンプレート用
  const plain = (s) => String(s ?? '').replace(/\{([^|{}]+)\|[^{}]+\}/g, '$1');

  // ---------- 保存（このブラウザだけ） ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('sugoroku.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('sugoroku.' + k, JSON.stringify(v)); } catch { /* ignore */ } },
    del(k) { try { localStorage.removeItem('sugoroku.' + k); } catch { /* ignore */ } },
  };
  const prefs = store.get('prefs', { furi: true, sound: true });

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
    bell() { [660, 880].forEach((f, i) => beep(f, 0.15, 'sine', i * 0.14)); },
  };

  // ---------- トップバー（ふりがな・音） ----------
  function setupTopbar() {
    const furiBtn = document.getElementById('furiToggle');
    const soundBtn = document.getElementById('soundToggle');
    const apply = () => {
      document.body.classList.toggle('no-furi', !prefs.furi);
      furiBtn.setAttribute('aria-pressed', String(prefs.furi));
      soundBtn.setAttribute('aria-pressed', String(prefs.sound));
      soundBtn.textContent = prefs.sound ? '🔊' : '🔇';
      store.set('prefs', prefs);
    };
    furiBtn.onclick = () => { prefs.furi = !prefs.furi; apply(); };
    soundBtn.onclick = () => { prefs.sound = !prefs.sound; apply(); if (prefs.sound) sfx.pop(); };
    apply();
  }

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
    const el = document.getElementById('toast');
    el.innerHTML = furi(msg);
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), ms);
  }

  // リアルタイム接続（きれても 自動で つなぎなおす）
  function connect(code, token, { onState, onGone }) {
    const connEl = document.getElementById('conn');
    let es = null;
    let closed = false;
    const open = () => {
      if (closed) return;
      es = new EventSource(`/api/rooms/${encodeURIComponent(code)}/stream?token=${encodeURIComponent(token)}`);
      es.onopen = () => connEl.classList.add('hidden');
      es.onmessage = (ev) => { connEl.classList.add('hidden'); onState(JSON.parse(ev.data)); };
      es.onerror = () => {
        connEl.classList.remove('hidden');
        if (es.readyState === EventSource.CLOSED) setTimeout(check, 2500);
      };
    };
    const check = async () => {
      if (closed) return;
      try {
        const r = await api(`/api/rooms/${encodeURIComponent(code)}?token=${encodeURIComponent(token)}`);
        if (!r.role) { onGone('member'); return; }
        open();
      } catch (e) {
        if (e.status === 404) onGone('room'); else setTimeout(check, 4000);
      }
    };
    open();
    return { close() { closed = true; if (es) es.close(); connEl.classList.add('hidden'); } };
  }

  // ---------- ボード ----------
  const KIND_TAG = {
    good: ['good', '🌟 いいこと'], bad: ['bad', '💦 ざんねん'], all: ['all', '🤝 みんなで'],
    quiz: ['quiz', '❓ クイズマス'], talk: ['talk', '💬 おはなし'], normal: ['normal', '💡 {豆知識|まめちしき}'],
    goal: ['goal', '🏆 ゴール'], start: ['normal', '🏁 スタート'],
  };

  function boardHtml(view, { cols, meId = null, size = '' } = {}) {
    const goal = view.board.length - 1;
    return furiAll(`<div class="board ${size}" style="grid-template-columns:repeat(${cols},1fr)">${view.board.map((sq, i) => {
      const r = Math.floor(i / cols);
      const c = r % 2 === 0 ? i % cols : cols - 1 - (i % cols);
      const here = view.players.filter((p) => p.pos === i);
      const toks = here.map((p) => `<span class="tok ${p.id === meId ? 'me' : ''}" title="${esc(p.name)}">${esc(p.avatar)}</span>`).join('');
      const mine = meId && here.some((p) => p.id === meId);
      return `<div class="sq ${sq.type} ${mine ? 'hot' : ''}" style="grid-row:${r + 1};grid-column:${c + 1}">
        <span class="no">${i === 0 || i === goal ? '' : i}</span>
        <span class="ic">${esc(sq.icon)}</span><span class="lb">${furi(sq.label)}</span>
        <div class="tokens">${toks}</div></div>`;
    }).join('')}</div>
    <div class="legend">
      <span style="--c:#e5e5ee">💡 {豆知識|まめちしき}</span><span style="--c:#9fdcb7">🌟 いいこと</span><span style="--c:#f4b0b0">💦 ざんねん</span>
      <span style="--c:#f2d36b">🤝 みんなで</span><span style="--c:#a7c6fb">❓ クイズ（せいかい +2）</span><span style="--c:#c8b2fb">💬 おはなし</span>
    </div>`);
  }

  // 止まった マスの カード（参加者の スマホ・ホストの 一覧で つかう）
  function landingHtml(view, last, { compact = false } = {}) {
    if (!last) return '';
    if (last.rest) return `<div class="landing bad"><div class="ic">💤</div><div><b>この ラウンドは サイコロ おやすみ</b><div class="muted">クイズには こたえられます</div></div></div>`;
    const sq = view.board[last.landed];
    const [cls, tag] = KIND_TAG[sq.type] || KIND_TAG.normal;
    const moved = last.to !== last.landed ? `<div class="effect ${cls}">${last.to > last.landed ? '▶' : '◀'} ${last.to}マスへ</div>` : '';
    if (compact) {
      return `<div class="landing ${cls} compact"><span class="dv">🎲${last.value}</span><span class="ic">${esc(sq.icon)}</span>
        <span><b>${last.landed}マス</b> ${furi(sq.text)}${last.to !== last.landed ? ` → <b>${last.to}マス</b>` : ''}</span></div>`;
    }
    return `<div class="landing ${cls}">
      <div class="ic">${esc(sq.icon)}</div>
      <div class="grow"><span class="tag ${cls}">${furiAll(tag)}</span>
        <div class="lt">${furi(sq.text)}</div><div class="muted">${furi(sq.sub)}</div>${moved}</div></div>`;
  }

  // ---------- サイコロ ----------
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const diceHtml = (v, rolling) => `<div class="dice v${v} ${rolling ? 'rolling' : ''}" aria-label="サイコロ ${v}">${
    Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[v].includes(i) ? 'on' : ''}"></i>`).join('')}</div>`;
  function spinDice(el, ms, final) {
    const end = Date.now() + ms;
    const t = setInterval(() => {
      const v = Date.now() >= end ? (typeof final === 'function' ? final() : final) : 1 + Math.floor(Math.random() * 6);
      el.className = `dice v${v} ${Date.now() >= end ? '' : 'rolling'}`;
      el.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', PIPS[v].includes(i)));
      if (Date.now() >= end) clearInterval(t);
    }, 90);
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

  // かわった ところだけ かきかえる（ボタンを おしている ときに 画面が きえないように）
  function patch(root, parts) {
    let changed = false;
    for (const [id, html] of Object.entries(parts)) {
      let el = root.querySelector(`[data-part="${id}"]`);
      if (!el) {
        el = document.createElement('div');
        el.dataset.part = id;
        root.appendChild(el);
      }
      if (el._html !== html) { el.innerHTML = html; el._html = html; changed = true; }
    }
    return changed;
  }

  const MARKS = ['A', 'B', 'C', 'D'];
  const medal = (i) => ['🥇', '🥈', '🥉'][i] || `${i + 1}`;

  return { patch, esc, furi, furiAll, plain, store, prefs, sfx, setupTopbar, api, toast, connect, boardHtml, landingHtml, diceHtml, spinDice, confetti, MARKS, medal };
})();
