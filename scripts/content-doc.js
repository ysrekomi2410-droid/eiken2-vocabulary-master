'use strict';
// すごろくの 内容を まとめた 資料（docs/CONTENT.md）を つくる
//   node scripts/content-doc.js
const fs = require('fs');
const path = require('path');
const { SQUARES, BOARD, QUIZZES, CATEGORIES } = require('../src/content');

const plain = (s) => String(s || '').replace(/\{([^|{}]+)\|[^{}]+\}/g, '$1');
const TYPE = { start: 'スタート', goal: 'ゴール', quiz: 'クイズマス', normal: 'ふつう（豆知識）', good: 'イベント（いいこと）', bad: 'イベント（ざんねん）', all: 'イベント（みんなで）', talk: 'おはなし' };
const effect = (s) => s.move > 0 ? `${s.move}マス進む` : s.move < 0 ? `${-s.move}マス戻る` : s.rest ? `次のサイコロ ${s.rest}回休み` : s.all ? `全員 ${s.all}マス進む` : s.type === 'quiz' ? '次のクイズで正解すると 2マス進む' : s.type === 'talk' ? '進まない（ホストが話をふる）' : '—';

let md = `# すごろくの内容（マップ・マス・クイズ）

> このファイルは \`node scripts/content-doc.js\` で \`src/content.js\` から自動で作っています。内容を変えるときは \`src/content.js\` を編集してください。

## 進行ルール

| 場面 | ルール |
|---|---|
| 1ラウンドの流れ | ① 全員が同時にサイコロ → ② 全員でクイズ → ③ ホストが答え合わせ |
| サイコロ | 1〜6。止まったマスの効果はすぐ自動で反映（イベントで動いた先のマスの効果は発生しない） |
| クイズに正解 | **1マス進む**（このラウンドでクイズマスに止まった人は **2マス**） |
| クイズに不正解・未回答 | **その場にとどまる**（戻らない） |
| 回答 | 全員が自分の端末で回答。確定すると変更不可。答え合わせまで、誰の画面にも回答内容は出ない（ホストにも「回答済み」だけ） |
| 1回休み | 次のラウンドのサイコロだけ休み。クイズには答えられる |
| ゴール | ちょうどでなくてもゴール。だれかがゴールしたラウンドの答え合わせで終了 |
| 順位 | マスが進んでいる順 → 早くゴールした順 → 正解数 |
| 途中参加 | いちばん後ろの人と同じマスからスタート |
| 時間の目安 | 平均 4〜5ラウンド（シミュレーション）。1ラウンド約3分で **15分前後** |

## マップ（全${BOARD.length}マス：スタート＋${BOARD.length - 2}マス＋ゴール）

| マス | 種類 | 内容 | 効果 |
|---|---|---|---|
`;
BOARD.forEach((k, i) => {
  const s = SQUARES[k];
  md += `| ${i} | ${s.icon} ${TYPE[s.type]} | ${plain(s.text)}${s.sub && s.type !== 'quiz' && !s.move && !s.rest && !s.all ? `<br><small>${plain(s.sub)}</small>` : ''} | ${effect(s)} |\n`;
});
const count = (t) => BOARD.filter((k) => SQUARES[k].type === t).length;
md += `\n内訳：クイズマス ${count('quiz')}・ふつう ${count('normal')}・いいこと ${count('good')}・ざんねん ${count('bad')}・みんなで ${count('all')}・おはなし ${count('talk')}\n`;

md += `\n## クイズ（全${QUIZZES.length}問）\n\n毎ラウンド1問、山札から重ならないように出ます。画面では選択肢の順番が毎回シャッフルされます（下の表は ✅ が正解）。\n`;
for (const [cat, label] of Object.entries(CATEGORIES)) {
  const qs = QUIZZES.filter((q) => q.cat === cat);
  if (!qs.length) continue;
  md += `\n### ${plain(label)}（${qs.length}問）\n`;
  qs.forEach((q, n) => {
    md += `\n**${q.icon} ${plain(q.q)}**\n\n`;
    q.choices.forEach((c, i) => { md += `- ${i === q.answer ? '✅' : '　'} ${plain(c)}\n`; });
    md += `\n- 解説：${plain(q.explain)}\n- なぜ？：${plain(q.why)}\n`;
  });
}
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'CONTENT.md'), md);
console.log('docs/CONTENT.md を つくりました');
