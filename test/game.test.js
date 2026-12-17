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

const correctChoice = (room) => game.viewFor(room, room.hostToken).quiz && (() => {
  const q = room.quiz; const perm = q.perm; return perm.indexOf(QUIZZES[q.idx].answer);
})();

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
  const wrong = (ans + 1) % 3;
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
  assert.deepEqual(pv.me.result, { correct: false, move: 0 });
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
      ps.forEach((p, i) => act(p, { type: 'answer', choice: i % 3 === 0 ? (ans + 1) % 3 : ans })); // だいたい 2/3 が せいかい
      host({ type: 'reveal' });
      host({ type: 'next' });
    }
    assert.equal(room.phase, 'ended');
    rounds.push(room.round);
  }
  const avg = rounds.reduce((a, b) => a + b, 0) / rounds.length;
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
