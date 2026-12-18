# すごろくの内容（マップ・マス・クイズ）

> このファイルは `node scripts/content-doc.js` で `src/content.js` から自動で作っています。内容を変えるときは `src/content.js` を編集してください。

## 進行ルール

| 場面 | ルール |
|---|---|
| 1ラウンドの流れ | ① 全員が同時にサイコロ → ② 全員でクイズ → ③ ホストが答え合わせ |
| ラウンドの種類 | 毎ラウンド、クイズの形式が変わる（下の「ラウンドの種類」）。サイコロの時に次の種類が予告される |
| サイコロ | 1〜6。止まったマスの効果はすぐ自動で反映（イベントで動いた先のマスの効果は発生しない） |
| クイズに正解 | **1マス進む**（このラウンドでクイズマスに止まった人は **2マス**） |
| クイズに不正解・未回答 | **その場にとどまる**（戻らない） |
| 回答 | 全員が自分の端末で回答。確定すると変更不可。答え合わせまで、誰の画面にも回答内容は出ない（ホストにも「回答済み」だけ） |
| 1回休み | 次のラウンドのサイコロだけ休み。クイズには答えられる |
| ゴール | ちょうどでなくてもゴール。だれかがゴールしたラウンドの答え合わせで終了 |
| 順位 | マスが進んでいる順 → 早くゴールした順 → 正解数 |
| 途中参加 | いちばん後ろの人と同じマスからスタート |
| 時間の目安 | 平均 4〜5ラウンド（シミュレーション）。1ラウンド約3分で **15分前後** |

## マップ（全35マス：スタート＋33マス＋ゴール）

| マス | 種類 | 内容 | 効果 |
|---|---|---|---|
| 0 | 🏁 スタート | スタート！（Start!） | — |
| 1 | 🗓️ ふつう（豆知識） | ゴミカレンダーを もらって、冷蔵庫に はろう（Get a garbage calendar and put it on your fridge）<br><small>市役所や 市の ホームページで もらえます（You can get one at city hall or on the city website）</small> | — |
| 2 | ❓ クイズマス | クイズマス！（Quiz square!） | 次のクイズで正解すると 2マス進む |
| 3 | 🌿 undefined | なにも おきません（Nothing happens.）<br><small>ひと いき つこう（Take a breath and relax.）</small> | — |
| 4 | 👋 イベント（いいこと） | 近所の 人に あいさつしたら、ゴミの 日を 教えてくれた！（You greeted a neighbor, and they told you the garbage days!） | 2マス進む |
| 5 | ❓ クイズマス | クイズマス！（Quiz square!） | 次のクイズで正解すると 2マス進む |
| 6 | 🐦‍⬛ イベント（ざんねん） | ゴミを 前の 日の 夜に 出したら、カラスに ちらかされた…（You put out garbage the night before, and crows made a mess…） | 1マス戻る |
| 7 | 🌿 undefined | なにも おきません（Nothing happens.）<br><small>ひと いき つこう（Take a breath and relax.）</small> | — |
| 8 | 💬 おはなし | あなたの 国の ゴミの 出しかたは？ 日本と 同じ？ ちがう？（How do you throw away garbage in your country? Same as Japan? Different?）<br><small>みんなに 話してみよう（Tell everyone!）</small> | 進まない（ホストが話をふる） |
| 9 | ❓ クイズマス | クイズマス！（Quiz square!） | 次のクイズで正解すると 2マス進む |
| 10 | 🙋 ふつう（豆知識） | こまったら「すみません、教えてください」と 聞いてみよう（If you need help, ask: "Sumimasen, oshiete kudasai"）<br><small>日本の 人は 聞かれると よろこんで 教えてくれます（Japanese people are usually happy to help）</small> | — |
| 11 | 🌿 undefined | なにも おきません（Nothing happens.）<br><small>ひと いき つこう（Take a breath and relax.）</small> | — |
| 12 | 🎫 イベント（いいこと） | ICカードを 作った！ 電車も バスも らくらく（You got an IC card! Trains and buses are easy now） | 1マス進む |
| 13 | ❓ クイズマス | クイズマス！（Quiz square!） | 次のクイズで正解すると 2マス進む |
| 14 | 🌿 undefined | なにも おきません（Nothing happens.）<br><small>ひと いき つこう（Take a breath and relax.）</small> | — |
| 15 | 🚲 イベント（ざんねん） | 自転車を 駅の 前の 道に とめたら、もっていかれた（撤去）…（You parked your bike on the street by the station, and it was taken away…） | 次のサイコロ 1回休み |
| 16 | 🍙 イベント（みんなで） | みんなで おにぎりを 作った！（Everyone made onigiri (rice balls) together!） | 全員 1マス進む |
| 17 | ❓ クイズマス | クイズマス！（Quiz square!） | 次のクイズで正解すると 2マス進む |
| 18 | 🌿 undefined | なにも おきません（Nothing happens.）<br><small>ひと いき つこう（Take a breath and relax.）</small> | — |
| 19 | 🏪 ふつう（豆知識） | コンビニでは、電気や 水道の お金も はらえる（You can pay electricity and water bills at a convenience store）<br><small>送られてきた 紙を レジに 出すだけ（Just bring the bill to the register）</small> | — |
| 20 | 💬 おはなし | 日本の 電車や バスで びっくりした ことは？（What surprised you on Japanese trains or buses?）<br><small>みんなに 話してみよう（Tell everyone!）</small> | 進まない（ホストが話をふる） |
| 21 | 🌿 undefined | なにも おきません（Nothing happens.）<br><small>ひと いき つこう（Take a breath and relax.）</small> | — |
| 22 | 🔊 イベント（ざんねん） | 夜 おそく 部屋で 大きな 音を 出して、注意された…（You were loud in your room late at night and got a complaint…） | 1マス戻る |
| 23 | ❓ クイズマス | クイズマス！（Quiz square!） | 次のクイズで正解すると 2マス進む |
| 24 | 🏛️ イベント（いいこと） | 市役所で 住所の 届けを 出した！（You registered your address at city hall!） | 1マス進む |
| 25 | 🌿 undefined | なにも おきません（Nothing happens.）<br><small>ひと いき つこう（Take a breath and relax.）</small> | — |
| 26 | ❓ クイズマス | クイズマス！（Quiz square!） | 次のクイズで正解すると 2マス進む |
| 27 | 🚌 イベント（ざんねん） | バスで ボタンを おさなかったので、おりたい バス停を すぎてしまった…（You didn't press the stop button, and the bus passed your stop…） | 1マス戻る |
| 28 | 🌿 undefined | なにも おきません（Nothing happens.）<br><small>ひと いき つこう（Take a breath and relax.）</small> | — |
| 29 | 🌐 ふつう（豆知識） | 市役所や 国際交流協会には、外国語の 相談窓口が あることも（City halls and international centers often have help desks in other languages）<br><small>ビザ・仕事・病院の ことも 相談できます（You can ask about visas, work, and hospitals）</small> | — |
| 30 | ❓ クイズマス | クイズマス！（Quiz square!） | 次のクイズで正解すると 2マス進む |
| 31 | 🌿 undefined | なにも おきません（Nothing happens.）<br><small>ひと いき つこう（Take a breath and relax.）</small> | — |
| 32 | 🤝 イベント（いいこと） | わからない ルールを 日本人の 友だちに 聞いた！（You asked a Japanese friend about a rule you didn't know!） | 1マス進む |
| 33 | 🌿 undefined | なにも おきません（Nothing happens.）<br><small>ひと いき つこう（Take a breath and relax.）</small> | — |
| 34 | 🏆 ゴール | ゴール！ おめでとう！（Goal! Congratulations!） | — |

内訳：クイズマス 8・ふつう 4・いいこと 4・ざんねん 4・みんなで 1・おはなし 2

## ラウンドの種類

| 形式 | 内容 |
|---|---|
| ❓ 3択クイズ（3-choice quiz） | 3つから えらぼう（Pick 1 of 3） |
| ⭕❌ ○×クイズ（True or false） | ⭕か ❌か すばやく！（Yes or no — be quick!） |
| 🙅 ダメなのは どれ？（Which is NOT OK?） | やっては いけない ことを えらぼう（Pick the thing you must not do） |
| 📊 みんなに アンケート（Survey） | せいかいは なし！ こたえた 人は みんな +1（No right answer! Everyone who answers +1） |

| 特別ルール | 内容 |
|---|---|
| ⚡ スピード（Speed） | せいかいした 人の うち、はやい 3人は さらに +1（The 3 fastest correct players get +1 more） |
| ⭐ ボーナス（Bonus） | せいかいすると すすむ マスが 2倍（Correct answers move 2× squares） |

- 1ラウンド目は必ず「3択クイズ」（特別ルールなし）
- 同じ形式は2ラウンド続けて出ない。アンケートは1ゲーム1回まで。特別ルールも2回続かない
- アンケートは正解なし：答えた人は全員 +1（クイズマスのボーナスなし）

## 3択クイズ（全26問）

毎ラウンド1問、山札から重ならないように出ます。画面では選択肢の順番が毎回シャッフルされます（下の表は ✅ が正解）。

### 🗑️ ゴミ（Garbage）（5問）

**🍌 料理で 出た 生ゴミ（野菜の かわ など）は、多くの 地域で 何ゴミ？（In many areas, what kind of garbage is kitchen waste (like vegetable peels)?）**

- ✅ 燃えるゴミ（Burnable）
- 　 資源ゴミ（リサイクル）（Recyclable）
- 　 粗大ゴミ（Oversized）

- 解説：多くの 地域では「燃えるゴミ」です。水を よく きってから 出します。（In many areas it is "burnable". Drain the water well first.）
- なぜ？：日本は ゴミを 燃やして 処理する ことが 多いからです。水が 少ないと よく 燃えて、においも へります。（Japan burns a lot of its garbage. Less water means it burns better and smells less.）

**⏰ ゴミは いつ 出す？（When do you put out garbage?）**

- ✅ きめられた 日の 朝（On the set day, in the morning）
- 　 前の 日の 夜（The night before）
- 　 いつでも いい（Any time）

- 解説：地域で きめられた 日の 朝（多くは 8時まで）に 出します。（Put it out on your area's set day, in the morning (usually by 8 a.m.).）
- なぜ？：夜に 出すと、カラスや ネコが ゴミを ちらかすからです。集める 日が きまっているので、ほかの 日に 出すと ずっと のこります。（At night, crows and cats make a mess. Pickup days are fixed, so garbage left on other days just stays there.）

**🧴 ペットボトルを 出す とき、どうする？（How do you put out PET bottles?）**

- ✅ キャップと ラベルを とって、中を かるく あらう（Remove the cap and label, rinse lightly）
- 　 そのまま 出す（Put them out as they are）
- 　 中に 水を 入れて 出す（Fill them with water）

- 解説：キャップと ラベルは はずして（多くは プラスチックへ）、ボトルは あらって つぶします。（Take off the cap and label (often they go with plastics). Rinse and crush the bottle.）
- なぜ？：ボトルと キャップは ちがう 材料です。わけると、あたらしい ボトルや 服に リサイクル できます。（The bottle and cap are different materials. Separated, they can be recycled into new bottles or clothes.）

**🛋️ ソファや ベッドなど 大きい ものを すてたい。どうする？（You want to throw away a sofa or bed. What do you do?）**

- ✅ 市役所などに 申しこむ（粗大ゴミ）（Apply to the city (oversized garbage)）
- 　 ゴミおきばに おいておく（Leave it at the garbage spot）
- 　 夜に 公園に おく（Leave it in a park at night）

- 解説：「粗大ゴミ」として 電話や インターネットで 申しこみます。お金（シール代）が かかる ことが 多いです。（Apply by phone or online for "oversized garbage" (sodai gomi). There is often a fee (a sticker).）
- なぜ？：ふつうの ゴミの 車では 運べないからです。かってに おくと「不法投棄」に なり、罰金の ことも あります。（Normal garbage trucks can't carry it. Leaving it anywhere is illegal dumping, and you may be fined.）

**🏷️ じぶんの ゴミ袋に「回収できません」の シールが はられて、のこっていた。どうする？（Your garbage bag was left with a "cannot collect" sticker. What do you do?）**

- ✅ もちかえって、分別を なおして、つぎの 日に 出す（Take it back, sort it again, put it out next time）
- 　 そのまま にしておく（Leave it there）
- 　 となりの 家の 前に おく（Put it in front of the next house）

- 解説：シールは「分別や 出す 日が ちがいます」という しるしです。もちかえって 出しなおします。（The sticker means the sorting or day was wrong. Take it back and put it out again correctly.）
- なぜ？：のこった ゴミは、ほかの 住民が かたづける ことに なります。ルールを まもると、近所の 人と いい 関係で いられます。（Otherwise, other residents have to clean it up. Following the rules keeps good relations with neighbors.）

### 🚃 電車・バス（Trains & buses）（5問）

**📵 電車の 中で スマホは どうする？（What do you do with your phone on a train?）**

- ✅ マナーモードに して、電話で 話さない（Silent mode, no phone calls）
- 　 大きな 声で 電話する（Talk loudly on the phone）
- 　 スピーカーで 動画を 見る（Watch videos with sound）

- 解説：日本の 電車では、電話で 話さない ことが マナーです。メッセージは OK。（On Japanese trains, people don't talk on the phone. Messages are OK.）
- なぜ？：電車の 中は せまく、静かに すごしたい 人が 多いからです。日本では「まわりに めいわくを かけない」ことが 大切に されています。（Trains are crowded and many people want quiet. In Japan, not bothering others is very important.）

**💺 電車の「優先席」。正しいのは どれ？（Priority seats on the train. Which is correct?）**

- ✅ お年寄りや 体の 不自由な 人が いたら、せきを ゆずる（Give your seat to elderly or disabled people）
- 　 荷物を おく 場所（A place for luggage）
- 　 若い 人だけが すわれる（Only for young people）

- 解説：あいていれば すわっても いいですが、ひつような 人が 来たら ゆずります。（You can sit if it's empty, but give it up when someone needs it.）
- なぜ？：お年寄り・おなかに 赤ちゃんが いる 人・けがを している 人は、たつのが たいへんだからです。マークを 見て みましょう。（Standing is hard for elderly, pregnant, or injured people. Look for the signs.）

**🚉 駅で 電車に のる とき、どうする？（How do you get on a train at the station?）**

- ✅ ならんで まって、おりる 人が さき（Line up, let people get off first）
- 　 ドアが あいたら すぐ のる（Get on as soon as the door opens）
- 　 ドアの まんなかで まつ（Wait in the middle of the door）

- 解説：ホームの 線に そって ならび、おりる 人が おりてから のります。（Line up along the marks on the platform and get on after people get off.）
- なぜ？：さきに おりると、のる 人も おりる 人も はやく、ぶつからずに 安全に うごけるからです。（Getting off first lets everyone move quickly and safely without bumping.）

**🔔 バスで、つぎの バス停で おりたい。どうする？（You want to get off at the next bus stop. What do you do?）**

- ✅ 「とまります」の ボタンを おす（Press the "stop" button）
- 　 何も しなくて いい（Nothing）
- 　 大きな 声で うんてんしゅを よぶ（Shout to the driver）

- 解説：アナウンスで つぎの バス停の 名前を きいたら、ボタンを おします。（When you hear the next stop announced, press the button.）
- なぜ？：おりる 人も まっている 人も いないと、バスは とまらずに すすむ ことが あるからです。（If nobody gets off or waits, the bus may not stop.）

**💳 駅の 改札で、ICカードの お金（残高）が たりなかった。どうする？（At the ticket gate, your IC card doesn't have enough money. What do you do?）**

- ✅ 精算機で チャージ（お金を 入れる）する（Charge it at the fare machine）
- 　 改札を とびこえる（Jump over the gate）
- 　 ほかの 人の うしろに ついて 通る（Follow someone through）

- 解説：改札の ちかくの「精算機」で チャージします。わからない ときは 駅員さんに 聞きましょう。（Charge it at the fare adjustment machine near the gate. Ask station staff if you're not sure.）
- なぜ？：電車は のった きょりで ねだんが きまるからです。はらわずに のると、たかい お金を はらう ことに なります。（Fares depend on distance. Riding without paying can mean a big penalty.）

### 🚲 道路・自転車（Roads & bikes）（5問）

**🚲 自転車は、基本的に どこを はしる？（Where do bicycles usually ride?）**

- ✅ 車道の 左側（Left side of the road）
- 　 車道の 右側（Right side of the road）
- 　 歩道の まんなか（Middle of the sidewalk）

- 解説：日本では 自転車は「車の なかま」。車道の 左側を はしります（「自転車OK」の 歩道は ゆっくり）。（In Japan, bikes count as vehicles. Ride on the left side of the road (slowly on "bikes OK" sidewalks).）
- なぜ？：歩く 人、とくに 子どもや お年寄りを まもるためです。日本は 車も 左側通行なので、国に よっては 反対です。（This protects walkers, especially children and the elderly. Cars also drive on the left in Japan.）

**☔ 雨の 日に 自転車に のる。正しいのは？（Riding a bike on a rainy day. Which is correct?）**

- ✅ レインコート（カッパ）を 着る（Wear a raincoat）
- 　 かさを さして のる（Hold an umbrella）
- 　 スマホを 見ながら のる（Look at your phone）

- 解説：かさを さしながら・スマホを 見ながらの うんてんは 禁止です。罰金に なる ことも あります。（Riding with an umbrella or phone in your hand is banned. You may be fined.）
- なぜ？：かた手の うんてんは ブレーキが おくれて、とても あぶないからです。2026年4月からは「青切符」で 反則金も はじまりました。（One-hand riding makes braking slow and very dangerous. Since April 2026, "blue tickets" (fines) have started.）

**🅿️ 自転車は どこに とめる？（Where do you park your bike?）**

- ✅ 駐輪場（Bicycle parking）
- 　 駅の 前の 道（Street by the station）
- 　 お店の 入口の 前（In front of a shop entrance）

- 解説：きめられた 駐輪場に とめます（お金が かかる ことも あります）。（Use bicycle parking (sometimes there's a fee).）
- なぜ？：道に とめると、歩く 人や 車いすの 人の じゃまに なるからです。撤去されると、とりに いくのに お金が かかります。（Bikes on the street block walkers and wheelchairs. If removed, you pay to get yours back.）

**📝 自転車を 買った。しなければ いけない ことは？（You bought a bike. What must you do?）**

- ✅ 「防犯登録」を する（Register it (bōhan tōroku)）
- 　 市役所に 写真を おくる（Send a photo to city hall）
- 　 何も しなくて いい（Nothing）

- 解説：自転車を 買った お店で、防犯登録が できます（数百円）。法律で きまっています。（You can register it at the bike shop (a few hundred yen). It is required by law.）
- なぜ？：ぬすまれた とき、持ち主が わかって もどってくる ためです。警察に「だれの 自転車？」と 聞かれた ときも 安心です。（If stolen, the owner can be found. It also helps when police ask whose bike it is.）

**🚦 歩行者の 信号が 赤。でも 車は 来ていない。どうする？（The walk signal is red, but no cars are coming. What do you do?）**

- ✅ 青に なるまで まつ（Wait for green）
- 　 はしって わたる（Run across）
- 　 車が いなければ わたる（Cross if no cars）

- 解説：車が いなくても、青に なるまで まちます。（Wait for green even with no cars.）
- なぜ？：見えない ところから 車が 来る ことが あるからです。子どもが まねを しないように、おとなも まもっています。（Cars can come from places you can't see. Adults also set an example for children.）

### 🏠 近所・アパート（Neighbors & apartments）（3問）

**🌙 アパートで、夜 おそく（22時すぎ）に 気を つける ことは？（In an apartment, what should you be careful about late at night (after 10 p.m.)?）**

- ✅ 大きな 音を 出さない（Don't make loud noise）
- 　 せんたくきや そうじきを つかう（Use the washing machine or vacuum）
- 　 友だちを よんで パーティー（Have a party with friends）

- 解説：夜は テレビや 音楽の 音を 小さくし、せんたくきや そうじきは 昼に つかいます。（Keep TV and music quiet at night. Use the washer and vacuum in the daytime.）
- なぜ？：日本の アパートは かべや ゆかが うすく、音が となりや 下の 部屋に ひびきやすいからです。（Japanese apartment walls and floors are thin, so sound travels to the neighbors.）

**🙇 アパートに 引っこして きた。近所の 人に 会ったら？（You just moved into an apartment. You meet a neighbor. What do you say?）**

- ✅ 「はじめまして。〇〇号室の △△です」と あいさつ（"Nice to meet you. I'm ○○ in room △△."）
- 　 何も いわない（Nothing）
- 　 目を そらす（Look away）

- 解説：かんたんな あいさつで OK。名前と 部屋を いうと おぼえて もらえます。（A simple greeting is fine. Tell them your name and room.）
- なぜ？：顔を 知っていると、地震など こまった ときに 助け合えるからです。ゴミの ルールなども 教えて もらいやすく なります。（Neighbors who know you can help each other in disasters. They can also tell you the garbage rules.）

**🚪 アパートの ろうか（みんなが つかう 場所）に、自転車や 荷物を おいても いい？（Can you leave your bike or things in the shared hallway?）**

- ✅ おかない（No）
- 　 じぶんの 部屋の 前なら OK（OK in front of my room）
- 　 夜だけなら OK（OK only at night）

- 解説：ろうかや かいだん、ベランダの 非常口の 前には ものを おきません。（Don't leave things in hallways, stairs, or in front of balcony emergency exits.）
- なぜ？：火事や 地震の とき、みんなが にげる 道に なるからです。（These are escape routes in a fire or earthquake.）

### 🏛️ 公共の 場所（Public places）（3問）

**🏠 引っこしを した。市役所に 住所の 届けを 出すのは いつまで？（You moved. When must you register your new address at city hall?）**

- ✅ 14日以内（Within 14 days）
- 　 1年以内（Within 1 year）
- 　 出さなくて いい（Not needed）

- 解説：新しい 住所に 住みはじめてから 14日以内に、在留カードを もって 届けます。（Register within 14 days of moving in, with your residence card.）
- なぜ？：住所が 登録されると、健康保険や 子どもの 学校などの サービスが うけられます。おくれると 罰金の ことも あります。（Once registered, you can use health insurance, schools, and other services. Late registration may mean a fine.）

**♨️ おんせんや せんとう（みんなの おふろ）に 入る 前に する ことは？（What do you do before getting into an onsen or sento (public bath)?）**

- ✅ 体を あらう（Wash your body）
- 　 タオルを おゆに 入れる（Put your towel in the water）
- 　 水着を 着る（Wear a swimsuit）

- 解説：さきに 体を あらってから、おゆに 入ります。タオルは おゆに 入れません。水着も 着ません。（Wash your body first. Don't put towels in the water. No swimsuits.）
- なぜ？：たくさんの 人が 同じ おゆを つかうので、おゆを きれいに たもつ ためです。（Many people share the same water, so it must stay clean.）

**🏥 病院に いく とき、かならず もっていく ものは？（What must you bring to a hospital?）**

- ✅ 保険証（マイナンバーカード など）（Health insurance card (e.g. My Number card)）
- 　 パスポートだけ（Only a passport）
- 　 何も いらない（Nothing）

- 解説：健康保険の 資格が わかる もの（マイナ保険証や 資格確認書）を 見せます。（Show proof of health insurance (My Number insurance card or certificate).）
- なぜ？：保険が つかえると、病院で はらう お金が 多くの 場合 3わり（30%）に なるからです。（With insurance, you usually pay only 30% of the cost.）

### 🛒 買い物（Shopping）（3問）

**🛍️ スーパーで「袋は いりますか？」と 聞かれた。袋は どうなる？（At the supermarket: "Do you need a bag?" What about bags?）**

- ✅ ほしい ときは お金を はらう（3〜5円くらい）（They cost money (about 3–5 yen)）
- 　 いつも ただ（無料）（Always free）
- 　 もらっては いけない（Not allowed）

- 解説：レジ袋は 有料です。じぶんの エコバッグを もっていくと べんりです。（Plastic bags cost money. Bring your own eco bag.）
- なぜ？：プラスチックの ゴミを へらして、海や 自然を まもる ためです（2020年から）。（This reduces plastic waste and protects the sea and nature (since 2020).）

**💴 レストランで ごはんを 食べた。チップは？（You ate at a restaurant. What about tips?）**

- ✅ いらない（No tip）
- 　 10%はらう（10%）
- 　 20%はらう（20%）

- 解説：日本では チップを はらう 習慣は ありません。「ごちそうさまでした」と いうと よろこばれます。（Japan has no tipping. Saying "Gochisōsama deshita" (thank you for the meal) makes staff happy.）
- なぜ？：ねだんに サービスの お金も ふくまれて いるからです。チップを わたすと こまる 店員さんも います。（Service is included in the price. Some staff may be confused by a tip.）

**🏷️ ねふだに「税込」と 書いてある。意味は？（A price tag says "税込 (zeikomi)". What does it mean?）**

- ✅ 税金が ふくまれた ねだん（Tax included）
- 　 税金が ない ねだん（No tax）
- 　 セールの ねだん（Sale price）

- 解説：「税込」は 消費税（多くは 10%、食べものは 8%）が ふくまれた ねだん。レジで はらう お金です。（"Zeikomi" means consumption tax is included (usually 10%, food 8%). This is what you pay.）
- なぜ？：「税抜」の ねだんだけ 見ると、レジで「あれ？ たかい！」と なるからです。ねふだを よく 見ましょう。（If you only look at the "zeinuki" (tax-free) price, it will seem expensive at the register.）

### 🆘 もしもの とき（Emergencies）（2問）

**🚑 急な けがや 病気、火事の とき、よぶ 電話番号は？（What number do you call for sudden injury, illness, or fire?）**

- ✅ 119
- 　 110
- 　 117

- 解説：119は 救急車と 消防車。110は 警察（事故・どろぼう）です。お金は かかりません。（119 is ambulance and fire. 110 is police (accidents, theft). Calls are free.）
- なぜ？：国に よって 番号が ちがうからです。日本の 番号を おぼえておくと、すぐに 助けを よべます。（Numbers differ by country. Knowing Japan's numbers helps you get help fast.）

**🌏 部屋に いる ときに 大きな 地震！ まず する ことは？（A big earthquake while you're in your room! What do you do first?）**

- ✅ つくえの 下に 入って 頭を まもる（Get under a table and protect your head）
- 　 すぐ 外に はしって でる（Run outside right away）
- 　 エレベーターに のる（Take the elevator）

- 解説：ゆれている ときは 頭を まもります。ゆれが とまってから、火を けして、ドアを あけます。（Protect your head while it shakes. After it stops, turn off fire and open the door.）
- なぜ？：ゆれている ときに うごくと、おちてくる ものや われた ガラスで けがを するからです。エレベーターは とまって とじこめられる ことが あります。（Moving during shaking can hurt you with falling things or broken glass. Elevators can stop and trap you.）

## ○×クイズ（全12問）

- 🚭 道を 歩きながら タバコを すっても いい。（It's OK to smoke while walking on the street.） → **❌**　多くの 市で「路上喫煙」は 禁止です。きめられた 喫煙所で すいます。（Many cities ban smoking on the street. Use smoking areas.）（なぜ？ タバコの 火は、子どもの 顔の 高さに あるからです。けむりや すいがらの ポイすても へらせます。（A cigarette is at a child's face height. It also reduces smoke and littered butts.））
- 🍱 コンビニで「あたためますか？」と 聞かれた。あたためても お金は かからない。（At a convenience store: "Shall I heat it up?" Heating is free.） → **⭕**　お弁当を あたためるのは 無料の サービスです。「はい、おねがいします」で OK。（Heating your bento is a free service. "Hai, onegai shimasu" is fine.）（なぜ？ 日本の コンビニは、一人ぐらしの 人が すぐ 食べられるように サービスが たくさん あります。（Japanese convenience stores offer many services for people living alone.））
- 🏪 家の ゴミを コンビニの ゴミばこに すてても いい。（You can throw home garbage into convenience store trash cans.） → **❌**　コンビニの ゴミばこは、そこで 買った ものの ゴミ用です。家の ゴミは 地域の ゴミおきばへ。（Those bins are for things bought at the store. Home garbage goes to your local garbage spot.）（なぜ？ お店の ゴミは お店が お金を はらって 処理しているからです。（Stores pay to process their own garbage.））
- 🚅 新幹線の 中で お弁当を 食べても いい。（You can eat a bento on the shinkansen.） → **⭕**　新幹線や 特急は 食べても OK。でも ふつうの 電車（とくに こんでいる とき）は ひかえる 人が 多いです。（OK on the shinkansen and limited express trains. Many people avoid it on regular, crowded trains.）（なぜ？ 長い 時間 のる 電車と、こんでいて ちかい 距離の 電車で マナーが ちがうからです。（Manners differ between long-distance trains and short, crowded ones.））
- 🚲 大人どうしで、自転車に 2人のり しても いい。（Two adults can ride one bicycle together.） → **❌**　大人の 2人のりは 禁止です（小さい 子どもを 専用の いすに のせるのは OK）。（Two adults on one bike is banned (a small child in a special seat is OK).）（なぜ？ バランスが わるく なり、ブレーキも きかなくて とても あぶないからです。（Balance is bad and brakes don't work well — very dangerous.））
- 🍺 日本では、20歳に なるまで お酒を 飲めない。（In Japan, you can't drink alcohol until age 20.） → **⭕**　日本では お酒と タバコは 20歳から。お店で 年を 聞かれる ことも あります。（In Japan, alcohol and smoking start at 20. Shops may ask your age.）（なぜ？ 体が 大人に なる 前は、お酒の えいきょうが 大きいからです。国に よって 年れいが ちがいます。（Alcohol affects young bodies more. The age is different in each country.））
- 🚑 救急車を よぶと、お金が かかる。（Calling an ambulance costs money.） → **❌**　救急車は 無料です（病院の お金は べつ）。本当に 急ぐ ときに よびます。（Ambulances are free (hospital costs are separate). Call only in real emergencies.）（なぜ？ だれでも すぐ 助けて もらえる ためです。まよう ときは「#7119」で 相談できる 地域も あります。（Anyone can get help quickly. Some areas have #7119 for advice if you're not sure.））
- 🌳 公園には ゴミばこが ない ことが 多い。ゴミは もちかえる。（Parks often have no trash cans. Take your garbage home.） → **⭕**　日本の 公園や 道には ゴミばこが 少ないです。ふくろを もって 出かけると べんり。（Japanese parks and streets have few trash cans. Carry a bag.）（なぜ？ ゴミばこが あると、家の ゴミを すてる 人が いたり、カラスが ちらかしたり するからです。（With trash cans, people throw home garbage there and crows make a mess.））
- 🚌 バスは、前から のる 地域と、うしろから のる 地域が ある。（In some areas you get on the bus at the front, in others at the back.） → **⭕**　先に お金を はらう バスは 前から、おりる ときに はらう バスは うしろ（まんなか）から のります。（Pay-first buses: get on at the front. Pay-when-leaving buses: get on at the back or middle.）（なぜ？ お金の はらいかたが 地域や バス会社で ちがうからです。まわりの 人を 見て まねしましょう。（Payment differs by area and bus company. Watch others and copy them.））
- 🏷️ 日本の お店では、ねだんを 交渉する（まけてもらう）のが ふつう。（In Japanese shops, it's normal to bargain on prices.） → **❌**　スーパーや コンビニでは、ねだんは きまっています。交渉は ふつう しません。（Prices are fixed at supermarkets and convenience stores. People don't bargain.）（なぜ？ だれでも 同じ ねだんで 買えるように、ねだんが 表示されているからです。（Prices are shown so everyone pays the same.））
- 🐶 アパートでは、いつでも じゆうに ペットを かえる。（In apartments, you can always keep pets freely.） → **❌**　多くの アパートは ペット禁止か、大家さんの OKが ひつようです。契約書を 見ましょう。（Many apartments ban pets or need the landlord's OK. Check your contract.）（なぜ？ 音・におい・アレルギーで、ほかの 住民が こまる ことが あるからです。（Noise, smells, and allergies can trouble other residents.））
- ♻️ ゴミの 分けかたは、日本の どこでも 同じ。（Garbage sorting is the same everywhere in Japan.） → **❌**　市や 町に よって ちがいます。引っこしたら、その 町の ゴミの ルールを たしかめます。（It differs by city and town. When you move, check the local rules.）（なぜ？ ゴミを 処理する 工場や リサイクルの しかたが、町ごとに ちがうからです。（Each town has different facilities and recycling methods.））

## ダメなのはどれ？（全10問）

🙅 がやってはいけないこと（正解）。

**🚃 電車の 中で、ダメなのは どれ？（On the train, which is NOT OK?）**

- 🙅 大きな 声で 電話する（Talking loudly on the phone）
- 　 本を 読む（Reading a book）
- 　 イヤホンで 小さく 音楽を きく（Quiet music with earphones）

- 解説：電話は 電車を おりてから。急ぐ ときは メッセージで。（Make calls after you get off. Use messages if urgent.）
- なぜ？：せまい 中で 声が ひびき、まわりの 人が ゆっくり できないからです。（Voices carry in small spaces, and others can't relax.）

**🗑️ ゴミ出しで、ダメなのは どれ？（Putting out garbage, which is NOT OK?）**

- 🙅 ちがう しゅるいの ゴミを まぜて 出す（Mixing different kinds of garbage）
- 　 ゴミカレンダーを 見て 出す（Checking the garbage calendar）
- 　 わからない とき 近所の 人に 聞く（Asking a neighbor when unsure）

- 解説：まぜると 回収されず、のこされて しまいます。（Mixed garbage won't be collected and is left behind.）
- なぜ？：しゅるいで 処理の しかたが ちがい、まざると リサイクル できないからです。（Each type is processed differently; mixed garbage can't be recycled.）

**🏢 アパートの ベランダで、ダメなのは どれ？（On an apartment balcony, which is NOT OK?）**

- 🙅 下の 階に 水や タバコの はいを おとす（Dropping water or cigarette ash below）
- 　 せんたくものを ほす（Drying laundry）
- 　 植木ばちを おく（Keeping plant pots）

- 解説：下の 人の せんたくものや ベランダを よごして しまいます。（It dirties the laundry and balcony of people below.）
- なぜ？：アパートは 上と 下が つながっていて、下の 階に すむ 人の めいわくに なるからです。（Floors are connected, so it bothers the people below.）

**🚲 自転車で、ダメなのは どれ？（On a bicycle, which is NOT OK?）**

- 🙅 お酒を 飲んで のる（Riding after drinking alcohol）
- 　 ヘルメットを かぶる（Wearing a helmet）
- 　 夜は ライトを つける（Using a light at night）

- 解説：お酒を 飲んだら 自転車も 運転できません。ヘルメットは みんな かぶる ように いわれています。（After drinking, you can't ride a bike either. Everyone is asked to wear a helmet.）
- なぜ？：自転車も「車の なかま」で、事故を おこすと 人を けがさせる ことが あるからです。（Bikes are vehicles too, and accidents can hurt people.）

**♨️ おんせんで、ダメなのは どれ？（At an onsen, which is NOT OK?）**

- 🙅 タオルを おゆに 入れる（Putting your towel in the water）
- 　 入る 前に おゆを かける（Pouring water on yourself before entering）
- 　 長い かみを むすぶ（Tying up long hair）

- 解説：タオルは おゆに 入れず、頭の 上や そとに おきます。（Keep your towel out of the water — on your head or outside.）
- なぜ？：みんなが 入る おゆを きれいに たもつ ためです。（To keep the shared water clean.）

**🛒 スーパーで、ダメなのは どれ？（At the supermarket, which is NOT OK?）**

- 🙅 お金を はらう 前に お店の 中で 食べる（Eating in the store before paying）
- 　 レジに ならぶ（Lining up at the register）
- 　 エコバッグを つかう（Using an eco bag）

- 解説：お金を はらう 前に 食べるのは ダメです。食べものは レジの あとで。（Don't eat before paying. Eat after the register.）
- なぜ？：お店の ものは、はらうまで お店の ものだからです。（Items belong to the store until you pay.）

**🏥 病院の まちあいしつで、ダメなのは どれ？（In a hospital waiting room, which is NOT OK?）**

- 🙅 大きな 声で 電話する（Talking loudly on the phone）
- 　 保険証を 出す（Showing your insurance card）
- 　 名前を よばれるまで まつ（Waiting until your name is called）

- 解説：電話は そとで。病院では 静かに まちます。（Make calls outside. Wait quietly in hospitals.）
- なぜ？：具合の わるい 人が 休んでいるからです。（Sick people are resting there.）

**🚌 バスで、ダメなのは どれ？（On a bus, which is NOT OK?）**

- 🙅 バスが とまる 前に せきを たって 歩く（Walking before the bus stops）
- 　 ICカードを タッチする（Touching your IC card）
- 　 おりる ボタンを おす（Pressing the stop button）

- 解説：バスが しっかり とまってから せきを たちます。（Stand up after the bus fully stops.）
- なぜ？：急に ブレーキが かかると、ころんで けがを するからです。（Sudden braking can make you fall and get hurt.）

**🎆 公園で、ダメなのは どれ？（多くの 公園で）（In a park, which is NOT OK? (in many parks)）**

- 🙅 かってに バーベキューや 花火を する（BBQ or fireworks without permission）
- 　 ベンチで やすむ（Resting on a bench）
- 　 ゴミを もちかえる（Taking garbage home）

- 解説：多くの 公園で、火を つかう ことは 禁止か、きょかが ひつようです。（In many parks, using fire is banned or needs permission.）
- なぜ？：火事や やけどの きけんが あり、けむりで 近所の 人が こまるからです。（Risk of fire and burns, and smoke bothers neighbors.）

**🏚️ 大きな 地震の あと、ダメなのは どれ？（After a big earthquake, which is NOT OK?）**

- 🙅 エレベーターで にげる（Using the elevator to escape）
- 　 頭を まもって 外に 出る（Protecting your head and going outside）
- 　 避難所へ 歩いて いく（Walking to the evacuation center）

- 解説：地震の あとは かいだんを つかいます。（Use the stairs after an earthquake.）
- なぜ？：エレベーターが とまって、中に とじこめられる ことが あるからです。（Elevators can stop and trap you inside.）

## アンケート（全8問・正解なし）

- 🌍 あなたの 国の ゴミの 分別は？（How is garbage sorting in your country?）（日本より こまかい（More detailed than Japan） / 日本と 同じくらい（About the same） / 日本より 少ない・ない（Less or none））<br>💬 ちがう こたえの 人に、どんな ふうか 聞いてみよう！（Ask someone with a different answer how it works!）
- 📱 あなたの 国では、電車や バスの 中で 電話する？（In your country, do people talk on the phone on trains or buses?）（ふつうに する（Yes, normally） / ときどき（Sometimes） / しない（No））<br>💬 日本に 来て、どう 感じた？（How did you feel when you came to Japan?）
- 💴 あなたの 国では、レストランで チップを はらう？（In your country, do you tip at restaurants?）（はらう（Yes） / ときどき（Sometimes） / はらわない（No））<br>💬 チップは いくらくらい？ 日本の サービスは どう？（How much? How is service in Japan?）
- 👟 あなたの 国では、家の 中で くつを ぬぐ？（In your country, do you take off shoes at home?）（ぬぐ（Yes） / 家に よる（Depends on the home） / ぬがない（No））<br>💬 スリッパは つかう？ トイレの スリッパは？（Do you use slippers? Toilet slippers?）
- 🤔 日本の ルールで、いちばん むずかしいのは？（Which Japanese rule is hardest?）（ゴミの 分別（Garbage sorting） / 電車・バスの マナー（Train & bus manners） / 近所づきあい（Getting along with neighbors））<br>💬 どこが むずかしい？ 日本人の 人に コツを 聞いてみよう（What is hard? Ask Japanese people for tips!）
- 🚶 ふだん よく つかう のりものは？（What do you usually use to get around?）（自転車（Bicycle） / 電車・バス（Train / bus） / 歩き・車（Walking / car））<br>💬 こまった ことは ある？（Any trouble?）
- 🏮 地域の おまつりや イベントに 行った こと ある？（Have you been to a local festival or event?）（ある（Yes） / 行ってみたい（I want to go） / まだ ない（Not yet））<br>💬 どんな イベントだった？ どこで 情報を 知った？（What was it like? Where did you find the information?）
- 👋 近所の 人と あいさつ する？（Do you greet your neighbors?）（よく する（Often） / ときどき（Sometimes） / ほとんど しない（Rarely））<br>💬 あいさつの きっかけは？ あなたの 国の あいさつは？（How did it start? How do people greet in your country?）
