'use strict';
/* =============================================================
   ホスト（進行役）の 管理画面 — PC・プロジェクター用
   ============================================================= */
(() => {
  const { esc, furi, furiAll, store, sfx, api, toast, connect, boardHtml, landingHtml, confetti, MARKS, medal } = SG;
  SG.setupTopbar();
  const app = document.getElementById('app');
  const joinInfo = document.getElementById('joinInfo');

  let session = store.get('host', null); // { code, token }
  let link = null;
  let state = null;
  let busy = false;

  async function send(action, confirmText) {
    if (!session || busy) return;
    if (confirmText && !confirm(confirmText)) return;
    busy = true;
    try {
      await api(`/api/rooms/${session.code}/action`, { token: session.token, action });
    } catch (e) {
      toast(e.message);
    } finally { busy = false; }
  }

  const joinUrl = () => `${location.origin}/?room=${state.code}`;

  // ---------- へやを つくる ----------
  function renderCreate(msg) {
    joinInfo.innerHTML = '';
    app.innerHTML = furiAll(`
      <div class="hero"><div class="emoji">🖥️🎲📱</div><h1>ホスト（{進行役|しんこうやく}）画面</h1>
        <p>この PC で へやを つくり、{参加者|さんかしゃ}は じぶんの スマホから さんか します。</p></div>
      ${msg ? `<div class="panel center">${esc(msg)}</div>` : ''}
      <section class="panel center">
        <button class="btn huge" id="createBtn" type="button">✨ あたらしい へやを つくる</button>
        <p class="muted">へやを つくると、{参加用|さんかよう}の URLと へやコードが でます。プロジェクターに うつすと べんりです。</p>
      </section>
      <section class="panel"><h2>📋 {進|すす}めかた（15〜20{分|ぷん}）</h2>
        <ol class="rules">
          <li>へやを つくって、{参加者|さんかしゃ}に URL（または へやコード）を つたえる</li>
          <li>みんな そろったら「スタート」</li>
          <li>🎲 サイコロタイム：みんなが スマホで サイコロを ふる → 「クイズへ」</li>
          <li>❓ クイズ：みんなが こたえる → 「{答|こた}え{合|あ}わせ」→ せいかいの {人|ひと}は {自動|じどう}で すすむ</li>
          <li>💡 {解説|かいせつ}を みんなで {読|よ}んで、「あなたの {国|くに}では？」と {話|はな}す → 「{次|つぎ}の ラウンド」</li>
          <li>だれかが ゴールしたら、その ラウンドで おわり（{約|やく}4〜6ラウンド）</li>
        </ol></section>`);
    document.getElementById('createBtn').onclick = async () => {
      try {
        const r = await api('/api/rooms', {});
        start({ code: r.code, token: r.token });
      } catch (e) { toast(e.message); }
    };
  }

  function start(s) {
    session = s;
    store.set('host', s);
    history.replaceState(null, '', `/host?room=${s.code}`);
    app.innerHTML = '<div class="panel center">⏳ よみこみちゅう…</div>';
    if (link) link.close();
    link = connect(s.code, s.token, {
      onState,
      onGone: () => { link.close(); store.del('host'); session = null; renderCreate('へやが みつかりませんでした。あたらしく つくってください'); },
    });
  }

  function onState(s) {
    const prev = state;
    state = s;
    if (prev && prev.phase !== 'ended' && s.phase === 'ended') { confetti(); sfx.win(); }
    if (prev && prev.phase === 'quiz' && s.phase === 'quiz') {
      const allIn = s.players.filter((p) => p.online || p.answered).every((p) => p.answered);
      const wasAllIn = prev.players.filter((p) => p.online || p.answered).every((p) => p.answered);
      if (allIn && !wasAllIn && s.players.length) sfx.bell();
    }
    render();
  }

  // ---------- 画面 ----------
  function render() {
    joinInfo.innerHTML = furiAll(`<span class="muted">さんか：</span><b>${esc(location.host)}</b> <span class="muted">コード</span> <b class="code-sm">${esc(state.code)}</b>`);
    let stage = '';
    if (state.phase === 'lobby') stage = lobbyStage();
    else if (state.phase === 'dice') stage = diceStage();
    else if (state.phase === 'quiz') stage = quizStage();
    else if (state.phase === 'reveal') stage = revealStage();
    else stage = endedStage();

    const showBoard = state.phase !== 'lobby';
    if (!app.querySelector('.host-grid')) {
      app.innerHTML = '<div class="host-grid"><div class="host-main"></div><aside class="host-side"></aside></div>';
    }
    SG.patch(app.querySelector('.host-main'), {
      stage: furiAll(stage),
      board: showBoard ? furiAll(`<section class="panel">${boardHtml(state, { cols: 10, size: 'big' })}</section>`) : '',
    });
    SG.patch(app.querySelector('.host-side'), {
      players: furiAll(playersPanel()),
      log: state.phase !== 'lobby' ? `<section class="panel"><h3>📝 できごと</h3><ul class="log">${(state.log || []).slice().reverse().map((l) => `<li>${esc(l.text)}</li>`).join('')}</ul></section>` : '',
      actions: furiAll(`<section class="panel center small-actions">
            ${state.phase !== 'lobby' && state.phase !== 'ended' ? '<button class="btn ghost small" data-act="end" type="button">🏁 ゲームを おわる（けっかへ）</button>' : ''}
            <button class="btn ghost small" id="newRoomBtn" type="button">🆕 べつの へやを つくる</button>
          </section>`),
    });
    bind();
  }

  // ---- ロビー ----
  function lobbyStage() {
    const s = state.settings;
    return `<section class="panel stage join-stage">
        <h2>📱 スマホで さんか しよう！</h2>
        <div class="join-steps">
          <div><div class="muted">① この URLを ひらく</div><div class="join-url">${esc(joinUrl())}</div></div>
          <div><div class="muted">② へやコード</div><div class="code-big">${esc(state.code)}</div></div>
        </div>
        <p class="muted">なまえと アイコンを えらんで「さんかする」を おしてね</p>
        <div class="row" style="justify-content:center"><button class="btn ghost small" id="copyBtn" type="button">📋 URLを コピー</button></div>
      </section>
      <section class="panel">
        <h3>👥 さんか しました（${state.players.length}{人|にん}）</h3>
        <div class="avatar-row big">${state.players.map((p) => `<span class="${p.online ? '' : 'off'}">${esc(p.avatar)}<small>${esc(p.name)}</small></span>`).join('') || '<p class="muted">まだ だれも いません…</p>'}</div>
      </section>
      <section class="panel">
        <h3>⚙️ クイズの {出|だ}しかた</h3>
        <div class="seg">
          <button type="button" data-set="quizMode" data-val="every" aria-pressed="${s.quizMode === 'every'}">📚 まいラウンド クイズ（おすすめ）</button>
          <button type="button" data-set="quizMode" data-val="square" aria-pressed="${s.quizMode === 'square'}">❓ クイズマスに とまった {人|ひと}が いる ときだけ</button>
        </div>
        <p class="muted" style="margin:6px 0 0">どちらも、クイズマスに とまった {人|ひと}は せいかいで 2マス すすみます。</p>
      </section>
      <section class="panel center">
        <button class="btn huge green" data-act="start" type="button" ${state.players.length ? '' : 'disabled'}>▶ ゲーム スタート！</button>
        <p class="muted">みんな そろったら おしてね。とちゅう さんかも できます</p>
      </section>`;
  }

  // ---- サイコロ ----
  function diceStage() {
    const ps = state.players;
    const rolled = ps.filter((p) => p.rolled).length;
    const notYet = ps.filter((p) => !p.rolled);
    const offline = notYet.filter((p) => !p.online);
    const talkers = ps.filter((p) => p.last && !p.last.rest && state.board[p.last.landed].type === 'talk');
    const cards = ps.filter((p) => p.last).sort((a, b) => b.last.id - a.last.id).map((p) => `
      <div class="roll-row"><span class="av">${esc(p.avatar)}</span><b class="nm">${esc(p.name)}</b>${landingHtml(state, p.last, { compact: true })}</div>`).join('');
    return `<section class="panel stage">
        <div class="stage-head"><span class="pill">ラウンド ${state.round}</span><h2>🎲 サイコロタイム</h2></div>
        <p class="lead">スマホで「サイコロを ふる」を おしてね！</p>
        ${progress(rolled, ps.length, 'ふった')}
        ${notYet.length ? `<p class="muted">まだ：${notYet.map((p) => `${esc(p.avatar)}${esc(p.name)}${p.online ? '' : '📴'}`).join('、')}</p>` : ''}
        ${talkers.length ? `<div class="talk-box">${talkers.map((p) => `<div>💬 <b>${esc(p.avatar)} ${esc(p.name)}さん</b>に {聞|き}いてみよう：${furi(state.board[p.last.landed].text)}</div>`).join('')}</div>` : ''}
        <div class="roll-list">${cards || '<p class="muted center">だれかが ふると ここに でます</p>'}</div>
        <div class="row stage-actions">
          <button class="btn huge blue" data-act="toQuiz" type="button">❓ クイズへ ▶</button>
          ${offline.length ? '<button class="btn ghost small" data-act="autoRollOffline" type="button">📴 オフラインの 人を じどうで ふる</button>' : ''}
        </div>
        ${notYet.length ? '<p class="muted">まだ ふっていない 人は、「クイズへ」を おすと じどうで ふります。</p>' : ''}
      </section>`;
  }

  // ---- クイズ ----
  function quizStage() {
    const q = state.quiz;
    const ps = state.players;
    const waiting = ps.filter((p) => !p.answered);
    const onlineWaiting = waiting.filter((p) => p.online);
    const ready = onlineWaiting.length === 0;
    return `<section class="panel stage quiz-stage">
        <div class="stage-head"><span class="pill">ラウンド ${state.round}</span><span class="tag quiz">❓ クイズ</span><span class="muted">${furi(q.cat)}</span></div>
        <div class="q-row"><span class="big-ic">${esc(q.icon)}</span><div class="q">${furi(q.q)}</div></div>
        <div class="choices">${q.choices.map((ch, i) => `<div class="choice"><span class="mk">${MARKS[i]}</span><span>${furi(ch)}</span></div>`).join('')}</div>
        ${progress(q.answeredCount, ps.length, 'こたえた')}
        ${waiting.length ? `<p class="muted">まだ：${waiting.map((p) => `${esc(p.avatar)}${esc(p.name)}${p.online ? '' : '📴'}`).join('、')}</p>` : '<p class="ok-msg">✅ みんな こたえました！</p>'}
        <div class="row stage-actions">
          <button class="btn huge ${ready ? 'green' : 'ghost'}" data-act="reveal" type="button">🔍 {答|こた}え{合|あ}わせ</button>
        </div>
        <p class="muted">こたえの {中身|なかみ}は、{答|こた}え{合|あ}わせまで だれにも（この {画面|がめん}にも）{見|み}えません。</p>
      </section>`;
  }

  // ---- 答え合わせ ----
  function revealStage() {
    const q = state.quiz;
    const ps = state.players;
    const max = Math.max(1, ...q.counts);
    const movers = ps.filter((p) => p.result && p.result.correct);
    const goal = ps.some((p) => p.goalRound);
    return `<section class="panel stage quiz-stage">
        <div class="stage-head"><span class="pill">ラウンド ${state.round}</span><span class="tag quiz">🔍 {答|こた}え{合|あ}わせ</span>
          <span class="score">せいかい <b>${q.correctCount}</b> / ${ps.length}{人|にん}</span></div>
        <div class="q-row"><span class="big-ic">${esc(q.icon)}</span><div class="q">${furi(q.q)}</div></div>
        <div class="choices">${q.choices.map((ch, i) => `
          <div class="choice ${i === q.answer ? 'right' : 'wrong'}"><span class="mk">${MARKS[i]}</span><span class="grow">${furi(ch)}</span>
            <span class="bar"><i style="width:${(q.counts[i] / max) * 100}%"></i></span><b class="cnt">${q.counts[i]}{人|にん}</b>
            <span class="res">${i === q.answer ? '⭕' : ''}</span></div>`).join('')}</div>
        <div class="explain">💡 <b>こたえ</b>：${furi(q.explain)}</div>
        <div class="why">🤔 <b>どうして？</b>：${furi(q.why)}</div>
        <div class="talk-box">💬 あなたの {国|くに}では どうですか？ {日本|にほん}と {同|おな}じ？ ちがう？</div>
        <div class="movers">${movers.length ? movers.map((p) => `<span class="mv">${esc(p.avatar)} ${esc(p.name)} ${p.result.move ? `<b>+${p.result.move}</b>` : '🏆'}</span>`).join('') : '<span class="muted">こんかいは せいかいした {人|ひと}が いませんでした</span>'}</div>
        <div class="row stage-actions">
          <button class="btn huge ${goal ? '' : 'blue'}" data-act="next" type="button">${goal ? '🏆 けっか はっぴょうへ' : `▶ ラウンド ${state.round + 1} へ`}</button>
        </div>
      </section>`;
  }

  // ---- おわり ----
  function endedStage() {
    const order = state.ranking.map((id) => state.players.find((p) => p.id === id)).filter(Boolean);
    const totalCorrect = order.reduce((a, p) => a + p.correct, 0);
    return `<section class="panel stage center">
        <div style="font-size:64px">🎊🏆🎊</div><h1>けっか はっぴょう！</h1>
        <p>${state.round}ラウンド ・ みんなの せいかい {合計|ごうけい} <b>${totalCorrect}</b>{問|もん}</p>
        <ol class="podium">${order.map((p, i) => `<li><span class="rk">${medal(i)}</span><span class="av">${esc(p.avatar)}</span>
          <div><div class="nm">${esc(p.name)}</div><div class="muted">${p.goalRound ? 'ゴール！' : `${p.pos}マス`}</div></div>
          <div class="stats">⭕ ${p.correct}{問|もん}</div></li>`).join('')}</ol>
        <div class="talk-box" style="text-align:left">🌱 ふりかえり：あたらしく {知|し}った ルールは？ {自分|じぶん}の {国|くに}と ちがった ルールは？</div>
        <div class="row stage-actions"><button class="btn green" data-act="restart" type="button">🔁 おなじ メンバーで もう いちど</button></div>
      </section>`;
  }

  function progress(n, total, label) {
    const pct = total ? Math.round((n / total) * 100) : 0;
    return `<div class="progress"><div class="bar"><i style="width:${pct}%"></i></div><b>${label} ${n} / ${total}{人|にん}</b></div>`;
  }

  // ---- 参加者リスト ----
  function playersPanel() {
    const ph = state.phase;
    const rows = state.players.slice().sort((a, b) => b.pos - a.pos || a.name.localeCompare(b.name)).map((p) => {
      let st = '';
      if (ph === 'dice') st = p.goalRound ? '🏆' : p.last && p.last.rest ? '💤 やすみ' : p.rolled ? `🎲 ${p.last ? p.last.value : ''}${p.last && p.last.auto ? '（じどう）' : ''}` : '<span class="wait">⏳ まだ</span>';
      else if (ph === 'quiz') st = p.answered ? '✅ こたえた' : '<span class="wait">⏳ まだ</span>';
      else if (ph === 'reveal' && p.result) st = p.result.correct ? `⭕ ${p.result.move ? '+' + p.result.move : ''}` : p.result.answered ? '❌' : '— {未回答|みかいとう}';
      return `<tr class="${p.online ? '' : 'off'}">
        <td><span class="dot ${p.online ? 'on' : ''}" title="${p.online ? 'オンライン' : 'オフライン'}"></span></td>
        <td class="av">${esc(p.avatar)}</td>
        <td class="nm">${esc(p.name)}${p.chance && ph !== 'lobby' ? ' <span title="クイズマス">⭐</span>' : ''}${p.rest ? ' 💤' : ''}</td>
        <td class="num">${ph === 'lobby' ? '' : p.goalRound ? '🏆' : p.pos}</td>
        <td class="st">${st}</td>
        <td class="num">${ph === 'lobby' ? '' : '⭕' + p.correct}</td>
        <td><button class="kick" type="button" data-kick="${esc(p.id)}" title="リストから はずす">✕</button></td></tr>`;
    }).join('');
    const online = state.players.filter((p) => p.online).length;
    return `<section class="panel">
      <h3>👥 {参加者|さんかしゃ} <small class="muted">${state.players.length}{人|にん}（オンライン ${online}）</small></h3>
      <table class="ptable"><thead><tr><th></th><th></th><th>なまえ</th><th>マス</th><th>じょうきょう</th><th>せいかい</th><th></th></tr></thead>
      <tbody>${rows || '<tr><td colspan="7" class="muted">まだ いません</td></tr>'}</tbody></table>
      <p class="muted tiny">📴 = オフライン。スマホを とじても {同|おな}じ なまえで もう いちど さんか すれば つづきから できます。</p>
    </section>`;
  }

  // ---------- ボタン ----------
  function bind() {
    app.querySelectorAll('[data-act]').forEach((b) => b.onclick = () => {
      const a = b.dataset.act;
      if (a === 'reveal') {
        const left = state.players.filter((p) => !p.answered).length;
        return send({ type: 'reveal' }, left ? `まだ ${left}人が こたえていません。{答|こた}え{合|あ}わせしますか？（こたえていない人は すすみません）`.replace(/\{([^|]+)\|[^}]+\}/g, '$1') : null);
      }
      if (a === 'toQuiz') {
        const left = state.players.filter((p) => !p.rolled).length;
        return send({ type: 'toQuiz' }, left ? `まだ ${left}人が サイコロを ふっていません。じどうで ふって クイズへ すすみますか？` : null);
      }
      if (a === 'autoRollOffline') return send({ type: 'autoRoll', offlineOnly: true });
      if (a === 'end') return send({ type: 'end' }, 'ゲームを おわりにして、けっかを はっぴょうしますか？');
      send({ type: a });
    });
    app.querySelectorAll('[data-set]').forEach((b) => b.onclick = () => send({ type: 'settings', settings: { [b.dataset.set]: b.dataset.val } }));
    app.querySelectorAll('[data-kick]').forEach((b) => b.onclick = () => {
      const p = state.players.find((x) => x.id === b.dataset.kick);
      send({ type: 'kick', playerId: b.dataset.kick }, `${p ? p.name : ''}さんを リストから はずしますか？（まちがえて さんか した ときなど）`);
    });
    const cb = document.getElementById('copyBtn');
    if (cb) cb.onclick = async () => {
      try { await navigator.clipboard.writeText(joinUrl()); toast('コピーしました！'); } catch { toast(joinUrl(), 6000); }
    };
    document.getElementById('newRoomBtn').onclick = () => {
      if (!confirm('いまの へやを はなれて、あたらしい へやを つくりますか？')) return;
      link.close(); store.del('host'); session = null; state = null;
      history.replaceState(null, '', '/host');
      renderCreate();
    };
  }

  // ---------- はじまり ----------
  (async function init() {
    if (session) {
      try {
        const r = await api(`/api/rooms/${session.code}?token=${encodeURIComponent(session.token)}`);
        if (r.role === 'host') { start(session); return; }
      } catch (e) {
        if (e.status !== 404) { start(session); return; }
      }
      store.del('host');
      session = null;
    }
    renderCreate();
  })();
})();
