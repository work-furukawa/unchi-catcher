import { expect, test } from 'vitest';
import { DIFFICULTIES } from '../src/config';
import { createSchedule, fallTimeAt, intervalAt } from '../src/schedule';
import { seeded } from './helpers';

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
      // expect() を数十万回呼ぶと遅いので、条件をまとめて1回で確かめる
      const ok =
        gap >= base * 0.8 - 1e-9 &&
        gap <= base * 1.2 + 1e-9 &&
        gap + 1e-9 >= 0.12 + 0.04 * Math.abs(d.column - prev.column) &&
        Math.abs(d.landAt - d.spawnAt - fallTimeAt(d.landAt)) < 1e-9 &&
        d.spawnAt > prev.spawnAt &&
        d.id === prev.id + 1;
      if (!ok) expect.fail(`seed ${seed}: ${JSON.stringify({ prev, d })}`);
      used.add(d.column);
      prev = d;
    }
    expect([...used].sort((a, b) => a - b)).toEqual([...Array(columns).keys()]);
  }
});
