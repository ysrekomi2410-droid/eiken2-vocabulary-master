'use strict';
/* =============================================================
   参加者の 画面（スマホ）
   ============================================================= */
(() => {
  const { roundBadge, esc, furi, furiAll, store, sfx, api, toast, connect, boardHtml, landingHtml, diceHtml, spinDice, confetti, MARKS, medal } = SG;
  SG.setupTopbar();
  const app = document.getElementById('app');

  let session = store.get('session', null); // { code, token, playerId }
  const profile = store.get('profile', { name: '', avatar: '' });
  let meta = { avatars: ['🐱', '🐶', '🐼', '🦊', '🐸', '🐧', '🐰', '🐻'] };
  let link = null;
  let state = null;
  let prev = null;
  let rolling = false; // サイコロの アニメ中
  let picked = null; // クイズで えらんでいる こたえ（まだ 確定前）
  let pickedFor = null;
  let busy = false;
  let boardOpen = null; // マップを ひらいているか（null = おまかせ）

  async function send(action) {
    if (!session || busy) return false;
    busy = true;
    try {
      await api(`/api/rooms/${session.code}/action`, { token: session.token, action });
      return true;
    } catch (e) {
      toast(e.message);
      return false;
    } finally { busy = false; }
  }

  // ---------- 参加する ----------
  function roomFromUrl() {
    const q = new URLSearchParams(location.search).get('room');
    const p = location.pathname.replace(/^\/+|\/+$/g, '');
    return (q || (/^[A-Za-z0-9]{4,6}$/.test(p) ? p : '') || '').toUpperCase();
  }

  function renderJoin(msg) {
    if (!profile.avatar || !meta.avatars.includes(profile.avatar)) profile.avatar = meta.avatars[Math.floor(Math.random() * meta.avatars.length)];
    const code = roomFromUrl();
    app.innerHTML = furiAll(`
      <div class="hero">
        <div class="emoji">🏘️🎲🌏</div>
        <h1>にほんの くらし すごろく[[Life in Japan Board Game]]</h1>
        <p>サイコロと クイズで、{日本|にほん}の くらしの ルールを {楽|たの}しく {学|まな}ぼう！[[Learn Japan's everyday rules with dice and quizzes!]]</p>
      </div>
      ${msg ? `<div class="panel center">${furi(msg)}</div>` : ''}
      <section class="panel">
        <div class="field"><label for="code">① へやコード[[Room code]]</label>
          <input id="code" class="input code" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABCD" value="${esc(code)}"></div>
        <div class="field" style="margin-top:14px"><label for="name">② なまえ（ニックネーム OK）[[Your name (nickname OK)]]</label>
          <input id="name" class="input" maxlength="12" autocomplete="nickname" placeholder="れい：Maria / グエン" value="${esc(profile.name)}"></div>
        <p style="margin:14px 0 4px;font-weight:700">③ すきな アイコン[[Choose an icon]]</p>
        <div class="avatars">${meta.avatars.map((a) => `<button type="button" class="avatar-btn" data-av="${esc(a)}" aria-pressed="${a === profile.avatar}">${esc(a)}</button>`).join('')}</div>
        <p></p>
        <button class="btn blue wide huge" id="joinBtn" type="button">さんかする ▶[[Join]]</button>
      </section>
      <p class="center muted"><a href="/host">{進行役|しんこうやく}（ホスト）の {方|かた}は こちら（PC）</a></p>
    `);
    const nameEl = document.getElementById('name');
    const codeEl = document.getElementById('code');
    app.querySelectorAll('.avatar-btn').forEach((b) => b.onclick = () => {
      profile.avatar = b.dataset.av;
      app.querySelectorAll('.avatar-btn').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      sfx.pop();
    });
    codeEl.oninput = () => { codeEl.value = codeEl.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
    nameEl.onkeydown = (e) => { if (e.key === 'Enter') join(); };
    document.getElementById('joinBtn').onclick = join;
    async function join() {
      const c = codeEl.value.trim().toUpperCase();
      profile.name = nameEl.value.trim();
      if (!c) { toast('へやコードを {入|い}れてください[[Enter the room code]]'); codeEl.focus(); return; }
      if (!profile.name) { toast('なまえを {入|い}れてください[[Enter your name]]'); nameEl.focus(); return; }
      store.set('profile', profile);
      try {
        const r = await api(`/api/rooms/${encodeURIComponent(c)}/join`, { name: profile.name, avatar: profile.avatar });
        if (r.rejoined) toast('おかえりなさい！ つづきから さんか します[[Welcome back!]]');
        start({ code: r.code, token: r.token, playerId: r.playerId });
      } catch (e) { toast(e.message); }
    }
  }

  function start(s) {
    session = s;
    store.set('session', s);
    history.replaceState(null, '', `/?room=${s.code}`);
    app.innerHTML = '<div class="panel center">⏳ よみこみちゅう…</div>';
    if (link) link.close();
    state = null;
    link = connect(s.code, s.token, { onState, onGone });
  }

  function onGone(why) {
    if (link) link.close();
    link = null;
    session = null;
    state = null;
    store.del('session');
    renderJoin(why === 'room' ? 'へやが みつかりませんでした' : 'へやから はずれました。もう いちど さんか してください');
  }

  // ---------- 状態を うけとった ----------
  function onState(s) {
    if (!s.me) { onGone('member'); return; }
    prev = state;
    state = s;
    const me = myPlayer();
    if (prev) {
      // 答え合わせの 音
      if (prev.phase === 'quiz' && s.phase === 'reveal' && s.me.result) (s.me.result.correct ? sfx.good : sfx.bad)();
      if (prev.phase !== 'dice' && s.phase === 'dice' && !me.rolled) sfx.bell();
      if (prev.phase !== 'quiz' && s.phase === 'quiz') sfx.bell();
      if (prev.phase !== 'ended' && s.phase === 'ended') { confetti(); sfx.win(); }
    }
    if (!rolling) render();
  }

  const myPlayer = () => state.players.find((p) => p.id === state.me.id);

  function render() {
    if (!state) return;
    const me = myPlayer();
    let main = '';
    if (state.phase === 'lobby') main = lobbyHtml(me);
    else if (state.phase === 'dice') main = diceHtmlFor(me);
    else if (state.phase === 'quiz') main = quizHtml(me);
    else if (state.phase === 'reveal') main = revealHtml(me);
    else if (state.phase === 'ended') main = endedHtml(me);

    const status = state.phase === 'lobby' || state.phase === 'ended' ? '' : `
      <div class="mebar"><span class="av">${esc(me.avatar)}</span>
        <div class="grow"><b>${esc(me.name)}</b><div class="muted">ラウンド ${state.round} ・ いま <b>${me.pos}</b> / ${state.goal}マス ・ ⭕ ${me.correct}</div></div>
        ${me.goalRound ? '<span class="pill gold">🏆 ゴール</span>' : me.chance ? '<span class="pill blue">⭐ クイズ +2</span>' : ''}</div>`;
    const open = boardOpen ?? (state.phase === 'dice' || state.phase === 'ended');
    const board = state.phase === 'lobby' ? '' : `<details class="panel boardbox" id="boardBox" ${open ? 'open' : ''}>
        <summary>🗺️ マップを {見|み}る</summary>${boardHtml(state, { cols: 5, meId: me.id })}</details>`;
    if (!app.querySelector('[data-part]')) app.innerHTML = '';
    SG.patch(app, { status: furiAll(status), main: furiAll(main), board: furiAll(board) });
    bind();
  }

  // ---------- まち ----------
  function lobbyHtml(me) {
    return `<section class="panel center">
        <div style="font-size:64px">${esc(me.avatar)}</div>
        <h2>${esc(me.name)}さん、さんか しました！[[You joined!]]</h2>
        <p>{進行役|しんこうやく}が スタートするまで まってね ☕</p>
        <p class="muted">へやコード <b>${esc(state.code)}</b></p>
      </section>
      <section class="panel">
        <h3>👥 さんかしている {人|ひと}（${state.players.length}{人|にん}）[[Players]]</h3>
        <div class="avatar-row">${state.players.map((p) => `<span title="${esc(p.name)}">${esc(p.avatar)}<small>${esc(p.name)}</small></span>`).join('')}</div>
      </section>
      ${rulesHtml()}`;
  }

  function rulesHtml() {
    return `<section class="panel">
      <h3>📖 あそびかた[[How to play]]</h3>
      <ol class="rules">
        <li>🎲 じぶんの スマホで サイコロを ふる（みんな {同時|どうじ}）[[Roll the dice on your phone (everyone at once)]]</li>
        <li>❓ みんなで クイズに こたえる。ほかの {人|ひと}には {見|み}えません[[Everyone answers the quiz. Others cannot see your answer]]</li>
        <li>⭕ せいかい → 1マス すすむ（クイズマスに いる {人|ひと}は 2マス）<br>❌ ざんねん → その まま[[Correct: move 1 (2 if you are on a quiz square). Wrong: stay]]</li>
        <li>🎲 ラウンドごとに クイズの しゅるいが かわる！<br>❓ 3{択|たく} ・ ⭕❌ ○× ・ 🙅 ダメなのは どれ？ ・ 📊 アンケート<br>ときどき ⚡スピード や ⭐ボーナス も！</li>
        <li>🏆 だれかが ゴールしたら、その ラウンドで おわり！[[When someone reaches the goal, the game ends that round]]</li>
      </ol>
    </section>`;
  }

  // ---------- サイコロ ----------
  function diceHtmlFor(me) {
    if (me.goalRound) return `<section class="panel center"><h2>🏆 ゴールしました！[[You reached the goal!]]</h2><p>つぎの クイズを まってね[[Wait for the next quiz]]</p></section>`;
    if (!me.rolled) {
      return `${state.plan ? `<p class="next-label">このラウンドの クイズは…[[This round's quiz]]</p>${roundBadge(state.plan)}` : ''}<section class="panel center stage-me">
        <h2>🎲 サイコロを ふろう！[[Roll the dice!]]</h2>
        <div class="dice-wrap">${diceHtml(1, false)}</div>
        <button class="btn huge wide" id="rollBtn" type="button">🎲 サイコロを ふる[[Roll]]</button>
      </section>`;
    }
    const last = me.last;
    const waiting = state.players.filter((p) => !p.rolled).length;
    return `<section class="panel center">
        ${last && !last.rest ? `<div class="dice-wrap">${diceHtml(last.value, false)}</div><h2>${last.value}が でた！[[You rolled ${last.value}!]]</h2>` : ''}
      </section>
      ${landingHtml(state, last)}
      ${me.chance ? '<div class="hint center">⭐ つぎの クイズで せいかいすると <b>2マス</b> すすむ！[[Get the next quiz right to move 2!]]</div>' : ''}
      ${last && state.board[last.landed] && state.board[last.landed].type === 'talk' ? '<div class="hint center">🎤 {進行役|しんこうやく}に {聞|き}かれたら、みんなに {話|はな}してね[[If the host asks, tell everyone!]]</div>' : ''}
      ${state.plan ? `<p class="next-label">つぎは…[[Next]]</p>${roundBadge(state.plan)}` : ''}
      <p class="center muted">⏳ クイズを まっています…[[Waiting for the quiz…]]${waiting ? `（まだ ふっていない {人|ひと}：${waiting}{人|にん}）` : ''}</p>`;
  }

  // ---------- クイズ ----------
  function quizHtml(me) {
    const q = state.quiz;
    const key = `${state.round}`;
    if (pickedFor !== key) { picked = null; pickedFor = key; }
    const mine = state.me.myAnswer;
    const done = mine !== null;
    const ox = q.format === 'ox';
    const survey = q.format === 'survey';
    const choices = q.choices.map((ch, i) => `
      <button class="choice" type="button" data-choice="${i}" aria-pressed="${done ? mine === i : picked === i}" ${done ? 'disabled' : ''}>
        ${ox ? '' : `<span class="mk">${MARKS[i]}</span>`}<span>${furi(ch)}</span></button>`).join('');
    return `${roundBadge(q)}<section class="card quiz fmt-${q.format}">
        <div class="card-head"><span class="muted">${furi(q.cat)}</span></div>
        <div class="big-ic">${esc(q.icon)}</div>
        <div class="q">${furi(q.q)}</div>
        ${survey ? '<div class="hint center">📊 せいかいは ありません。あなたの ことを えらんでね[[No right answer. Choose what is true for you]]</div>'
          : me.chance && !me.goalRound ? '<div class="hint center">⭐ あなたは クイズマス！ せいかいで <b>2マス</b>[[You are on a quiz square! Correct = move 2]]</div>' : ''}
        <div class="choices ${ox ? 'ox' : ''}">${choices}</div>
        <div class="card-actions">${done
          ? `<div class="locked">✅ {確定|かくてい}しました（あなたの こたえ：<b>${ox ? furi(q.choices[mine]) : MARKS[mine]}</b>）<br><span class="muted">{答|こた}え{合|あ}わせを まってね…（${q.answeredCount}/${state.players.length}{人|にん} こたえた）</span></div>`
          : `<button class="btn huge green" id="lockBtn" type="button" ${picked === null ? 'disabled' : ''}>✅ これに きめる！[[Lock in my answer]]</button>
             <p class="muted center" style="margin:0">きめたら かえられません。こたえは ほかの {人|ひと}には {見|み}えません</p>`}</div>
      </section>`;
  }

  // ---------- 答え合わせ ----------
  function revealHtml(me) {
    const q = state.quiz;
    const r = state.me.result;
    const mine = state.me.myAnswer;
    const ox = q.format === 'ox';
    const total = Math.max(1, q.counts.reduce((a, b) => a + b, 0));
    const bar = (i) => `<span class="bar"><i style="width:${(q.counts[i] / total) * 100}%"></i></span><b class="cnt">${q.counts[i]}{人|にん}</b>`;

    if (q.format === 'survey') {
      const head = mine === null
        ? '<div class="result-big ng">⏰ こたえられなかった…[[No answer]]<small>つぎは こたえてね！</small></div>'
        : `<div class="result-big ok">📊 ありがとう！[[Thanks!]]<small>${r && r.move ? `${r.move}マス すすむ！` : 'みんなの こたえを {見|み}てみよう'}</small></div>`;
      return `${head}${roundBadge(q)}
        <section class="card quiz fmt-survey">
          <div class="q">${furi(q.q)}</div>
          <div class="choices">${q.choices.map((ch, i) => `<div class="choice"><span class="mk">${MARKS[i]}</span><span class="grow">${furi(ch)}</span>${bar(i)}
            ${i === mine ? '<span class="you">あなた</span>' : ''}</div>`).join('')}</div>
          <div class="talk-box">💬 ${furi(q.talk)}</div>
          <p class="center muted">つぎの ラウンドを まってね[[Wait for the next round]]</p>
        </section>`;
    }

    const extra = [];
    if (r && r.fast) extra.push('⚡ はやい 3{人|にん}に {入|はい}った！ +1 (Top 3 fastest!)');
    if (r && r.correct && q.twist === 'bonus') extra.push('⭐ ボーナスで 2{倍|ばい}！ (Bonus ×2)');
    let head;
    if (r && r.correct) head = `<div class="result-big ok">⭕ せいかい！[[Correct!]]<small>${r.move ? `${r.move}マス すすむ！ (+${r.move})` : 'すごい！'}</small>${extra.map((x) => `<small class="extra">${x}</small>`).join('')}</div>`;
    else if (mine === null) head = '<div class="result-big ng">⏰ こたえられなかった…[[No answer]]<small>つぎは がんばろう！</small></div>';
    else head = '<div class="result-big ng">❌ ざんねん[[Not this time]]<small>その まま。せつめいを よもう！</small></div>';
    const choices = q.choices.map((ch, i) => `
      <div class="choice ${i === q.answer ? 'right' : 'wrong'}">${ox ? '' : `<span class="mk">${MARKS[i]}</span>`}<span class="grow">${furi(ch)}</span>
        ${bar(i)}<span class="res">${i === q.answer ? (q.format === 'dame' ? '🙅' : '⭕') : ''}${i === mine ? '<span class="you">あなた</span>' : ''}</span></div>`).join('');
    return `${head}
      <section class="card quiz fmt-${q.format}">
        <div class="q">${furi(q.q)}</div>
        <div class="choices">${choices}</div>
        <div class="explain">💡 <b>こたえ · Answer</b>：${furi(q.explain)}</div>
        <div class="why">🤔 <b>どうして？ · Why?</b>：${furi(q.why)}</div>
        <p class="center muted">せいかい ${q.correctCount}/${state.players.length}{人|にん} ・ つぎの ラウンドを まってね[[Wait for the next round]]</p>
      </section>`;
  }

  // ---------- おわり ----------
  function endedHtml(me) {
    const order = state.ranking.map((id) => state.players.find((p) => p.id === id)).filter(Boolean);
    const myRank = order.findIndex((p) => p.id === me.id);
    return `<section class="panel center">
        <div style="font-size:56px">🎊🏆🎊</div>
        <h1>おつかれさまでした！[[Great job, everyone!]]</h1>
        <p class="result-rank">${esc(me.avatar)} ${esc(me.name)}さんは <b>${myRank + 1}{位|い}</b>！ ⭕ ${me.correct}{問|もん} せいかい</p>
      </section>
      <section class="panel"><h2>🏅 けっか[[Results]]</h2>
        <ol class="podium">${order.map((p, i) => `<li class="${p.id === me.id ? 'me' : ''}"><span class="rk">${medal(i)}</span><span class="av">${esc(p.avatar)}</span>
          <div><div class="nm">${esc(p.name)}</div><div class="muted">${p.goalRound ? 'ゴール！' : `${p.pos}マス`}</div></div>
          <div class="stats">⭕ ${p.correct}{問|もん}</div></li>`).join('')}</ol></section>
      <section class="panel"><h3>🌱 きょうの ふりかえり[[Let's look back]]</h3><ul>
        <li>あたらしく {知|し}った ルールは？[[What new rule did you learn?]]</li><li>あなたの {国|くに}と ちがった ルールは？[[Which rule is different from your country?]]</li><li>あした ためして みたい ことは？[[What will you try tomorrow?]]</li></ul></section>`;
  }

  // ---------- ボタン ----------
  function bind() {
    const bx = document.getElementById('boardBox');
    if (bx) bx.ontoggle = () => { boardOpen = bx.open; };
    const rb = document.getElementById('rollBtn');
    if (rb) rb.onclick = async () => {
      rb.disabled = true;
      rolling = true;
      sfx.dice();
      const dice = app.querySelector('.dice');
      const ok = await send({ type: 'roll' });
      if (!ok) { rolling = false; render(); return; }
      spinDice(dice, 1000, () => (myPlayer().last && myPlayer().last.value) || 1);
      setTimeout(() => {
        rolling = false;
        render();
        const last = myPlayer().last;
        const t = last && state.board[last.landed] && state.board[last.landed].type;
        if (t === 'bad') sfx.bad(); else sfx.good();
      }, 1300);
    };
    app.querySelectorAll('[data-choice]').forEach((b) => b.onclick = () => {
      picked = Number(b.dataset.choice);
      app.querySelectorAll('[data-choice]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const lb = document.getElementById('lockBtn');
      if (lb) lb.disabled = false;
      sfx.pop();
    });
    const lb = document.getElementById('lockBtn');
    if (lb) lb.onclick = async () => {
      if (picked === null) return;
      lb.disabled = true;
      if (await send({ type: 'answer', choice: picked })) sfx.pop(); else lb.disabled = false;
    };
  }

  // ---------- はじまり ----------
  (async function init() {
    try { meta = await api('/api/meta'); } catch { /* デフォルトで つづける */ }
    const urlCode = roomFromUrl();
    if (session && (!urlCode || urlCode === session.code)) {
      try {
        const r = await api(`/api/rooms/${session.code}?token=${encodeURIComponent(session.token)}`);
        if (r.role === 'player') { start(session); return; }
      } catch (e) {
        if (e.status !== 404) { start(session); return; }
      }
      store.del('session');
      session = null;
    }
    renderJoin();
  })();
})();
