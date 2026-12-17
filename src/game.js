'use strict';
// =============================================================
//  ゲームのルール（サーバーだけが 状態を かえる）
// =============================================================
const crypto = require('crypto');
const { EVENTS, BOARDS, QUIZZES, TALKS, AVATARS, STAMPS } = require('./content');

const MAX_PLAYERS = 8;
const MAX_LOG = 40;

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
  const s = String(name ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 12);
  if (!s) throw new GameError('なまえを {入|い}れてください');
  return s;
}

function cleanAvatar(avatar) {
  return AVATARS.includes(avatar) ? avatar : AVATARS[rand(AVATARS.length)];
}

function cleanSettings(s = {}) {
  return {
    length: BOARDS[s.length] ? s.length : 'normal',
    endMode: s.endMode === 'first' ? 'first' : 'all',
  };
}

function createRoom(code, settings) {
  const now = Date.now();
  return {
    code,
    createdAt: now,
    updatedAt: now,
    rev: 0,
    settings: cleanSettings(settings),
    phase: 'lobby',
    players: [],
    order: [],
    turn: 0,
    round: 1,
    card: null,
    roll: null,
    decks: { quiz: [], talk: [] },
    log: [],
    finishCount: 0,
    seq: 0,
  };
}

function boardOf(room) {
  return BOARDS[room.settings.length];
}
function goalIndex(room) {
  return boardOf(room).length - 1;
}

function addLog(room, text) {
  room.log.push({ id: ++room.seq, t: Date.now(), text });
  if (room.log.length > MAX_LOG) room.log.splice(0, room.log.length - MAX_LOG);
}

function getPlayer(room, id) {
  return room.players.find((p) => p.id === id);
}
function playerByToken(room, token) {
  return room.players.find((p) => p.token === token);
}
function currentPlayer(room) {
  return getPlayer(room, room.order[room.turn]);
}

function addPlayer(room, { name, avatar }) {
  if (room.phase === 'ended') throw new GameError('このゲームは もう おわりました');
  if (room.players.length >= MAX_PLAYERS) throw new GameError(`へやが いっぱいです（${MAX_PLAYERS}{人|にん}まで）`);
  const n = cleanName(name);
  if (room.players.some((p) => p.name === n)) throw new GameError('おなじ なまえの {人|ひと}が います。ちがう なまえに してください');
  const player = {
    id: newId(6),
    token: newId(18),
    name: n,
    avatar: cleanAvatar(avatar),
    pos: 0,
    rest: 0,
    hearts: 0,
    correct: 0,
    rank: null,
    joinedAt: Date.now(),
  };
  room.players.push(player);
  if (room.phase !== 'lobby') {
    room.order.push(player.id);
    addLog(room, `${player.name}さんが とちゅうから さんかしました`);
  }
  return player;
}

function draw(room, kind) {
  const pool = kind === 'quiz' ? QUIZZES : TALKS;
  if (!room.decks[kind].length) room.decks[kind] = shuffled(pool.length);
  return room.decks[kind].pop();
}

function finish(room, p) {
  if (p.rank) return;
  p.pos = goalIndex(room);
  p.rank = ++room.finishCount;
  addLog(room, `🎉 ${p.name}さんが ゴール！（${p.rank}ばん）`);
}

function moveBy(room, p, steps) {
  if (p.rank) return;
  p.pos = Math.max(0, Math.min(goalIndex(room), p.pos + steps));
  if (p.pos === goalIndex(room)) finish(room, p);
}

// マスに とまった ときの しょり
function land(room, p) {
  const key = boardOf(room)[p.pos];
  if (key === 'goal') {
    room.card = { type: 'goal', playerId: p.id, rank: p.rank };
    return;
  }
  if (key === 'quiz') {
    const idx = draw(room, 'quiz');
    // せんたくしの じゅんばんを まぜる（いつも A が せいかい に ならないように）
    room.card = { type: 'quiz', playerId: p.id, idx, perm: shuffled(QUIZZES[idx].choices.length), answers: {}, revealed: false, bonus: false };
    return;
  }
  if (key === 'talk') {
    room.card = { type: 'talk', playerId: p.id, idx: draw(room, 'talk'), reactions: [], shared: false };
    return;
  }
  const ev = EVENTS[key];
  if (!ev) {
    room.card = null;
    return;
  }
  const from = p.pos;
  if (ev.move) {
    moveBy(room, p, ev.move);
    addLog(room, `${p.name}さん：${ev.move > 0 ? ev.move + 'マス すすむ' : -ev.move + 'マス もどる'}`);
  }
  if (ev.rest) {
    p.rest += ev.rest;
    addLog(room, `${p.name}さん：1かい やすみ`);
  }
  if (ev.all) {
    for (const q of room.players) moveBy(room, q, ev.all);
    addLog(room, `みんな ${ev.all}マス すすむ！`);
  }
  room.card = { type: 'event', playerId: p.id, key, from, to: p.pos };
}

function allFinished(room) {
  const active = room.players.filter((p) => room.order.includes(p.id));
  return active.length > 0 && active.every((p) => p.rank);
}

function shouldEnd(room) {
  if (room.settings.endMode === 'first' && room.finishCount > 0) return true;
  return allFinished(room);
}

function endGame(room) {
  room.phase = 'ended';
  room.card = null;
  addLog(room, 'ゲーム おわり！ おつかれさまでした');
}

function nextTurn(room) {
  room.card = null;
  if (shouldEnd(room)) return endGame(room);
  const n = room.order.length;
  for (let guard = 0; guard < n * 10; guard++) {
    room.turn = (room.turn + 1) % n;
    if (room.turn === 0) room.round++;
    const p = currentPlayer(room);
    if (!p || p.rank) continue;
    if (p.rest > 0) {
      p.rest--;
      addLog(room, `💤 ${p.name}さんは おやすみ`);
      continue;
    }
    room.phase = 'roll';
    return;
  }
  endGame(room);
}

// 画面に 出す じゅんばん（perm）での せいかいの ばんごう
function quizPerm(c) {
  return c.perm || QUIZZES[c.idx].choices.map((_, i) => i);
}
function quizAnswer(c) {
  return quizPerm(c).indexOf(QUIZZES[c.idx].answer);
}

function reveal(room) {
  const c = room.card;
  if (!c || c.type !== 'quiz' || c.revealed) return;
  const answer = quizAnswer(c);
  c.revealed = true;
  for (const [pid, choice] of Object.entries(c.answers)) {
    const p = getPlayer(room, pid);
    if (p && choice === answer) p.correct++;
  }
  const me = getPlayer(room, c.playerId);
  if (me && c.answers[me.id] === answer && !me.rank) {
    c.bonus = true;
    moveBy(room, me, 1);
    addLog(room, `⭕ ${me.name}さん せいかい！ 1マス すすむ`);
  } else if (me) {
    addLog(room, `${me.name}さん：こたえを たしかめよう`);
  }
}

// プレイヤーの そうさ
// ctx.online: 今 つながっている プレイヤーIDの Set
function act(room, token, action, ctx = {}) {
  const online = ctx.online || new Set();
  const me = playerByToken(room, token);
  if (!me) throw new GameError('この へやの メンバーでは ありません');
  const type = action && action.type;
  const cur = currentPlayer(room);

  switch (type) {
    case 'settings': {
      if (room.phase !== 'lobby') throw new GameError('ゲーム{中|ちゅう}は かえられません');
      room.settings = cleanSettings({ ...room.settings, ...action.settings });
      break;
    }
    case 'start': {
      if (room.phase !== 'lobby') throw new GameError('もう はじまっています');
      room.order = room.players.map((p) => p.id);
      room.turn = 0;
      room.round = 1;
      room.phase = 'roll';
      addLog(room, `ゲーム スタート！ さいしょは ${room.players[0].name}さん`);
      break;
    }
    case 'roll': {
      if (room.phase !== 'roll') throw new GameError('いまは サイコロを ふれません');
      if (cur.id !== me.id) throw new GameError(`いまは ${cur.name}さんの ばんです`);
      const value = rand(6) + 1;
      room.roll = { id: ++room.seq, value, by: me.id, from: me.pos };
      addLog(room, `🎲 ${me.name}さん：${value}`);
      moveBy(room, me, value);
      room.roll.to = me.pos;
      room.phase = 'card';
      land(room, me);
      if (!room.card) nextTurn(room);
      break;
    }
    case 'answer': {
      const c = room.card;
      if (room.phase !== 'card' || !c || c.type !== 'quiz' || c.revealed) throw new GameError('いまは こたえられません');
      const choice = Number(action.choice);
      if (!Number.isInteger(choice) || choice < 0 || choice >= QUIZZES[c.idx].choices.length) throw new GameError('こたえを えらんでください');
      c.answers[me.id] = choice;
      const waiting = room.players.filter((p) => online.has(p.id) && c.answers[p.id] === undefined);
      const curAnswered = c.answers[c.playerId] !== undefined;
      if (curAnswered && waiting.length === 0) reveal(room);
      break;
    }
    case 'reveal': {
      const c = room.card;
      if (room.phase !== 'card' || !c || c.type !== 'quiz') throw new GameError('いまは できません');
      reveal(room);
      break;
    }
    case 'react': {
      const c = room.card;
      if (room.phase !== 'card' || !c || c.type !== 'talk') throw new GameError('いまは できません');
      if (!STAMPS.includes(action.stamp)) throw new GameError('スタンプを えらんでください');
      if (c.playerId === me.id) throw new GameError('ほかの {人|ひと}の スタンプを まとう');
      if (c.reactions.some((r) => r.from === me.id && r.stamp === action.stamp)) break; // おなじスタンプは1回
      const firstFromMe = !c.reactions.some((r) => r.from === me.id);
      c.reactions.push({ id: ++room.seq, from: me.id, stamp: action.stamp });
      const speaker = getPlayer(room, c.playerId);
      if (speaker) speaker.hearts++;
      if (firstFromMe) me.hearts++; // きいてくれた人にも ❤
      break;
    }
    case 'next': {
      if (room.phase !== 'card') throw new GameError('いまは できません');
      const c = room.card;
      if (c && c.type === 'quiz' && !c.revealed) throw new GameError('さきに こたえを {見|み}てね');
      if (c && c.type === 'talk' && !c.shared) {
        c.shared = true;
        const speaker = getPlayer(room, c.playerId);
        if (speaker) speaker.hearts++; // はなしてくれた人に ❤
      }
      nextTurn(room);
      break;
    }
    case 'skip': {
      if (room.phase !== 'roll') throw new GameError('いまは できません');
      if (online.has(cur.id) && cur.id !== me.id) throw new GameError(`${cur.name}さんは つながっています。まってね`);
      addLog(room, `⏭️ ${cur.name}さんの ばんを とばしました`);
      nextTurn(room);
      break;
    }
    case 'end': {
      if (room.phase === 'lobby' || room.phase === 'ended') throw new GameError('いまは できません');
      endGame(room);
      break;
    }
    case 'restart': {
      if (room.phase !== 'ended') throw new GameError('いまは できません');
      for (const p of room.players) Object.assign(p, { pos: 0, rest: 0, hearts: 0, correct: 0, rank: null });
      Object.assign(room, { phase: 'lobby', order: [], turn: 0, round: 1, card: null, roll: null, finishCount: 0 });
      addLog(room, 'もう いちど あそぼう！');
      break;
    }
    case 'leave': {
      if (room.phase !== 'lobby') throw new GameError('ゲーム{中|ちゅう}は ぬけられません');
      room.players = room.players.filter((p) => p.id !== me.id);
      break;
    }
    default:
      throw new GameError('わからない そうさです');
  }
  room.rev++;
  room.updatedAt = Date.now();
}

// ---- 画面に おくる データ（ひみつの token や こたえは かくす） ----
function squareView(key) {
  if (key === 'start') return { kind: 'start', icon: '🏁', label: 'スタート' };
  if (key === 'goal') return { kind: 'goal', icon: '🏆', label: 'ゴール' };
  if (key === 'quiz') return { kind: 'quiz', icon: '❓', label: 'クイズ' };
  if (key === 'talk') return { kind: 'talk', icon: '💬', label: 'おはなし' };
  const ev = EVENTS[key];
  let label = '';
  if (ev.move > 0) label = `+${ev.move}`;
  else if (ev.move < 0) label = `${ev.move}`;
  else if (ev.rest) label = 'やすみ';
  else if (ev.all) label = 'みんな+' + ev.all;
  return { kind: ev.tone, icon: ev.icon, label };
}

function cardView(room) {
  const c = room.card;
  if (!c) return null;
  const base = { type: c.type, playerId: c.playerId };
  if (c.type === 'event') {
    const ev = EVENTS[c.key];
    return { ...base, icon: ev.icon, tone: ev.tone, text: ev.text, sub: ev.sub, from: c.from, to: c.to };
  }
  if (c.type === 'quiz') {
    const q = QUIZZES[c.idx];
    const v = { ...base, icon: q.icon, q: q.q, choices: quizPerm(c).map((i) => q.choices[i]), revealed: c.revealed, answered: Object.keys(c.answers) };
    if (c.revealed) Object.assign(v, { answer: quizAnswer(c), explain: q.explain, answers: c.answers, bonus: c.bonus });
    return v;
  }
  if (c.type === 'talk') {
    const t = TALKS[c.idx];
    return { ...base, icon: t.icon, q: t.q, reactions: c.reactions };
  }
  if (c.type === 'goal') return { ...base, rank: c.rank };
  return base;
}

function publicState(room, online = new Set()) {
  return {
    code: room.code,
    rev: room.rev,
    phase: room.phase,
    settings: room.settings,
    round: room.round,
    currentId: room.phase === 'roll' || room.phase === 'card' ? room.order[room.turn] : null,
    order: room.order,
    players: room.players.map((p) => ({
      id: p.id, name: p.name, avatar: p.avatar, pos: p.pos, rest: p.rest,
      hearts: p.hearts, correct: p.correct, rank: p.rank, online: online.has(p.id),
    })),
    board: boardOf(room).map(squareView),
    card: cardView(room),
    roll: room.roll,
    log: room.log.slice(-12),
    stamps: STAMPS,
  };
}

module.exports = {
  GameError, createRoom, addPlayer, act, publicState, playerByToken, cleanSettings,
  AVATARS, MAX_PLAYERS,
};
