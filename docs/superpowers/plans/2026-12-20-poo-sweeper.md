# Poo Sweeper Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 塀の上の猫が落とすうんちを掃除人で拾う、スマホ対応の一人用Webゲームを作る。

**Architecture:** ゲームのルール、落とし方、画面の流れ、入力の変換は、DOMに触れない純粋なTypeScriptで作り、単体テストで確かめる。描画（Canvas）、HTMLの画面、音、localStorageはその外側に置き、`main.ts` でつなぐ。

**Tech Stack:** TypeScript、Vite、Vitest、Canvas 2D、Web Audio。実行時の依存ライブラリはなし。

**Spec:** `docs/superpowers/specs/2026-12-20-poo-sweeper-design.md`（見た目の基準: 同じフォルダの `2026-12-20-poo-sweeper-mockup.html`）

## Global Constraints

- 列数: easy 3 / normal 4 / hard 5 / super 7 / hell 10。違いは列数だけ
- 時間の単位はコード内ですべて「秒」。調整用の数値は `src/config.ts` だけに置く
- サーバー、ログイン、ランキング、BGM、画面用フレームワークは入れない。ビルド結果は静的ファイルだけ
- 画面の文言は日本語、難易度名は小文字の英語、ゲーム名は「Poo Sweeper」
- 論理画面は 270×520。幅320px以上の画面に対応
- 対応: 直近2年以内のiOS Safari / Android Chrome、PCのChrome・Safari・Edge・Firefox最新版
- 保存や音が失敗してもゲームは止めない
- コミットは `feature/poo-sweeper` ブランチに行う

## Review Focus

1. 処理落ちや復帰直後に長い時間が一度に経過する → 1フレームで進むのは最大0.05秒とし、見えないうちにミスしない（Task 4）
2. 矢印キーを押したまま一時停止し、離したことが伝わらない → 再開後に勝手に動き続けない（Task 5）
3. 2本目の指が触れる、最初の指だけ離れる → 掃除人が飛ばない（Task 5）
4. スライド中に画面の回転などで列幅が変わる → 列は変わらず、その位置から操作を続けられる（Task 5）
5. 難易度や「もう一回」を連打する → ゲームが二重に始まったり、始まった直後にやり直しになったりしない（Task 4）

## ファイル構成

| ファイル | 役割 |
|---|---|
| `src/config.ts` | 難易度の一覧と調整用の数値 |
| `src/schedule.ts` | 次に落とす列と時刻を決める |
| `src/game.ts` | 1プレイ分の状態、拾う・落とすの判定 |
| `src/storage.ts` | 記録と設定の保存 |
| `src/session.ts` | 画面の流れ、カウントダウン、ベスト更新 |
| `src/input.ts` | 指、キー、マウスを列に変換 |
| `src/layout.ts` | 論理画面上の位置と大きさの計算 |
| `src/sprites.ts` | デザイン案の絵（SVG）とCanvas用画像への変換 |
| `src/scene.ts` | プレイ画面の描画と演出 |
| `src/sound.ts` | 効果音 |
| `src/screens.ts` / `src/style.css` | HTMLの画面 |
| `src/main.ts` / `index.html` | 全体の接続 |

テストは `tests/<同じ名前>.test.ts` に置く。

---

### Task 1: プロジェクトの土台と落とし方

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `src/config.ts`, `src/schedule.ts`
- Modify: `.gitignore`
- Test: `tests/schedule.test.ts`

**Interfaces:**
- Produces:
  - `type Difficulty = 'easy' | 'normal' | 'hard' | 'super' | 'hell'`
  - `DIFFICULTIES: readonly { id: Difficulty; columns: number }[]`、`columnsOf(d: Difficulty): number`
  - `TUNING`（下記）
  - `type Rng = () => number`（0以上1未満）
  - `interface Drop { id: number; column: number; spawnAt: number; landAt: number }`
  - `interface DropSource { next(): Drop }`
  - `fallTimeAt(t: number): number`、`intervalAt(t: number): number`
  - `createSchedule(columns: number, rng: Rng): DropSource`

- [ ] **Step 1: 土台を作る**

`npm init -y` の後に `npm install -D vite vitest typescript`。`package.json` は `"private": true`, `"type": "module"`、scriptsは `dev: vite`、`build: tsc --noEmit && vite build`、`test: vitest run`。`tsconfig.json` は `strict`, `noUncheckedIndexedAccess`, `module: ESNext`, `moduleResolution: Bundler`, `lib: [ES2022, DOM, DOM.Iterable]`、対象は `src` と `tests`。`vite.config.ts` は `base: './'`、`build.target: ['safari18', 'chrome131', 'edge131', 'firefox133']`。`.gitignore` に `node_modules/` と `dist/` を追加。`index.html` は `lang="ja"`、`src/main.ts` を読み込むだけの空ページ。

- [ ] **Step 2: `src/config.ts` を書く**

```ts
export const TUNING = {
  rampSeconds: 60,
  fall: { start: 2.8, min: 1.0 },
  interval: { start: 1.3, min: 0.42, jitter: 0.2 },
  firstDropDelay: 0.5,
  reach: { base: 0.12, perColumn: 0.04 },
  telegraph: 0.3,
  catchGrace: 0.08,
  maxMisses: 3,
  maxFrame: 0.05,
  endingSeconds: 0.8,
  resultGuard: 0.4,
  countdownSeconds: 3,
  slideStepMaxPx: 48,
  keyRepeat: 0.08,
  keyRepeatDelay: 0.18,
  sweeperTween: 0.08,
} as const;
```

`keyRepeatDelay` は計画での補足。短く1回押したつもりで2列動くのを防ぐため、連続移動が始まるまで少し待つ。

- [ ] **Step 3: 失敗するテストを書く**

テスト用の乱数は `tests/helpers.ts` の `seeded(seed: number): Rng`（mulberry32）に置く。

```ts
test('開始時と十分後の値', () => {
  expect(fallTimeAt(0)).toBeCloseTo(2.8);
  expect(intervalAt(0)).toBeCloseTo(1.3);
  expect(fallTimeAt(60)).toBeCloseTo(1.0 + 1.8 / Math.E);
  expect(fallTimeAt(6000)).toBeCloseTo(1.0);
  expect(intervalAt(6000)).toBeCloseTo(0.42);
});

test('最初の着地は 0.5 + 2.8 秒後', () => {
  expect(createSchedule(5, seeded(1)).next().landAt).toBeCloseTo(3.3);
});

test.each(DIFFICULTIES)('$id: 10分間、必ず間に合う', ({ columns }) => {
  for (let seed = 0; seed < 50; seed++) {
    const s = createSchedule(columns, seeded(seed));
    const used = new Set<number>();
    let prev = s.next();
    while (prev.landAt < 600) {
      const d = s.next();
      const gap = d.landAt - prev.landAt;
      const base = intervalAt(prev.landAt);
      expect(gap).toBeGreaterThanOrEqual(base * 0.8 - 1e-9);
      expect(gap).toBeLessThanOrEqual(base * 1.2 + 1e-9);
      expect(gap + 1e-9).toBeGreaterThanOrEqual(0.12 + 0.04 * Math.abs(d.column - prev.column));
      expect(d.landAt - d.spawnAt).toBeCloseTo(fallTimeAt(d.landAt));
      expect(d.spawnAt).toBeGreaterThan(prev.spawnAt);
      expect(d.id).toBe(prev.id + 1);
      used.add(d.column);
      prev = d;
    }
    expect([...used].sort((a, b) => a - b)).toEqual([...Array(columns).keys()]);
  }
});
```

- [ ] **Step 4: 失敗を確認** — `npm test` → `schedule` がないためFAIL
- [ ] **Step 5: `src/schedule.ts` を実装** — 仕様2.3の式と2.4の手順1〜3。候補の列を配列に集め、`rng()` で均等に1つ選ぶ
- [ ] **Step 6: 確認** — `npm test` と `npm run build` がどちらも成功
- [ ] **Step 7: コミット** — `git add -A && git commit -m "feat: プロジェクトの土台と落とし方のルールを追加"`

---

### Task 2: ゲームの判定

**Files:** Create `src/game.ts` / Test `tests/game.test.ts`

**Interfaces:**
- Consumes: `Drop`, `DropSource`, `createSchedule`, `TUNING`, `DIFFICULTIES`
- Produces:
  - `type GameEvent = { type: 'catch' | 'miss'; column: number; at: number } | { type: 'over'; at: number }`
  - `class Game { constructor(columns: number, source: DropSource) }`
  - 読み取り専用の値: `columns`, `time`, `score`, `misses`, `column`, `isOver`, `drops: readonly Drop[]`（落下中と予告中）
  - `moveTo(column: number): void`（範囲外は端に丸める。終了後は無視）
  - `advance(dt: number): void`（終了後は無視）
  - `takeEvents(): GameEvent[]`（取り出すと空になる）

- [ ] **Step 1: 失敗するテストを書く**

`fixed(drops)` は、渡した配列を順に返し、尽きたら `landAt: Infinity, spawnAt: Infinity` を返す `DropSource`。`drop(id, column, landAt)` は `spawnAt = landAt - 1` とする。いずれも `tests/helpers.ts` に置く。

```ts
test.each([[3, 1], [4, 1], [5, 2], [7, 3], [10, 4]])('%i列の開始位置は%i', (n, c) => {
  expect(new Game(n, fixed([])).column).toBe(c);
});

test('同じ列なら拾って1点', () => {
  const g = new Game(3, fixed([drop(0, 1, 2)]));
  g.advance(2);
  expect(g.score).toBe(1);
  expect(g.takeEvents()).toEqual([{ type: 'catch', column: 1, at: 2 }]);
  expect(g.takeEvents()).toEqual([]);
});

test('着地から0.08秒ちょうどまでは間に合う', () => {
  const g = new Game(3, fixed([drop(0, 0, 2)]));
  g.advance(2.08);
  expect(g.misses).toBe(0);
  g.moveTo(0);
  expect(g.score).toBe(1);
});

test('0.08秒を過ぎるとミス', () => {
  const g = new Game(3, fixed([drop(0, 0, 2)]));
  g.advance(2.081);
  g.moveTo(0);
  expect([g.score, g.misses]).toEqual([0, 1]);
});

test('3ミスで終了し、以後は何も変わらない', () => {
  const g = new Game(3, fixed([drop(0, 0, 2), drop(1, 0, 3), drop(2, 0, 4), drop(3, 1, 4.2)]));
  g.advance(2.5); g.advance(1);
  expect(g.isOver).toBe(false);
  g.advance(1);
  expect([g.misses, g.score, g.isOver]).toEqual([3, 0, true]);
  expect(g.takeEvents().at(-1)?.type).toBe('over');
  const t = g.time;
  g.advance(1); g.moveTo(0);
  expect([g.time, g.column]).toEqual([t, 1]);
});

test('落とす0.3秒前から drops に現れる', () => {
  const g = new Game(3, fixed([drop(0, 1, 2)])); // spawnAt = 1
  g.advance(0.69); expect(g.drops).toHaveLength(0);
  g.advance(0.02); expect(g.drops).toHaveLength(1);
});

test('範囲外への移動は端に丸める', () => {
  const g = new Game(3, fixed([]));
  g.moveTo(-5); expect(g.column).toBe(0);
  g.moveTo(99); expect(g.column).toBe(2);
});
```

自動プレイヤーのテスト: 全難易度×乱数5種×600秒を `1/120` 秒刻みで進める。プレイヤーは着地のたびに0.12秒待ち、その後0.04秒ごとに1列ずつ、`landAt` が最も早いうんちの列へ動く。`expect(g.misses).toBe(0)` と `expect(g.time).toBeGreaterThan(599)`。まだ `drops` に次がない場合は、現れた時点から動き始める。

- [ ] **Step 2: 失敗を確認** — `npm test` → FAIL
- [ ] **Step 3: `src/game.ts` を実装** — `landAt` 順に処理する。`moveTo` は、着地済みで猶予内のうんちが移動先にあればその場で拾う。境界の比較には `1e-9` の許容差を入れる。3ミス目の後に残るうんちは処理しない
- [ ] **Step 4: 確認** — `npm test` → PASS
- [ ] **Step 5: コミット** — `feat: 拾う・落とすの判定を追加`

---

### Task 3: 記録と設定の保存

**Files:** Create `src/storage.ts` / Test `tests/storage.test.ts`

**Interfaces:**
- Consumes: `Difficulty`
- Produces:
  - `type Backend = Pick<Storage, 'getItem' | 'setItem'>`
  - `interface Store { best(d: Difficulty): number | null; saveBest(d: Difficulty, score: number): void; soundOn: boolean; hintSeen: boolean }`（後の2つは代入すると保存される）
  - `createStore(open: () => Backend): Store`（本番では `() => window.localStorage` を渡す。参照しただけで例外になる環境があるため関数で受け取る）

保存先のキーは `poo-sweeper:v1`、中身は `{ best: Partial<Record<Difficulty, number>>, soundOn: boolean, hintSeen: boolean }` のJSON。

- [ ] **Step 1: 失敗するテストを書く**（`memory(initial?: string)` はMapを使った `Backend`）

```ts
test('初期値', () => {
  const s = createStore(() => memory());
  expect([s.best('easy'), s.soundOn, s.hintSeen]).toEqual([null, false, false]);
});
test('難易度ごとに分かれ、開き直しても残る', () => {
  const b = memory();
  const s = createStore(() => b);
  s.saveBest('easy', 42); s.saveBest('hell', 7); s.soundOn = true; s.hintSeen = true;
  const r = createStore(() => b);
  expect([r.best('easy'), r.best('hell'), r.best('hard'), r.soundOn, r.hintSeen]).toEqual([42, 7, null, true, true]);
});
test('低い点では上書きしない', () => {
  const s = createStore(() => memory());
  s.saveBest('easy', 42); s.saveBest('easy', 10);
  expect(s.best('easy')).toBe(42);
});
test.each(['{', 'null', '[]', '{"best":{"easy":"x","hard":-1,"hell":1.5}}'])('壊れた内容 %s は記録なし', raw => {
  const s = createStore(() => memory(raw));
  expect([s.best('easy'), s.best('hard'), s.best('hell')]).toEqual([null, null, null]);
});
test('一部だけ壊れていれば残りは読む', () => {
  expect(createStore(() => memory('{"best":{"easy":"x","hard":5}}')).best('hard')).toBe(5);
});
test.each([
  ['開けない', () => { throw new Error('denied'); }],
  ['書けない', () => ({ getItem: () => null, setItem: () => { throw new Error('quota'); } })],
])('%s環境でも、開いている間は記録を保つ', (_n, open) => {
  const s = createStore(open);
  s.saveBest('easy', 3);
  expect(s.best('easy')).toBe(3);
});
```

- [ ] **Step 2: 失敗を確認** — `npm test` → FAIL
- [ ] **Step 3: `src/storage.ts` を実装** — 有効な記録は0以上の整数だけ
- [ ] **Step 4: 確認** — `npm test` → PASS
- [ ] **Step 5: コミット** — `feat: 記録と設定の保存を追加`

---

### Task 4: 画面の流れ

**Files:** Create `src/session.ts` / Test `tests/session.test.ts`

**Interfaces:**
- Consumes: `Game`, `GameEvent`, `DropSource`, `Store`, `Difficulty`, `columnsOf`, `TUNING`
- Produces:
  - `type Phase = 'title' | 'playing' | 'paused' | 'autoPaused' | 'countdown' | 'ending' | 'result'`
  - `type SessionEvent = GameEvent | { type: 'newBest' }`
  - `class Session { constructor(store: Store, makeSource: (columns: number) => DropSource) }`
  - 読み取り専用の値: `phase`, `difficulty: Difficulty | null`, `game: Game | null`, `countdown: number`（表示する3・2・1。対象外は0）, `best: number | null`（プレイ中に超えたら得点と同じ値）, `isNewBest: boolean`, `resultReady: boolean`, `showHint: boolean`
  - `start(d)`, `restart()`, `pause()`, `resume()`, `togglePause()`, `hide()`, `show()`, `quit()`, `moveTo(column)`, `tick(dt): SessionEvent[]`

状態の移り変わり（表にない組み合わせは無視する）:

| 操作 | 移動元 → 移動先 |
|---|---|
| `start` | title → playing |
| `restart` | paused, autoPaused, result（`resultReady` のとき）→ playing |
| `pause` | playing, countdown → paused |
| `resume` | paused, autoPaused → countdown（3から） |
| `hide` | playing, countdown → autoPaused |
| `show` | autoPaused → countdown（3から） |
| `quit` | paused, autoPaused, result（`resultReady` のとき）→ title |
| `tick` | countdown → playing（3秒後）、playing → ending（3ミス）、ending → result（0.8秒後） |

`togglePause` はplaying・countdownなら `pause`、paused・autoPausedなら `resume`。`moveTo` はplayingのときだけ効く。ゲームの時間が進むのもplayingのときだけ。

- [ ] **Step 1: 失敗するテストを書く**

`run(s, seconds)` は `1/60` 秒刻みで `tick` を呼び、出たイベントをまとめて返す補助関数。

```ts
test('一時停止と再開で時間と位置が変わらない', () => {
  const s = make([drop(0, 1, 9)]); s.start('easy'); run(s, 2); s.moveTo(2);
  const t = s.game!.time;
  s.pause(); run(s, 5); s.moveTo(0); s.resume();
  expect([s.phase, s.countdown]).toEqual(['countdown', 3]);
  run(s, 2.5); expect(s.countdown).toBe(1);
  expect([s.game!.time, s.game!.column]).toEqual([t, 2]);
  run(s, 0.6); expect(s.phase).toBe('playing');
});
test('離れて戻ると自動で数え始め、途中で離れたら3から', () => {
  const s = make([]); s.start('easy'); s.hide(); expect(s.phase).toBe('autoPaused');
  s.show(); run(s, 1.5); s.hide(); s.show(); expect(s.countdown).toBe(3);
});
test('手動の一時停止は、離れて戻っても続く', () => {
  const s = make([]); s.start('easy'); s.pause(); s.hide(); s.show();
  expect(s.phase).toBe('paused');
});
test('長い処理落ちでも1回に進むのは0.05秒', () => {
  const s = make([drop(0, 0, 2)]); s.start('easy'); s.tick(30);
  expect(s.game!.time).toBeCloseTo(0.05);
  expect(s.game!.misses).toBe(0);
});
test('難易度の連打で二重に始まらない', () => {
  const s = make([]); s.start('easy'); const g = s.game; s.start('hell');
  expect(s.game).toBe(g); expect(s.difficulty).toBe('easy');
});
test('結果は0.8秒後、ボタンはさらに0.4秒後。もう一回の連打も1回扱い', () => {
  const s = make(threeMisses); s.start('easy'); runUntil(s, 'ending');
  run(s, 0.7); expect(s.phase).toBe('ending');
  run(s, 0.2); expect(s.phase).toBe('result');
  s.restart(); s.quit(); expect(s.phase).toBe('result');
  run(s, 0.4); expect(s.resultReady).toBe(true);
  s.restart(); const g = s.game; s.restart();
  expect([s.phase, s.game === g, s.game!.score]).toEqual(['playing', true, 0]);
});
test('ベストを超えた瞬間に保存し、途中でやめても残る', () => {
  const { s, store } = makeWithStore([drop(0, 1, 1)]);
  s.start('easy'); run(s, 1.1);
  expect([store.best('easy'), s.best]).toEqual([1, 1]);
  s.pause(); s.quit(); expect([s.phase, store.best('easy')]).toEqual(['title', 1]);
});
test('同点と0点は自己ベスト更新ではない', () => { /* ベスト1で1点 → false、記録なしで0点 → false、記録なしで1点 → true を結果画面で確認 */ });
test('操作説明は最初に動かすまで。次からは出ない', () => {
  const { s, store } = makeWithStore([]);
  s.start('easy'); expect(s.showHint).toBe(true);
  s.moveTo(1); expect(s.showHint).toBe(true); // 同じ列なので動いていない
  s.moveTo(0); expect([s.showHint, store.hintSeen]).toEqual([false, true]);
});
```

`newBest` は、`isNewBest` がtrueのまま結果画面に入った瞬間に1回だけ出ることも確認する。コメントで示したテストは、3つの場合を `test.each` で書く。

- [ ] **Step 2: 失敗を確認** — `npm test` → FAIL
- [ ] **Step 3: `src/session.ts` を実装** — `tick` の冒頭で `dt` を `TUNING.maxFrame` までに制限する
- [ ] **Step 4: 確認** — `npm test` → PASS
- [ ] **Step 5: コミット** — `feat: 画面の流れと自己ベストの更新を追加`

---

### Task 5: 入力

**Files:** Create `src/input.ts` / Test `tests/input.test.ts`

**Interfaces:**
- Consumes: `TUNING`
- Produces:
  - `class SlideTracker { constructor(columns: number, columnWidthPx: number); down(id: number, x: number): void; move(id: number, x: number, column: number): number; up(id: number): void; cancel(): void; setColumnWidth(px: number): void }`
    - `move` は現在の列を受け取り、移動先の列を返す。追跡中の指がなければその指を新しく追跡し、列は変えない
  - `class KeyRepeater { press(dir: -1 | 1, now: number): number; release(dir: -1 | 1): void; take(now: number): number; reset(): void }`
    - `press` と `take` は動かす列数（符号付き）を返す。`now` は秒。押しっぱなし中にブラウザが送る重複した `press` は0
  - `columnAt(x: number, left: number, width: number, columns: number): number`（範囲外は端に丸める）

- [ ] **Step 1: 失敗するテストを書く**

```ts
test('1列の距離は列幅と48pxの小さいほう', () => {
  const wide = new SlideTracker(3, 120); wide.down(1, 100);
  expect(wide.move(1, 147, 1)).toBe(1); expect(wide.move(1, 148, 1)).toBe(2);
  const narrow = new SlideTracker(10, 36); narrow.down(1, 100);
  expect(narrow.move(1, 100 + 36 * 3, 4)).toBe(7);
});
test('置き直しても動かない', () => {
  const s = new SlideTracker(5, 48); s.down(1, 10); s.move(1, 58, 2); s.up(1);
  s.down(2, 300); expect(s.move(2, 310, 3)).toBe(3);
});
test('端を越えた分は捨て、逆向きにすぐ反応', () => {
  const s = new SlideTracker(3, 48); s.down(1, 0);
  expect(s.move(1, 500, 1)).toBe(2); expect(s.move(1, 452, 2)).toBe(1);
});
test('2本目の指は無視し、最初の指を離しても飛ばない', () => {
  const s = new SlideTracker(5, 48); s.down(1, 100); s.down(2, 300);
  expect(s.move(2, 50, 2)).toBe(2);
  s.up(1); expect(s.move(2, 50, 2)).toBe(2); expect(s.move(2, 98, 2)).toBe(3);
});
test('スライド中に列幅が変わっても列は変わらない', () => {
  const s = new SlideTracker(10, 40); s.down(1, 100); s.move(1, 130, 4);
  s.setColumnWidth(20); expect(s.move(1, 131, 4)).toBe(4); expect(s.move(1, 152, 4)).toBe(5);
});
test('キーは1回で1列、押し続けると0.18秒後から0.08秒ごと', () => {
  const k = new KeyRepeater();
  expect(k.press(1, 0)).toBe(1); expect(k.press(1, 0.05)).toBe(0);
  expect(k.take(0.17)).toBe(0); expect(k.take(0.181)).toBe(1); expect(k.take(0.262)).toBe(1);
  k.release(1); expect(k.take(1)).toBe(0);
});
test('両方押したら後から押した向き。離すと残った向きに戻る', () => {
  const k = new KeyRepeater(); k.press(-1, 0); expect(k.press(1, 0.1)).toBe(1);
  k.release(1); expect(k.take(0.4)).toBeLessThan(0);
});
test('reset すると押しっぱなしを忘れる', () => {
  const k = new KeyRepeater(); k.press(1, 0); k.reset(); expect(k.take(5)).toBe(0);
});
test('マウス位置の列', () => {
  expect([-5, 0, 99, 100, 299, 400].map(x => columnAt(x, 0, 300, 3))).toEqual([0, 0, 0, 1, 2, 2]);
});
```

- [ ] **Step 2: 失敗を確認** — `npm test` → FAIL
- [ ] **Step 3: `src/input.ts` を実装** — `setColumnWidth` は、最後に見た指の位置を新しい基準点にする
- [ ] **Step 4: 確認** — `npm test` → PASS
- [ ] **Step 5: コミット** — `feat: スライド、キー、マウスの入力を追加`

---

### Task 6: 描画

**Files:** Create `src/layout.ts`, `src/sprites.ts`, `src/scene.ts` / Modify `src/main.ts` / Test `tests/layout.test.ts`

**Interfaces:**
- Consumes: `Game`, `GameEvent`, `Drop`, `TUNING`
- Produces:
  - `STAGE = { width: 270, height: 520 }`
  - `fitStage(vw: number, vh: number): { scale: number; left: number; top: number; width: number; height: number }`
  - `layoutFor(columns: number): { columnWidth, catSize, poopSize, sweeperSize, catTop, sweeperTop, dropStartY, dropCatchY }`（すべてnumber）
  - `columnCenter(column: number, columns: number): number`
  - `dropY(drop: Drop, time: number, columns: number): number`（うんちの上端）
  - `loadSprites(): Promise<Sprites>`
  - `class Scene { constructor(canvas: HTMLCanvasElement, sprites: Sprites, reducedMotion: () => boolean); resize(cssWidth: number, cssHeight: number, dpr: number): void; reset(game: Game): void; draw(game: Game, best: number | null, events: readonly GameEvent[], dt: number): void }`

位置と大きさはデザイン案のA案の計算をそのまま使う。`w = 270 / columns` として、猫 `min(w*.98, 74)`、うんち `min(w*.7, 40)`、掃除人 `min(w*1.25, 78)`、`catTop = 136 - 猫*.98`、`sweeperTop = 478 - 掃除人`、`dropStartY = 142`、`dropCatchY = sweeperTop - うんち*.6`。

- [ ] **Step 1: 失敗するテストを書く**

```ts
test('画面に収まる最大の大きさで中央に置く', () => {
  expect(fitStage(270, 1000)).toEqual({ scale: 1, left: 0, top: 240, width: 270, height: 520 });
  expect(fitStage(1000, 520)).toEqual({ scale: 1, left: 365, top: 0, width: 270, height: 520 });
});
test('落とし始めと着地の高さ', () => {
  const d = drop(0, 1, 3), l = layoutFor(10); // spawnAt = 2
  expect(dropY(d, 2, 10)).toBeCloseTo(l.dropStartY);
  expect(dropY(d, 3, 10)).toBeCloseTo(l.dropCatchY);
  expect(dropY(d, 2.5, 10)).toBeCloseTo((l.dropStartY + l.dropCatchY) / 2);
});
test.each([3, 4, 5, 7, 10])('%i列の猫は隣と重ならない', n => {
  expect(layoutFor(n).catSize).toBeLessThanOrEqual(layoutFor(n).columnWidth);
});
test('列の中央', () => { expect([0, 1, 2].map(c => columnCenter(c, 3))).toEqual([45, 135, 225]); });
```

- [ ] **Step 2: 失敗を確認** — `npm test` → FAIL
- [ ] **Step 3: `src/layout.ts` を実装** — `npm test` → PASS
- [ ] **Step 4: `src/sprites.ts` を実装** — デザイン案のA案の背景、猫5色、うんち、掃除人のSVGを移す。SVGのdata URLを画像として読み、必要な大きさのCanvasに描いておく。毎フレームSVGを描き直さない。列数か画面サイズが変わったときだけ作り直す
- [ ] **Step 5: `src/scene.ts` を実装**
  - デザイン案と同じ位置に、得点、「ベスト n」（nullなら「ベスト -」）、うんち3つのミス印（ミス済みは不透明、残りは不透明度.25）を描く。一時停止ボタンはTask 8でHTMLとして置く
  - `spawnAt - 0.3` から `spawnAt` まで猫を左右に震わせる。落下中のうんちは `spawnAt` 以降だけ描く
  - 掃除人の見た目は0.08秒で移動先に追いつく
  - 拾う: ちりとりが弾み、「+1」が浮かぶ。落とす: 地面でつぶれて0.5秒で消え、画面が軽く揺れる。`reducedMotion()` がtrueなら揺れだけ出さない
  - `resize` は端末の画素比を最大3として扱う
- [ ] **Step 6: 目で確認** — `src/main.ts` で仮に `Game` と `createSchedule` をつなぎ、矢印キーだけで動かす。`npm run dev` で3列と10列を開き、デザイン案と並べて、色、大きさ、位置が合っていることを確認
- [ ] **Step 7: コミット** — `feat: プレイ画面の描画を追加`

---

### Task 7: 効果音

**Files:** Create `src/sound.ts` / Test `tests/sound.test.ts`

**Interfaces:**
- Produces: `type SoundName = 'catch' | 'miss' | 'over' | 'newBest'`、`createSound(makeContext: () => AudioContext, isOn: () => boolean): { unlock(): void; play(name: SoundName): void }`

- [ ] **Step 1: 失敗するテストを書く**

```ts
test('オフの間は音の準備もしない', () => {
  const make = vi.fn(); const s = createSound(make, () => false);
  s.unlock(); s.play('catch'); expect(make).not.toHaveBeenCalled();
});
test('音を使えない環境でも例外を出さない', () => {
  const s = createSound(() => { throw new Error('no audio'); }, () => true);
  expect(() => { s.unlock(); s.play('miss'); }).not.toThrow();
});
```

- [ ] **Step 2: 失敗を確認** — `npm test` → FAIL
- [ ] **Step 3: `src/sound.ts` を実装** — 音声ファイルは使わず、Web Audioの発振器で短い音（1秒以内）を作る。`unlock` はタップ時に呼び、`AudioContext` を1つだけ作って、止まっていれば `resume()` する。その失敗も握って無視する
- [ ] **Step 4: 確認** — `npm test` → PASS
- [ ] **Step 5: コミット** — `feat: 効果音を追加`

---

### Task 8: 画面と全体の接続

**Files:** Create `src/screens.ts`, `src/style.css` / Modify `index.html`, `src/main.ts`

**Interfaces:**
- Consumes: これまでの全Interfaces
- Produces:
  - `interface Actions { start(d: Difficulty): void; restart(): void; pause(): void; resume(): void; quit(): void; toggleSound(): void }`
  - `createScreens(root: HTMLElement, actions: Actions): { update(session: Session, store: Store): void }`（表示内容が変わったときだけDOMを書き換える）

- [ ] **Step 1: `src/screens.ts` と `src/style.css` を実装**

すべて `<button>` を使い、押せる範囲は44px以上。文言は次のとおり。

| 画面 | 内容 |
|---|---|
| title | 「Poo Sweeper」、塀の上の猫の絵、難易度5つ（「easy　3匹　ベスト 87」、記録なしは「ベスト -」）、「音: オフ」/「音: オン」 |
| playing | 一時停止ボタン（`aria-label="一時停止"`）。`showHint` の間は、指で操作する端末（`(pointer: coarse)`）で「指を左右にスライド」、それ以外で「← → キーかマウスで移動」 |
| paused / autoPaused | 「一時停止」「つづける」「最初から」「難易度選択へ」と音の切り替え |
| countdown | 大きく「3」「2」「1」。一時停止ボタンも出す |
| ending | ボタンなし |
| result | 「おしまい！」「42 個」、`isNewBest` なら「★ 自己ベスト更新！」、「hard のベスト 42」、「もう一回」「難易度選択へ」。`resultReady` までは `disabled` |

画面の余白は、上側を空の色 `#CDE7E3`、下側を草地の色 `#7FB38A` で埋める。ノッチなどは `env(safe-area-inset-*)` で避ける。全体に `touch-action: none`、`overscroll-behavior: none`、`user-select: none` を付ける。`index.html` のviewportは `width=device-width, initial-scale=1, viewport-fit=cover`。タイトル画面は高さが足りないときだけ縦にスクロールできるようにする。

- [ ] **Step 2: `src/main.ts` を実装**

- `requestAnimationFrame` ごとに、キーの移動 → `session.tick(dt)` → 音 → `scene.draw` → `screens.update` の順で呼ぶ。イベントの `over`、`newBest`、`catch`、`miss` は同名の効果音を鳴らす
- `pointerdown/move/up/cancel` を `window` で受ける。マウスは `pointermove` のたびに `columnAt`、それ以外は `SlideTracker`。ボタン上で始まった指は追跡しない
- `document.hidden` になるか `blur` で `session.hide()`。表示中に `focus` するか表示に戻ると `session.show()`
- playing以外になったら `SlideTracker.cancel()` と `KeyRepeater.reset()`。キーを離したことは常に受け取る
- ←→で移動、EscとPで `togglePause()`。playing中の矢印キーは `preventDefault`
- 大きさの変化で `fitStage` → `scene.resize` → `SlideTracker.setColumnWidth`
- 画面のどこかを最初にタップしたときと、音をオンにしたときに `sound.unlock()`

- [ ] **Step 3: 確認** — `npm test` と `npm run build` が成功
- [ ] **Step 4: ブラウザで確認** — `npm run dev` を390×844と320×568の表示で開き、次を確かめる
  - 難易度を1回タップで開始、3ミスで結果、「もう一回」で同じ難易度が始まる
  - 再読み込みしても、その難易度だけにベストが残る
  - 一時停止、別タブへの移動と復帰、Esc、矢印キー、マウスが仕様どおり動く
  - どの画面でも文字やボタンが切れず、コンソールにエラーが出ない
- [ ] **Step 5: コミット** — `feat: 全画面をつないで遊べるようにする`

---

### Task 9: 仕上げの確認とREADME

**Files:** Modify `README.md`、必要に応じて `src/config.ts`

- [ ] **Step 1: ビルド結果で通し確認** — `npm run build && npx vite preview` で、5難易度すべてを開始から結果まで遊ぶ。端末の「視差効果を減らす」を有効にした状態で、揺れないことも確認
- [ ] **Step 2: 滑らかさを確認** — hellで終盤の速さ（`rampSeconds` を一時的に1にする）にし、開発者ツールでCPUを4分の1に落として60秒記録する。ゲーム処理と描画が1フレーム16ms以内に収まることを確認し、数値を元に戻す
- [ ] **Step 3: READMEを書く** — ゲームの説明、遊び方、`npm install` / `npm run dev` / `npm test` / `npm run build`、調整用の数値は `src/config.ts` にあること、仕様書へのリンク
- [ ] **Step 4: コミット** — `docs: READMEに遊び方と開発手順を追加`
- [ ] **Step 5: 依頼者に実機確認を依頼する** — 実際のスマホで、hellを片手で操作できるか、終盤にカクつかないか、別アプリから戻れるか、1回が1〜3分に収まるかを見てもらう。`npm run dev -- --host` で同じWi-Fi内のスマホから開ける。この4点は依頼者の確認が済むまで「未確認」と報告し、長さの調整は `src/config.ts` で行う
