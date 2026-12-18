'use strict';
const test = require('node:test');
const assert = require('node:assert');
const game = require('../src/game');
const { BOARD, SQUARES, QUIZZES, CATEGORIES } = require('../src/content');

function setup(n = 3, settings) {
  const room = game.createRoom('TEST', settings);
  const ps = [];
  for (let i = 0; i < n; i++) ps.push(game.addPlayer(room, { name: 'P' + i, avatar: '🐱' }));
  const online = new Set(ps.map((p) => p.id));
  const host = (action) => game.act(room, room.hostToken, action, { online });
  const act = (p, action) => game.act(room, p.token, action, { online });
  const P = (p) => room.players.find((x) => x.id === p.id);
  return { room, ps, online, host, act, P };
}

const srcOf = (room) => game.POOLS[room.quiz.format][room.quiz.idx];
const correctChoice = (room) => {
  const src = srcOf(room);
  if (src.answer === undefined) return 0; // アンケート
  return (room.quiz.perm || src.choices.map((_, i) => i)).indexOf(src.answer);
};
const wrongChoice = (room) => (correctChoice(room) + 1) % srcOf(room).choices.length;

test('content is consistent', () => {
  assert.equal(BOARD[0], 'start');
  assert.equal(BOARD[BOARD.length - 1], 'goal');
  for (const k of BOARD) assert.ok(SQUARES[k], `unknown square ${k}`);
  assert.ok(QUIZZES.length >= 20);
  for (const q of QUIZZES) {
    assert.ok(q.answer >= 0 && q.answer < q.choices.length);
    assert.ok(q.explain && q.why, 'quiz needs explain and why');
    assert.ok(CATEGORIES[q.cat], `unknown category ${q.cat}`);
  }
  const types = new Set(BOARD.map((k) => SQUARES[k].type));
  for (const t of ['normal', 'good', 'bad', 'quiz', 'all', 'talk']) assert.ok(types.has(t), `board needs ${t}`);
});

test('only the host can control the game; players cannot', () => {
  const { room, ps, host, act } = setup(2);
  assert.throws(() => act(ps[0], { type: 'start' }), game.GameError);
  host({ type: 'start' });
  assert.equal(room.phase, 'dice');
  assert.throws(() => act(ps[0], { type: 'toQuiz' }), game.GameError);
  assert.throws(() => game.act(room, 'nope', { type: 'roll' }), game.GameError);
});

test('every player rolls once per round, simultaneously', () => {
  const { room, ps, host, act, P } = setup(3);
  host({ type: 'start' });
  act(ps[1], { type: 'roll' });
  act(ps[0], { type: 'roll' });
  assert.throws(() => act(ps[0], { type: 'roll' }), game.GameError);
  assert.ok(P(ps[0]).last.value >= 1 && P(ps[0]).last.value <= 6);
  // まだ ふっていない 人は クイズへ すすむ ときに じどうで ふる
  host({ type: 'toQuiz' });
  assert.equal(room.phase, 'quiz');
  assert.equal(P(ps[2]).last.auto, true);
});

test('answers stay secret until the host reveals; correct players move automatically', () => {
  const { room, ps, host, act, P } = setup(3);
  host({ type: 'start' });
  host({ type: 'toQuiz' });
  for (const p of ps) P(p).chance = false;
  P(ps[2]).chance = true; // クイズマスに とまった 人
  const before = ps.map((p) => P(p).pos);
  const ans = correctChoice(room);
  const wrong = wrongChoice(room);
  act(ps[0], { type: 'answer', choice: ans });
  act(ps[1], { type: 'answer', choice: wrong });
  act(ps[2], { type: 'answer', choice: ans });
  assert.throws(() => act(ps[0], { type: 'answer', choice: wrong }), game.GameError, 'answer is final');

  // こたえの 中身は だれにも 見えない（ホストにも）
  for (const viewer of [room.hostToken, ps[0].token, ps[1].token]) {
    const v = game.viewFor(room, viewer);
    assert.equal(v.quiz.answer, undefined);
    assert.equal(v.quiz.answeredCount, 3);
    const json = JSON.stringify(v);
    for (const p of ps) if (p.token !== viewer) assert.ok(!json.includes(p.token), 'tokens never leak');
    assert.ok(!json.includes(room.hostToken) || viewer === room.hostToken);
  }
  assert.equal(game.viewFor(room, ps[1].token).me.myAnswer, wrong);
  assert.equal(game.viewFor(room, ps[0].token).me.myAnswer, ans);

  host({ type: 'reveal' });
  assert.equal(P(ps[0]).pos, Math.min(before[0] + 1, BOARD.length - 1));
  assert.equal(P(ps[1]).pos, before[1], 'wrong answer stays');
  assert.equal(P(ps[2]).pos, Math.min(before[2] + 2, BOARD.length - 1), 'quiz square doubles');
  const pv = game.viewFor(room, ps[1].token);
  assert.equal(pv.quiz.answer, ans);
  assert.ok(pv.quiz.explain && pv.quiz.why);
  assert.deepEqual(pv.me.result, { correct: false, move: 0, fast: false, answered: true });
  assert.equal(pv.players.find((p) => p.id === ps[0].id).result, undefined, 'players do not see others results');
  const hv = game.viewFor(room, room.hostToken);
  assert.equal(hv.players.find((p) => p.id === ps[0].id).result.correct, true);
  assert.equal(hv.quiz.correctCount, 2);
});

test('rest skips the next dice but the player can still answer', () => {
  const { room, ps, host, act, P } = setup(2);
  host({ type: 'start' });
  P(ps[0]).rest = 1;
  host({ type: 'toQuiz' });
  host({ type: 'reveal' });
  host({ type: 'next' });
  assert.equal(P(ps[0]).rolled, true);
  assert.equal(P(ps[0]).last.rest, true);
  assert.throws(() => act(ps[0], { type: 'roll' }), game.GameError);
  host({ type: 'toQuiz' });
  act(ps[0], { type: 'answer', choice: 0 });
});

test('square mode skips the quiz when nobody is on a quiz square', () => {
  const { room, host, P, ps } = setup(1, { quizMode: 'square' });
  host({ type: 'start' });
  P(ps[0]).rolled = true; P(ps[0]).chance = false;
  host({ type: 'toQuiz' });
  assert.equal(room.phase, 'dice');
  assert.equal(room.round, 2);
});

test('games end in a reasonable number of rounds (15-20 minute session)', () => {
  const rounds = [];
  for (let g = 0; g < 300; g++) {
    const { room, ps, host, act } = setup(5);
    host({ type: 'start' });
    let guard = 0;
    while (room.phase !== 'ended' && guard++ < 100) {
      for (const p of ps) if (!room.players.find((x) => x.id === p.id).rolled) act(p, { type: 'roll' });
      host({ type: 'toQuiz' });
      const ans = correctChoice(room);
      ps.forEach((p, i) => act(p, { type: 'answer', choice: i % 3 === 0 ? wrongChoice(room) : ans })); // だいたい 2/3 が せいかい
      host({ type: 'reveal' });
      host({ type: 'next' });
    }
    assert.equal(room.phase, 'ended');
    rounds.push(room.round);
  }
  const avg = rounds.reduce((a, b) => a + b, 0) / rounds.length;
  console.log(`# average rounds ${avg.toFixed(2)} (min ${Math.min(...rounds)}, max ${Math.max(...rounds)})`);
  assert.ok(avg >= 4 && avg <= 8, `average rounds ${avg}`);
});

test('late join, kick, end and restart', () => {
  const { room, ps, host, P } = setup(2);
  host({ type: 'start' });
  P(ps[0]).pos = 5; P(ps[1]).pos = 3;
  const late = game.addPlayer(room, { name: 'Late' });
  assert.equal(late.pos, 3, 'late joiner starts with the last player');
  assert.throws(() => game.addPlayer(room, { name: 'Late' }), game.GameError);
  host({ type: 'kick', playerId: late.id });
  assert.equal(room.players.length, 2);
  host({ type: 'end' });
  assert.equal(room.phase, 'ended');
  assert.ok(game.viewFor(room, room.hostToken).ranking.length === 2);
  host({ type: 'restart' });
  assert.equal(room.phase, 'lobby');
  assert.ok(room.players.every((p) => p.pos === 0 && p.correct === 0));
});

test('names are validated', () => {
  const { room } = setup(0);
  assert.throws(() => game.addPlayer(room, { name: '  ' }), game.GameError);
  assert.equal(game.addPlayer(room, { name: '<b>{x|y}' }).name, 'bxy');
});

function toRound(room, host, format, twist) {
  // ラウンドの しゅるいを 指定して クイズへ
  room.plan = { format, twist };
  host({ type: 'toQuiz' });
}

test('rounds vary: first is a normal quiz, the same format never repeats back to back', () => {
  const seen = new Set();
  for (let g = 0; g < 50; g++) {
    const { room, ps, host, act } = setup(3);
    host({ type: 'start' });
    assert.deepEqual(room.plan, { format: 'choice', twist: 'none' });
    let prev = null;
    let surveys = 0;
    for (let r = 0; r < 8 && room.phase !== 'ended'; r++) {
      if (prev) assert.notEqual(room.plan.format, prev.format, 'format repeats');
      if (prev && room.plan.twist !== 'none') assert.notEqual(room.plan.twist, prev.twist, 'twist repeats');
      if (room.plan.format === 'survey') { surveys++; assert.equal(room.plan.twist, 'none'); }
      seen.add(room.plan.format); seen.add(room.plan.twist);
      prev = { ...room.plan };
      // ラウンドの しゅるいは サイコロの ときに 予告される
      assert.equal(game.viewFor(room, ps[0].token).plan.format, room.plan.format);
      host({ type: 'toQuiz' });
      host({ type: 'reveal' });
      host({ type: 'next' });
    }
    assert.ok(surveys <= 1, 'survey at most once per game');
  }
  for (const k of ['choice', 'ox', 'dame', 'survey', 'speed', 'bonus', 'none']) assert.ok(seen.has(k), `never saw ${k}`);
});

test('ox quiz has two fixed choices', () => {
  const { room, host, act, ps, P } = setup(2);
  host({ type: 'start' });
  toRound(room, host, 'ox', 'none');
  const v = game.viewFor(room, ps[0].token).quiz;
  assert.equal(v.choices.length, 2);
  assert.equal(v.format, 'ox');
  const before = P(ps[0]).pos;
  act(ps[0], { type: 'answer', choice: correctChoice(room) });
  act(ps[1], { type: 'answer', choice: wrongChoice(room) });
  host({ type: 'reveal' });
  assert.equal(P(ps[0]).pos, before + (P(ps[0]).chance ? 2 : 1));
});

test('survey: no right answer, everyone who answered moves 1', () => {
  const { room, host, act, ps, P } = setup(3);
  host({ type: 'start' });
  for (const p of ps) { P(p).pos = 3; P(p).rolled = true; P(p).chance = true; }
  toRound(room, host, 'survey', 'none');
  act(ps[0], { type: 'answer', choice: 0 });
  act(ps[1], { type: 'answer', choice: 2 });
  host({ type: 'reveal' });
  assert.equal(P(ps[0]).pos, 4);
  assert.equal(P(ps[1]).pos, 4);
  assert.equal(P(ps[2]).pos, 3, 'no answer, no move');
  const v = game.viewFor(room, ps[0].token);
  assert.equal(v.quiz.answer, null);
  assert.deepEqual(v.quiz.counts, [1, 0, 1]);
  assert.ok(v.quiz.talk);
  assert.equal(P(ps[0]).correct, 0, 'survey does not count as correct');
});

test('bonus doubles the move; speed gives +1 to the 3 fastest correct players', async () => {
  {
    const { room, host, act, ps, P } = setup(2);
    host({ type: 'start' });
    for (const p of ps) { P(p).pos = 3; P(p).rolled = true; P(p).chance = false; }
    P(ps[1]).chance = true;
    toRound(room, host, 'choice', 'bonus');
    for (const p of ps) act(p, { type: 'answer', choice: correctChoice(room) });
    host({ type: 'reveal' });
    assert.equal(P(ps[0]).pos, 5, '1 x2');
    assert.equal(P(ps[1]).pos, 7, 'quiz square 2 x2');
  }
  {
    const { room, host, act, ps, P } = setup(5);
    host({ type: 'start' });
    for (const p of ps) { P(p).pos = 3; P(p).rolled = true; P(p).chance = false; }
    toRound(room, host, 'dame', 'speed');
    const order = [4, 0, 1, 2, 3];
    for (const i of order) {
      act(ps[i], { type: 'answer', choice: i === 0 ? wrongChoice(room) : correctChoice(room) });
      await new Promise((r) => setTimeout(r, 5));
    }
    host({ type: 'reveal' });
    // せいかいで はやい 3人 = 4, 1, 2 → +2 / 3 は +1 / 0 は まちがい
    assert.deepEqual(ps.map((p) => P(p).pos), [3, 5, 5, 4, 5]);
    assert.equal(game.viewFor(room, ps[4].token).me.result.fast, true);
    assert.equal(game.viewFor(room, ps[3].token).me.result.fast, false);
  }
});

test('every square and quiz has English, and the board has about 10 blank squares', () => {
  const C = require('../src/content');
  const hasEn = (s) => /\[\[[^\[\]]+\]\]$/.test(s) || /^[0-9 ]+$/.test(s);
  for (const k of new Set(C.BOARD)) assert.ok(hasEn(C.SQUARES[k].text), `square ${k}`);
  for (const pool of [C.QUIZZES, C.DAME_QUIZZES, C.SURVEYS]) {
    for (const q of pool) { assert.ok(hasEn(q.q), q.q); q.choices.forEach((c) => assert.ok(hasEn(c), c)); }
  }
  for (const q of C.OX_QUIZZES) assert.ok(hasEn(q.q) && hasEn(q.explain) && hasEn(q.why), q.q);
  const blanks = C.BOARD.filter((k) => k === 'blank').length;
  assert.ok(blanks >= 9 && blanks <= 11, `blank squares ${blanks}`);
  // ログ（ホストの できごと）には えいごを 入れない
  const room = game.createRoom();
  assert.ok(!game.viewFor(room, room.hostToken, new Set()).log.some((l) => l.text.includes('[[')));
});
