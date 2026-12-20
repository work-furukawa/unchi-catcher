import { expect, test } from 'vitest';
import { TUNING } from '../src/config';
import { columnAt, KeyRepeater, SlideTracker } from '../src/input';

test('1列の距離は列幅と48pxの小さいほう', () => {
  const wide = new SlideTracker(3, 120);
  wide.down(1, 100);
  expect(wide.move(1, 147, 1)).toBe(1);
  expect(wide.move(1, 148, 1)).toBe(2);
  const narrow = new SlideTracker(10, 36);
  narrow.down(1, 100);
  expect(narrow.move(1, 100 + 36 * 3, 4)).toBe(7);
});

test('置き直しても動かない', () => {
  const s = new SlideTracker(5, 48);
  s.down(1, 10);
  expect(s.move(1, 58, 2)).toBe(3);
  s.up(1);
  s.down(2, 300);
  expect(s.move(2, 310, 3)).toBe(3);
});

test('端を越えた分は捨て、逆向きにすぐ反応', () => {
  const s = new SlideTracker(3, 48);
  s.down(1, 0);
  expect(s.move(1, 500, 1)).toBe(2);
  expect(s.move(1, 452, 2)).toBe(1);
});

test('端にいるまま少しずつ外へ動かしても、逆向きにすぐ反応', () => {
  const s = new SlideTracker(3, 48);
  s.down(1, 100);
  expect(s.move(1, 140, 2)).toBe(2);
  expect(s.move(1, 92, 2)).toBe(1);
});

test('2本目の指は無視し、最初の指を離しても飛ばない', () => {
  const s = new SlideTracker(5, 48);
  s.down(1, 100);
  s.down(2, 300);
  expect(s.move(2, 50, 2)).toBe(2);
  s.up(1);
  expect(s.move(2, 50, 2)).toBe(2);
  expect(s.move(2, 98, 2)).toBe(3);
});

test('cancel の後は、触れたままの指の位置から追跡し直す', () => {
  const s = new SlideTracker(5, 48);
  s.down(1, 100);
  s.cancel();
  expect(s.move(1, 300, 2)).toBe(2);
  expect(s.move(1, 348, 2)).toBe(3);
});

test('スライド中に列幅が変わっても列は変わらない', () => {
  const s = new SlideTracker(10, 40);
  s.down(1, 100);
  s.move(1, 130, 4);
  s.setColumnWidth(20);
  expect(s.move(1, 131, 4)).toBe(4);
  expect(s.move(1, 152, 4)).toBe(5);
});

test('キーは1回で1列、押し続けると0.18秒後から0.05秒ごと', () => {
  const k = new KeyRepeater();
  expect(k.press(1, 0)).toBe(1);
  expect(k.press(1, 0.05)).toBe(0);
  expect(k.take(0.17)).toBe(0);
  expect(k.take(0.181)).toBe(1);
  expect(k.take(0.231)).toBe(1);
  k.release(1);
  expect(k.take(1)).toBe(0);
});

test('両方押したら後から押した向き。離すと残った向きに戻る', () => {
  const k = new KeyRepeater();
  k.press(-1, 0);
  expect(k.press(1, 0.1)).toBe(1);
  k.release(1);
  expect(k.take(0.4)).toBeLessThan(0);
});

test('reset すると押しっぱなしを忘れる', () => {
  const k = new KeyRepeater();
  k.press(1, 0);
  k.reset();
  expect(k.take(5)).toBe(0);
});

test('マウス位置の列', () => {
  expect([-5, 0, 99, 100, 299, 400].map(x => columnAt(x, 0, 300, 3))).toEqual([0, 0, 0, 1, 2, 2]);
});

test('キーの長押しでも、落とし方の制御が保証する時間内に端まで届く', () => {
  const { reach, catchGrace } = TUNING;
  for (let distance = 1; distance <= 9; distance++) {
    const k = new KeyRepeater();
    let moved = k.press(1, 0);
    let t = 0;
    while (moved < distance) moved += k.take((t += 0.001));
    expect(t, `${distance}列`).toBeLessThanOrEqual(reach.base + reach.perColumn * distance + catchGrace);
  }
});
