import { expect, test } from 'vitest';
import { DIFFICULTIES } from '../src/config';
import { Game } from '../src/game';
import { createSchedule } from '../src/schedule';
import { drop, fixed, seeded } from './helpers';

test.each([[3, 1], [4, 1], [5, 2], [7, 3], [10, 4]])('%i列の開始位置は%i', (n, c) => {
  expect(new Game(n, fixed([])).column).toBe(c);
});

test('同じ列なら拾って1点', () => {
  const g = new Game(3, fixed([drop(0, 1, 2)]));
  g.advance(2);
  expect(g.score).toBe(1);
  expect(g.drops).toHaveLength(0);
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
  g.advance(2.5);
  g.advance(1);
  expect(g.isOver).toBe(false);
  g.advance(1);
  expect([g.misses, g.score, g.isOver]).toEqual([3, 0, true]);
  expect(g.takeEvents().at(-1)?.type).toBe('over');
  const t = g.time;
  g.advance(1);
  g.moveTo(0);
  expect([g.time, g.column]).toEqual([t, 1]);
});

test('落とす0.3秒前から drops に現れる', () => {
  const g = new Game(3, fixed([drop(0, 1, 2)]));
  g.advance(0.69);
  expect(g.drops).toHaveLength(0);
  g.advance(0.02);
  expect(g.drops).toHaveLength(1);
});

test('範囲外への移動は端に丸める', () => {
  const g = new Game(3, fixed([]));
  g.moveTo(-5);
  expect(g.column).toBe(0);
  g.moveTo(99);
  expect(g.column).toBe(2);
});

test.each(DIFFICULTIES)('$id: 間に合う速さで動けば一度もミスしない', ({ columns }) => {
  for (let seed = 0; seed < 5; seed++) {
    const g = new Game(columns, createSchedule(columns, seeded(seed)));
    let nextStepAt = 0;
    while (g.time < 600 && !g.isOver) {
      g.advance(1 / 120);
      for (const e of g.takeEvents()) if (e.type === 'catch') nextStepAt = e.at + 0.12 + 0.04;
      const target = g.drops[0];
      while (target && target.column !== g.column && g.time >= nextStepAt) {
        g.moveTo(g.column + Math.sign(target.column - g.column));
        nextStepAt += 0.04;
      }
      nextStepAt = Math.max(nextStepAt, g.time - 1 / 120);
    }
    expect(g.misses).toBe(0);
    expect(g.time).toBeGreaterThan(599);
  }
});
