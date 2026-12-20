import { expect, test } from 'vitest';
import type { Drop } from '../src/schedule';
import { Session, type Phase, type SessionEvent } from '../src/session';
import { createStore } from '../src/storage';
import { drop, fixed, memory } from './helpers';

function makeWithStore(drops: Drop[]) {
  const store = createStore(() => memory());
  return { store, s: new Session(store, () => fixed(drops)) };
}
const make = (drops: Drop[]) => makeWithStore(drops).s;

function run(s: Session, seconds: number): SessionEvent[] {
  const events: SessionEvent[] = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) events.push(...s.tick(1 / 60));
  return events;
}
function runUntil(s: Session, phase: Phase): SessionEvent[] {
  const events: SessionEvent[] = [];
  for (let i = 0; i < 6000 && s.phase !== phase; i++) events.push(...s.tick(1 / 60));
  expect(s.phase).toBe(phase);
  return events;
}
/** easy の開始位置は列1なので、列0に落ちるものはすべてミスになる */
const threeMisses = [drop(10, 0, 2), drop(11, 0, 3), drop(12, 0, 4)];

test('一時停止と再開で時間と位置が変わらない', () => {
  const s = make([drop(0, 1, 9)]);
  s.start('easy');
  run(s, 2);
  s.moveTo(2);
  const t = s.game!.time;
  s.pause();
  run(s, 5);
  s.moveTo(0);
  s.resume();
  expect([s.phase, s.countdown]).toEqual(['countdown', 3]);
  run(s, 2.5);
  expect(s.countdown).toBe(1);
  expect([s.game!.time, s.game!.column]).toEqual([t, 2]);
  run(s, 0.6);
  expect([s.phase, s.countdown]).toEqual(['playing', 0]);
});

test('離れて戻ると自動で数え始め、途中で離れたら3から', () => {
  const s = make([]);
  s.start('easy');
  s.hide();
  expect(s.phase).toBe('autoPaused');
  s.show();
  run(s, 1.5);
  expect(s.countdown).toBe(2);
  s.hide();
  s.show();
  expect(s.countdown).toBe(3);
});

test('手動の一時停止は、離れて戻っても続く', () => {
  const s = make([]);
  s.start('easy');
  s.pause();
  s.hide();
  s.show();
  expect(s.phase).toBe('paused');
});

test('togglePause で止めて再開する', () => {
  const s = make([]);
  s.togglePause();
  expect(s.phase).toBe('title');
  s.start('easy');
  s.togglePause();
  expect(s.phase).toBe('paused');
  s.togglePause();
  expect(s.phase).toBe('countdown');
  s.togglePause();
  expect(s.phase).toBe('paused');
});

test('長い処理落ちでも1回に進むのは0.05秒', () => {
  const s = make([drop(0, 0, 2)]);
  s.start('easy');
  s.tick(30);
  expect(s.game!.time).toBeCloseTo(0.05);
  expect(s.game!.misses).toBe(0);
});

test('難易度の連打で二重に始まらない', () => {
  const s = make([]);
  s.start('easy');
  const g = s.game;
  s.start('hell');
  expect(s.game).toBe(g);
  expect(s.difficulty).toBe('easy');
});

test('結果は0.8秒後、ボタンはさらに0.4秒後。もう一回の連打も1回扱い', () => {
  const s = make(threeMisses);
  s.start('easy');
  runUntil(s, 'ending');
  run(s, 0.7);
  expect(s.phase).toBe('ending');
  run(s, 0.2);
  expect(s.phase).toBe('result');
  s.restart();
  s.quit();
  expect([s.phase, s.resultReady]).toEqual(['result', false]);
  run(s, 0.4);
  expect(s.resultReady).toBe(true);
  s.restart();
  const g = s.game;
  s.restart();
  expect([s.phase, s.game === g, s.game!.score, s.game!.misses]).toEqual(['playing', true, 0, 0]);
});

test('ベストを超えた瞬間に保存し、途中でやめても残る', () => {
  const { s, store } = makeWithStore([drop(0, 1, 1)]);
  s.start('easy');
  expect(s.best).toBe(null);
  run(s, 1.1);
  expect([store.best('easy'), s.best]).toEqual([1, 1]);
  s.pause();
  s.quit();
  expect([s.phase, store.best('easy')]).toEqual(['title', 1]);
});

const oneCatch = [drop(0, 1, 1), ...threeMisses];
test.each([
  { name: 'ベストと同点', before: 1, drops: oneCatch, expected: false },
  { name: '記録なしで0点', before: null, drops: threeMisses, expected: false },
  { name: '記録なしで1点', before: null, drops: oneCatch, expected: true },
])('$name: 自己ベスト更新は $expected', ({ before, drops, expected }) => {
  const { s, store } = makeWithStore(drops);
  if (before !== null) store.saveBest('easy', before);
  s.start('easy');
  expect(runUntil(s, 'ending').some(e => e.type === 'newBest')).toBe(false);
  const events = run(s, 2);
  expect(s.phase).toBe('result');
  expect(s.isNewBest).toBe(expected);
  expect(events.filter(e => e.type === 'newBest')).toHaveLength(expected ? 1 : 0);
});

test('操作説明は最初に動かすまで。次からは出ない', () => {
  const { s, store } = makeWithStore([]);
  s.start('easy');
  expect(s.showHint).toBe(true);
  s.moveTo(1);
  expect(s.showHint).toBe(true);
  s.moveTo(0);
  expect([s.showHint, store.hintSeen]).toEqual([false, true]);
});

test('猶予中に滑り込んで拾った点も、その場で保存する', () => {
  const { s, store } = makeWithStore([drop(0, 0, 1)]);
  s.start('easy');
  while (s.game!.time < 1.02) s.tick(1 / 60);
  s.moveTo(0);
  expect([s.game!.score, store.best('easy')]).toEqual([1, 1]);
});

test('「難易度選択へ」の連打で、意図しない難易度が始まらない', () => {
  const s = make([]);
  s.start('easy');
  s.pause();
  s.quit();
  run(s, 0.2);
  s.start('hell');
  expect(s.phase).toBe('title');
  run(s, 0.3);
  s.start('hell');
  expect(s.phase).toBe('playing');
});

test('設定画面はタイトルからだけ開け、設定中にゲームは始まらない', () => {
  const s = make([]);
  s.openSettings();
  expect(s.phase).toBe('settings');
  s.start('easy');
  s.togglePause();
  s.hide();
  expect(s.phase).toBe('settings');
  s.closeSettings();
  expect(s.phase).toBe('title');
  run(s, 0.5);
  s.start('easy');
  s.openSettings();
  s.closeSettings();
  expect(s.phase).toBe('playing');
});

test('設定から戻った直後の連打では、ゲームが始まらない', () => {
  const s = make([]);
  s.openSettings();
  s.closeSettings();
  run(s, 0.2);
  s.start('easy');
  expect(s.phase).toBe('title');
});

test('設定を開いた直後は、連打に備えて選択を受け付けない', () => {
  const s = make([]);
  s.openSettings();
  expect(s.settingsReady).toBe(false);
  run(s, 0.5);
  expect(s.settingsReady).toBe(true);
  s.closeSettings();
  s.openSettings();
  expect(s.phase).toBe('title');
  run(s, 0.5);
  s.openSettings();
  expect(s.phase).toBe('settings');
});
