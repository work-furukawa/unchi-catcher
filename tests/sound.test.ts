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

test('音を有効にし終えてから鳴らせば、最初の1回も鳴る', async () => {
  const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  const node = { frequency: param, gain: param, connect: (next: unknown) => next, start: vi.fn(), stop() {} };
  const context = {
    state: 'suspended',
    currentTime: 0,
    destination: {},
    createOscillator: () => node,
    createGain: () => node,
    resume: () => new Promise<void>(done => setTimeout(() => { context.state = 'running'; done(); }, 10)),
  };
  const s = createSound(() => context as unknown as AudioContext, () => true);
  await s.unlock();
  s.play('catch');
  expect(node.start).toHaveBeenCalledTimes(1);
});
