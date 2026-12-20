import { expect, test } from 'vitest';
import { DEFAULT_CHOICE } from '../src/look';
import { createStore, type Backend } from '../src/storage';
import { memory } from './helpers';

test('初期値', () => {
  const s = createStore(() => memory());
  expect([s.best('easy'), s.soundOn, s.hintSeen]).toEqual([null, false, false]);
});

test('難易度ごとに分かれ、開き直しても残る', () => {
  const b = memory();
  const s = createStore(() => b);
  s.saveBest('easy', 42);
  s.saveBest('hell', 7);
  s.soundOn = true;
  s.hintSeen = true;
  const r = createStore(() => b);
  expect([r.best('easy'), r.best('hell'), r.best('hard'), r.soundOn, r.hintSeen]).toEqual([42, 7, null, true, true]);
});

test('低い点では上書きしない', () => {
  const s = createStore(() => memory());
  s.saveBest('easy', 42);
  s.saveBest('easy', 10);
  expect(s.best('easy')).toBe(42);
});

test.each(['{', 'null', '[]', '{"best":null}', '{"best":{"easy":"x","hard":-1,"hell":1.5}}'])('壊れた内容 %s は記録なし', raw => {
  const s = createStore(() => memory(raw));
  expect([s.best('easy'), s.best('hard'), s.best('hell')]).toEqual([null, null, null]);
});

test('一部だけ壊れていれば残りは読む', () => {
  expect(createStore(() => memory('{"best":{"easy":"x","hard":5}}')).best('hard')).toBe(5);
});

const broken: [string, () => Backend][] = [
  ['開けない', () => { throw new Error('denied'); }],
  ['書けない', () => ({ getItem: () => null, setItem: () => { throw new Error('quota'); } })],
];
test.each(broken)('%s環境でも、開いている間は記録を保つ', (_name, open) => {
  const s = createStore(open);
  s.saveBest('easy', 3);
  expect(s.best('easy')).toBe(3);
});

test('別のタブで保存された記録や設定を消さない', () => {
  const b = memory();
  const oldTab = createStore(() => b);
  const newTab = createStore(() => b);
  newTab.saveBest('hard', 87);
  newTab.saveBest('easy', 9);
  newTab.hintSeen = true;
  oldTab.saveBest('easy', 5);
  oldTab.soundOn = true;
  const r = createStore(() => b);
  expect([r.best('hard'), r.best('easy'), r.hintSeen, r.soundOn]).toEqual([87, 9, true, true]);
});

test('読めても書けない環境で、変えた設定が元に戻らない', () => {
  const raw = '{"best":{},"soundOn":false,"hintSeen":false}';
  const s = createStore(() => ({ getItem: () => raw, setItem: () => { throw new Error('quota'); } }));
  s.soundOn = true;
  s.saveBest('easy', 3);
  expect([s.soundOn, s.best('easy')]).toEqual([true, 3]);
});

test('以前の版の保存内容から、記録と設定を引き継ぐ', () => {
  const s = createStore(() => memory('{"best":{"easy":42},"soundOn":true,"hintSeen":true}'));
  expect([s.best('easy'), s.soundOn, s.hintSeen, s.choice]).toEqual([42, true, true, DEFAULT_CHOICE]);
});

test('選んだ見た目は、開き直しても残る', () => {
  const b = memory();
  createStore(() => b).choose('animal', 'panda');
  expect(createStore(() => b).choice).toEqual({ ...DEFAULT_CHOICE, animal: 'panda' });
});

test('別のタブで記録と見た目を変えても、両方残る', () => {
  const b = memory();
  const one = createStore(() => b);
  const two = createStore(() => b);
  one.choose('back', 'beach');
  two.saveBest('hard', 8);
  two.choose('person', 'bob');
  const r = createStore(() => b);
  expect([r.best('hard'), r.choice]).toEqual([8, { person: 'bob', animal: 'cat', back: 'beach' }]);
});
