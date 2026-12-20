import { expect, test, vi } from 'vitest';
import { createSound } from '../src/sound';

test('オフの間は音の準備もしない', () => {
  const make = vi.fn();
  const s = createSound(make, () => false);
  s.unlock();
  s.play('catch');
  expect(make).not.toHaveBeenCalled();
});

test('音を使えない環境でも例外を出さない', () => {
  const s = createSound(() => { throw new Error('no audio'); }, () => true);
  expect(() => { s.unlock(); s.play('miss'); }).not.toThrow();
});
