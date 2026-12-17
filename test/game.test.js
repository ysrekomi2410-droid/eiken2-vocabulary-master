'use strict';
const test = require('node:test');
const assert = require('node:assert');
const game = require('../src/game');
const { QUIZZES, BOARDS, EVENTS } = require('../src/content');

function setup(n = 3, settings) {
  const room = game.createRoom('TEST', settings);
  const ps = [];
  for (let i = 0; i < n; i++) ps.push(game.addPlayer(room, { name: 'P' + i, avatar: '🐱' }));
  const online = new Set(ps.map((p) => p.id));
  const act = (p, action) => game.act(room, p.token, action, { online });
  return { room, ps, online, act };
}

// 1ターンを すすめる（カードの しょりも する）
function playTurn(room, ps, act) {
  const cur = ps.find((p) => p.id === room.order[room.turn]);
  act(cur, { type: 'roll' });
  if (room.phase === 'card') {
    const c = room.card;
    if (c.type === 'quiz') for (const p of ps) act(p, { type: 'answer', choice: 0 });
    if (c.type === 'talk') act(ps.find((p) => p.id !== c.playerId), { type: 'react', stamp: '👍' });
    act(cur, { type: 'next' });
  }
}

test('content is consistent', () => {
  for (const [name, b] of Object.entries(BOARDS)) {
    assert.equal(b[0], 'start', name);
    assert.equal(b[b.length - 1], 'goal', name);
    for (const k of b) assert.ok(['start', 'goal', 'quiz', 'talk'].includes(k) || EVENTS[k], `unknown square ${k}`);
  }
  for (const q of QUIZZES) assert.ok(q.answer >= 0 && q.answer < q.choices.length);
});

test('names are validated and unique', () => {
  const { room } = setup(1);
  assert.throws(() => game.addPlayer(room, { name: '  ' }), game.GameError);
  assert.throws(() => game.addPlayer(room, { name: 'P0' }), game.GameError);
  const p = game.addPlayer(room, { name: '<b>x</b>' });
  assert.equal(p.name, 'bx/b');
});

test('only the current player can roll', () => {
  const { room, ps, act } = setup(2);
  act(ps[0], { type: 'start' });
  assert.throws(() => act(ps[1], { type: 'roll' }), game.GameError);
  act(ps[0], { type: 'roll' });
  assert.ok(room.roll.value >= 1 && room.roll.value <= 6);
  assert.throws(() => act(ps[0], { type: 'roll' }), game.GameError); // 2回は ふれない
});

test('quiz auto-reveals when all online players answered and gives a bonus', () => {
  const { room, ps, act } = setup(2);
  act(ps[0], { type: 'start' });
  room.players[0].pos = 1; // 次は quiz(2)へ
  room.card = null;
  // ちょくせつ quiz マスに おく
  room.phase = 'card';
  room.card = { type: 'quiz', playerId: ps[0].id, idx: 0, perm: [2, 0, 1], answers: {}, revealed: false, bonus: false };
  const ans = [2, 0, 1].indexOf(QUIZZES[0].answer); // 画面での せいかい
  act(ps[0], { type: 'answer', choice: ans });
  assert.equal(room.card.revealed, false);
  act(ps[1], { type: 'answer', choice: (ans + 1) % 3 });
  assert.equal(room.card.revealed, true);
  assert.equal(room.card.bonus, true);
  assert.equal(room.players[0].pos, 2);
  assert.equal(room.players[0].correct, 1);
  assert.equal(room.players[1].correct, 0);
  // こたえは reveal までは かくされる
  const pub = game.publicState(room);
  assert.equal(pub.card.answer, ans);
});

test('quiz choices are shuffled so the answer is not always A', () => {
  const { room, ps, act } = setup(1);
  act(ps[0], { type: 'start' });
  const positions = new Set();
  for (let i = 0; i < 200; i++) {
    // スタートに もどして サイコロを ふる。クイズマスに とまった ときだけ しらべる
    Object.assign(room.players[0], { pos: 0, rank: null });
    Object.assign(room, { phase: 'roll', finishCount: 0, card: null });
    act(ps[0], { type: 'roll' });
    if (room.card && room.card.type === 'quiz') {
      const shown = game.publicState(room).card.choices;
      assert.deepEqual([...shown].sort(), [...QUIZZES[room.card.idx].choices].sort());
      act(ps[0], { type: 'reveal' });
      positions.add(game.publicState(room).card.answer);
    }
  }
  assert.ok(positions.size > 1, 'answer position should vary');
});

test('answer is hidden before reveal', () => {
  const { room, ps } = setup(1);
  room.phase = 'card';
  room.order = [ps[0].id];
  room.card = { type: 'quiz', playerId: ps[0].id, idx: 0, answers: {}, revealed: false, bonus: false };
  const pub = game.publicState(room);
  assert.equal(pub.card.answer, undefined);
  assert.equal(pub.card.explain, undefined);
  assert.ok(!JSON.stringify(pub).includes(ps[0].token), 'token must never be public');
});

test('talk reactions give hearts once per stamp', () => {
  const { room, ps, act } = setup(3);
  act(ps[0], { type: 'start' });
  room.phase = 'card';
  room.card = { type: 'talk', playerId: ps[0].id, idx: 0, reactions: [], shared: false };
  act(ps[1], { type: 'react', stamp: '👍' });
  act(ps[1], { type: 'react', stamp: '👍' }); // 2回目は むし
  act(ps[1], { type: 'react', stamp: '😊' });
  act(ps[2], { type: 'react', stamp: '👍' });
  assert.throws(() => act(ps[0], { type: 'react', stamp: '👍' }), game.GameError);
  assert.equal(room.players[0].hearts, 3);
  assert.equal(room.players[1].hearts, 1);
  assert.equal(room.players[2].hearts, 1);
  act(ps[2], { type: 'next' }); // だれでも すすめられる
  assert.equal(room.players[0].hearts, 4); // はなした ❤
  assert.equal(room.phase, 'roll');
  assert.equal(room.order[room.turn], ps[1].id);
});

test('rest skips a turn', () => {
  const { room, ps, act } = setup(2);
  act(ps[0], { type: 'start' });
  room.players[1].rest = 1;
  room.phase = 'card';
  room.card = { type: 'event', playerId: ps[0].id, key: 'greet', from: 0, to: 1 };
  act(ps[0], { type: 'next' });
  assert.equal(room.order[room.turn], ps[0].id);
  assert.equal(room.players[1].rest, 0);
});

test('offline current player can be skipped by others', () => {
  const { room, ps, online, act } = setup(2);
  act(ps[0], { type: 'start' });
  assert.throws(() => act(ps[1], { type: 'skip' }), game.GameError);
  online.delete(ps[0].id);
  act(ps[1], { type: 'skip' });
  assert.equal(room.order[room.turn], ps[1].id);
});

test('full games always end (both modes, both lengths)', () => {
  for (const length of ['short', 'normal']) {
    for (const endMode of ['first', 'all']) {
      for (let g = 0; g < 30; g++) {
        const { room, ps, act } = setup(4, { length, endMode });
        act(ps[0], { type: 'start' });
        let guard = 0;
        while (room.phase !== 'ended' && guard++ < 2000) playTurn(room, ps, act);
        assert.equal(room.phase, 'ended', `${length}/${endMode} did not end`);
        if (endMode === 'all') assert.ok(room.players.every((p) => p.rank));
        else assert.ok(room.players.some((p) => p.rank === 1));
      }
    }
  }
});

test('restart resets the game, late joiners are added to the order', () => {
  const { room, ps, act } = setup(2, { length: 'short', endMode: 'first' });
  act(ps[0], { type: 'start' });
  const late = game.addPlayer(room, { name: 'Late' });
  assert.ok(room.order.includes(late.id));
  act(ps[0], { type: 'end' });
  assert.equal(room.phase, 'ended');
  act(ps[1], { type: 'restart' });
  assert.equal(room.phase, 'lobby');
  assert.ok(room.players.every((p) => p.pos === 0 && p.hearts === 0));
});

test('rejects strangers and unknown actions', () => {
  const { room, ps, act } = setup(1);
  assert.throws(() => game.act(room, 'nope', { type: 'start' }), game.GameError);
  assert.throws(() => act(ps[0], { type: 'hack' }), game.GameError);
});
