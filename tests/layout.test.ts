import { expect, test } from 'vitest';
import { columnCenter, dropY, fitStage, layoutFor } from '../src/layout';
import { drop } from './helpers';

test('画面に収まる最大の大きさで中央に置く', () => {
  expect(fitStage(270, 1000)).toEqual({ scale: 1, left: 0, top: 240, width: 270, height: 520 });
  expect(fitStage(1000, 520)).toEqual({ scale: 1, left: 365, top: 0, width: 270, height: 520 });
});

test('落とし始めと着地の高さ', () => {
  const d = drop(0, 1, 3);
  const l = layoutFor(10);
  expect(dropY(d, 2, 10)).toBeCloseTo(l.dropStartY);
  expect(dropY(d, 3, 10)).toBeCloseTo(l.dropCatchY);
  expect(dropY(d, 2.5, 10)).toBeCloseTo((l.dropStartY + l.dropCatchY) / 2);
});

test.each([3, 4, 5, 7, 10])('%i列の猫は隣と重ならない', n => {
  expect(layoutFor(n).catSize).toBeLessThanOrEqual(layoutFor(n).columnWidth);
});

test('列の中央', () => {
  expect([0, 1, 2].map(c => columnCenter(c, 3))).toEqual([45, 135, 225]);
});
