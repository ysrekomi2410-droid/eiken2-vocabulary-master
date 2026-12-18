'use strict';
// =============================================================
//  ゲームのルール（サーバーだけが 状態を かえる）
//
//  ながれ（1ラウンド）:
//   ① dice   … 参加者が それぞれの スマホで サイコロを ふる（同時）
//   ② quiz   … 全員が クイズに こたえる（こたえは だれにも 見えない）
//   ③ reveal … ホストが 答え合わせ。せいかいの 人だけ 自動で すすむ
//   → 次のラウンドへ。だれかが ゴールしたら そのラウンドで おわり
// =============================================================
const crypto = require('crypto');
const { SQUARES, BOARD, QUIZZES, OX, OX_QUIZZES, DAME_QUIZZES, SURVEYS, FORMATS, TWISTS, CATEGORIES, AVATARS } = require('./content');

// ラウンドの しゅるいごとの 問題
const POOLS = {
  choice: QUIZZES,
  ox: OX_QUIZZES.map((q) => ({ ...q, choices: OX })),
  dame: DAME_QUIZZES,
  survey: SURVEYS,
};
const SHUFFLE = { choice: true, dame: true, ox: false, survey: false };
const srcOf = (q) => POOLS[q.format || 'choice'][q.idx];

const MAX_PLAYERS = 30;
const MAX_LOG = 60;
const GOAL = BOARD.length - 1;

class GameError extends Error {}

const rand = (n) => crypto.randomInt(n);
const newId = (bytes = 9) => crypto.randomBytes(bytes).toString('base64url');

function shuffled(n) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function cleanName(name) {
  const s = String(name ?? '').replace(/[\u0000-\u001f\u007f<>{}|[\]]/g, '').trim().slice(0, 12);
  if (!s) throw new GameError('なまえを {入|い}れてください');
  return s;
}

function cleanSettings(s = {}) {
  return { quizMode: s.quizMode === 'square' ? 'square' : 'every' };
}

function createRoom(code, settings) {
  const now = Date.now();
  return {
    code,
    hostToken: newId(18),
    createdAt: now,
    updatedAt: now,
    rev: 0,
    seq: 0,
    settings: cleanSettings(settings),
    phase: 'lobby',
    round: 0,
    players: [],
    quiz: null,
    decks: {},
    plan: null,
    log: [],
  };
}

function addLog(room, text) {
  room.log.push({ id: ++room.seq, round: room.round, text });
  if (room.log.length > MAX_LOG) room.log.splice(0, room.log.length - MAX_LOG);
}

const getPlayer = (room, id) => room.players.find((p) => p.id === id);
const playerByToken = (room, token) => (token ? room.players.find((p) => p.token === token) : undefined);
const isHost = (room, token) => !!token && token === room.hostToken;

function freshStats(p) {
  Object.assign(p, { pos: 0, rest: 0, rolled: false, chance: false, last: null, correct: 0, goalRound: null });
}

function addPlayer(room, { name, avatar }) {
  if (room.players.length >= MAX_PLAYERS) throw new GameError(`へやが いっぱいです（${MAX_PLAYERS}{人|にん}まで）`);
  const n = cleanName(name);
  if (room.players.some((p) => p.name === n)) throw new GameError('おなじ なまえの {人|ひと}が います。ちがう なまえに してください');
  const p = { id: newId(6), token: newId(18), name: n, avatar: AVATARS.includes(avatar) ? avatar : AVATARS[rand(AVATARS.length)], joinedAt: Date.now() };
  freshStats(p);
  if (room.phase !== 'lobby' && room.phase !== 'ended' && room.players.length) {
    // とちゅう参加: いちばん うしろの 人と 同じ マスから
    p.pos = Math.min(...room.players.map((x) => x.pos));
    addLog(room, `👋 ${p.name}さんが とちゅうから さんか`);
  }
  room.players.push(p);
  return p;
}

function moveBy(room, p, steps) {
  if (p.goalRound) return;
  p.pos = Math.max(0, Math.min(GOAL, p.pos + steps));
  if (p.pos === GOAL) {
    p.goalRound = room.round;
    addLog(room, `🏆 ${p.name}さん ゴール！`);
  }
}

function draw(room, format) {
  room.decks = room.decks || {};
  if (!room.decks[format] || !room.decks[format].length) room.decks[format] = shuffled(POOLS[format].length);
  return room.decks[format].pop();
}

const pick = (arr) => arr[rand(arr.length)];

// つぎの ラウンドの しゅるいを きめる（おなじ しゅるいが つづかないように）
function planRound(room) {
  const last = room.plan || {};
  if (room.round <= 1) return { format: 'choice', twist: 'none' };
  let formats = ['choice', 'ox', 'dame', 'survey'].filter((f) => f !== last.format);
  if (room.surveyDone) formats = formats.filter((f) => f !== 'survey'); // アンケートは 1ゲーム 1回まで
  const format = pick(formats);
  if (format === 'survey') return { format, twist: 'none' };
  const twists = ['none', 'none', 'speed', 'bonus'].filter((t) => t === 'none' || t !== last.twist);
  return { format, twist: pick(twists) };
}

// ---- ラウンド ----
function beginRound(room) {
  room.round++;
  room.phase = 'dice';
  room.quiz = null;
  for (const p of room.players) {
    p.chance = false;
    p.rolled = false;
    p.last = null;
    if (p.goalRound) p.rolled = true; // ゴールした人は クイズだけ
    else if (p.rest > 0) {
      p.rest--;
      p.rolled = true;
      p.last = { id: ++room.seq, round: room.round, rest: true };
      addLog(room, `💤 ${p.name}さんは サイコロ おやすみ`);
    }
  }
  room.plan = planRound(room);
  if (room.plan.format === 'survey') room.surveyDone = true;
  addLog(room, `― ラウンド ${room.round}：${plain(FORMATS[room.plan.format].name)}${room.plan.twist !== 'none' ? ' ' + TWISTS[room.plan.twist].icon + TWISTS[room.plan.twist].name : ''} ―`);
}

function roll(room, p, auto = false) {
  const value = rand(6) + 1;
  const from = p.pos;
  moveBy(room, p, value);
  const landed = p.pos;
  const key = BOARD[landed];
  const sq = SQUARES[key];
  if (sq.type === 'quiz') p.chance = true;
  if (sq.move) moveBy(room, p, sq.move);
  if (sq.rest) p.rest += sq.rest;
  if (sq.all) for (const q of room.players) moveBy(room, q, sq.all);
  p.rolled = true;
  p.last = { id: ++room.seq, round: room.round, value, from, landed, to: p.pos, key, auto };
  addLog(room, `🎲 ${p.name}さん ${value} → ${landed}マス「${plain(sq.label)}」${auto ? '（じどう）' : ''}`);
}

const plain = (s) => String(s || '').replace(/\[\[[^\[\]]*\]\]/g, '').replace(/\{([^|{}]+)\|[^{}]+\}/g, '$1');

function quizPerm(q) {
  return q.perm || srcOf(q).choices.map((_, i) => i);
}
function quizAnswer(q) {
  const a = srcOf(q).answer;
  return a === undefined ? null : quizPerm(q).indexOf(a); // アンケートは せいかい なし
}

function anyoneAtGoal(room) {
  return room.players.some((p) => p.goalRound);
}

function startQuizOrNext(room) {
  const chance = room.players.some((p) => p.chance);
  if (room.settings.quizMode === 'square' && !chance) {
    addLog(room, 'クイズマスに とまった 人は いません');
    if (anyoneAtGoal(room)) return endGame(room);
    return beginRound(room);
  }
  const plan = room.plan || { format: 'choice', twist: 'none' };
  const idx = draw(room, plan.format);
  const n = POOLS[plan.format][idx].choices.length;
  room.quiz = {
    format: plan.format, twist: plan.twist, idx,
    perm: SHUFFLE[plan.format] ? shuffled(n) : null,
    answers: {}, times: {}, startedAt: Date.now(), results: null,
  };
  room.phase = 'quiz';
  addLog(room, `${FORMATS[plan.format].icon} ${plain(POOLS[plan.format][idx].q).slice(0, 24)}…`);
}

function reveal(room) {
  const q = room.quiz;
  const ans = quizAnswer(q);
  const survey = q.format === 'survey';
  q.results = {};
  // ⚡スピード: せいかいした 人の うち はやい 3人
  const fast = new Set();
  if (q.twist === 'speed' && !survey) {
    room.players.filter((p) => q.answers[p.id] === ans)
      .sort((a, b) => (q.times[a.id] ?? 1e12) - (q.times[b.id] ?? 1e12))
      .slice(0, 3).forEach((p) => fast.add(p.id));
  }
  let ok = 0;
  for (const p of room.players) {
    const choice = q.answers[p.id];
    const answered = choice !== undefined;
    const correct = survey ? null : choice === ans;
    let move = 0;
    if (survey) {
      if (answered) move = 1; // アンケートは こたえた 人 みんな +1
    } else if (correct) {
      ok++;
      p.correct++;
      move = p.chance ? 2 : 1;
      if (q.twist === 'bonus') move *= 2;
      if (fast.has(p.id)) move += 1;
    }
    const before = p.pos;
    if (move && !p.goalRound) moveBy(room, p, move);
    else move = 0;
    q.results[p.id] = { choice: answered ? choice : null, correct, move: p.pos - before || move, fast: fast.has(p.id) };
  }
  room.phase = 'reveal';
  addLog(room, survey ? `📊 アンケート：こたえた ${Object.keys(q.answers).length}人が +1` : `✅ 答え合わせ：せいかい ${ok}/${room.players.length}人`);
}

function endGame(room) {
  room.phase = 'ended';
  addLog(room, '🎉 ゲーム おわり！');
}

function ranking(room) {
  return room.players.slice().sort((a, b) =>
    b.pos - a.pos || (a.goalRound ?? 999) - (b.goalRound ?? 999) || b.correct - a.correct || a.joinedAt - b.joinedAt);
}

// ---- そうさ ----
// ctx.online: いま つながっている 参加者IDの Set
function act(room, token, action, ctx = {}) {
  const online = ctx.online || new Set();
  const type = action && action.type;
  if (isHost(room, token)) hostAct(room, type, action, online);
  else {
    const me = playerByToken(room, token);
    if (!me) throw new GameError('この へやの メンバーでは ありません');
    playerAct(room, me, type, action);
  }
  room.rev++;
  room.updatedAt = Date.now();
}

function hostAct(room, type, action, online) {
  switch (type) {
    case 'settings':
      if (room.phase !== 'lobby') throw new GameError('ゲーム中は かえられません');
      room.settings = cleanSettings({ ...room.settings, ...action.settings });
      return;
    case 'start':
      if (room.phase !== 'lobby') throw new GameError('もう はじまっています');
      if (!room.players.length) throw new GameError('参加者が まだ いません');
      addLog(room, `ゲーム スタート！（${room.players.length}人）`);
      return beginRound(room);
    case 'autoRoll': // まだ ふっていない 人の かわりに ふる
      if (room.phase !== 'dice') throw new GameError('いまは できません');
      for (const p of room.players) if (!p.rolled && (!action.offlineOnly || !online.has(p.id))) roll(room, p, true);
      return;
    case 'toQuiz':
      if (room.phase !== 'dice') throw new GameError('いまは できません');
      for (const p of room.players) if (!p.rolled) roll(room, p, true);
      return startQuizOrNext(room);
    case 'reveal':
      if (room.phase !== 'quiz') throw new GameError('いまは できません');
      return reveal(room);
    case 'next':
      if (room.phase !== 'reveal') throw new GameError('いまは できません');
      if (anyoneAtGoal(room)) return endGame(room);
      return beginRound(room);
    case 'end':
      if (room.phase === 'lobby' || room.phase === 'ended') throw new GameError('いまは できません');
      return endGame(room);
    case 'restart':
      if (room.phase !== 'ended') throw new GameError('いまは できません');
      for (const p of room.players) freshStats(p);
      Object.assign(room, { phase: 'lobby', round: 0, quiz: null, plan: null, surveyDone: false });
      return addLog(room, 'もう いちど！');
    case 'kick': {
      const p = getPlayer(room, action.playerId);
      if (!p) throw new GameError('その 参加者は いません');
      room.players = room.players.filter((x) => x !== p);
      if (room.quiz) delete room.quiz.answers[p.id];
      return addLog(room, `${p.name}さんを リストから はずしました`);
    }
    default:
      throw new GameError('わからない そうさです');
  }
}

function playerAct(room, me, type, action) {
  switch (type) {
    case 'roll':
      if (room.phase !== 'dice') throw new GameError('いまは サイコロを ふれません');
      if (me.rolled) throw new GameError('この ラウンドは もう ふりました');
      return roll(room, me);
    case 'answer': {
      if (room.phase !== 'quiz') throw new GameError('いまは こたえられません');
      if (room.quiz.answers[me.id] !== undefined) throw new GameError('もう こたえを {確定|かくてい}しました');
      const choice = Number(action.choice);
      if (!Number.isInteger(choice) || choice < 0 || choice >= srcOf(room.quiz).choices.length) throw new GameError('こたえを えらんでください');
      room.quiz.answers[me.id] = choice;
      room.quiz.times = room.quiz.times || {};
      room.quiz.times[me.id] = Date.now() - (room.quiz.startedAt || Date.now());
      return;
    }
    default:
      throw new GameError('わからない そうさです');
  }
}

// ---- 画面に おくる データ ----
// ひみつ（token・答え合わせ前の こたえ・せいかい）は おくらない
function squareView(key) {
  const s = SQUARES[key];
  return { key, type: s.type, icon: s.icon, label: s.label, text: s.text, sub: s.sub || '' };
}

function formatView(format, twist) {
  return { format, twist, formatInfo: FORMATS[format], twistInfo: TWISTS[twist] || null };
}

function quizView(room) {
  const q = room.quiz;
  if (!q) return null;
  const src = srcOf(q);
  const v = {
    ...formatView(q.format || 'choice', q.twist || 'none'),
    icon: src.icon,
    cat: CATEGORIES[src.cat] || '',
    q: src.q,
    choices: quizPerm(q).map((i) => src.choices[i]),
    answeredCount: Object.keys(q.answers).filter((id) => getPlayer(room, id)).length,
    revealed: !!q.results,
  };
  if (q.results) {
    const counts = v.choices.map(() => 0);
    for (const r of Object.values(q.results)) if (r.choice !== null) counts[r.choice]++;
    Object.assign(v, {
      answer: quizAnswer(q), explain: src.explain || '', why: src.why || '', talk: src.talk || '', counts,
      correctCount: Object.values(q.results).filter((r) => r.correct).length,
    });
  }
  return v;
}

function playerSummary(room, p, online, viewerIsHost) {
  const v = {
    id: p.id, name: p.name, avatar: p.avatar, pos: p.pos, online: online.has(p.id),
    rolled: p.rolled, rest: p.rest, chance: p.chance, correct: p.correct, goalRound: p.goalRound,
    answered: !!(room.quiz && room.quiz.answers[p.id] !== undefined),
    last: p.last ? { ...p.last } : null,
  };
  if (room.quiz && room.quiz.results && room.quiz.results[p.id]) {
    const r = room.quiz.results[p.id];
    v.result = viewerIsHost ? { correct: r.correct, move: r.move, answered: r.choice !== null, fast: !!r.fast } : undefined;
  }
  return v;
}

function viewFor(room, token, online = new Set()) {
  const host = isHost(room, token);
  const me = host ? null : playerByToken(room, token);
  const view = {
    code: room.code,
    rev: room.rev,
    role: host ? 'host' : 'player',
    phase: room.phase,
    round: room.round,
    settings: room.settings,
    goal: GOAL,
    board: BOARD.map(squareView),
    players: room.players.map((p) => playerSummary(room, p, online, host)),
    quiz: quizView(room),
    plan: room.plan ? formatView(room.plan.format, room.plan.twist) : null,
    ranking: room.phase === 'ended' ? ranking(room).map((p) => p.id) : null,
  };
  if (host) view.log = room.log.slice(-25);
  if (me) {
    const r = room.quiz && room.quiz.results && room.quiz.results[me.id];
    view.me = {
      id: me.id,
      myAnswer: room.quiz ? room.quiz.answers[me.id] ?? null : null,
      result: r ? { correct: r.correct, move: r.move, fast: !!r.fast, answered: r.choice !== null } : null,
    };
  }
  return view;
}

module.exports = {
  GameError, createRoom, addPlayer, act, viewFor, playerByToken, isHost, cleanSettings,
  AVATARS, MAX_PLAYERS, BOARD, SQUARES, QUIZZES, POOLS,
};
