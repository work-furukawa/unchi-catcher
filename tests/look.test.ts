import { expect, test } from 'vitest';
import { ANIMALS, BACKS, decideLook, DEFAULT_CHOICE, parseChoice, PEOPLE, type Look } from '../src/look';
import { seeded } from './helpers';

test('選択肢の数', () => {
  expect([PEOPLE.length, ANIMALS.length, BACKS.length]).toEqual([8, 8, 3]);
});

test('選んだものはそのまま使う', () => {
  const previous: Look = { person: 'bob', animal: 'panda', back: 'beach' };
  expect(decideLook({ person: 'bob', animal: 'lion', back: 'wall' }, previous, seeded(1)))
    .toEqual({ person: 'bob', animal: 'lion', back: 'wall' });
});

test('おまかせは直前と違うものを選び、いずれ全種類が出る', () => {
  const rng = seeded(1);
  const seen = { person: new Set<string>(), animal: new Set<string>(), back: new Set<string>() };
  let look: Look | null = null;
  for (let i = 0; i < 300; i++) {
    const next: Look = decideLook({ person: 'random', animal: 'random', back: 'random' }, look, rng);
    for (const key of ['person', 'animal', 'back'] as const) {
      expect(next[key]).not.toBe(look?.[key]);
      seen[key].add(next[key]);
    }
    look = next;
  }
  expect([seen.person.size, seen.animal.size, seen.back.size]).toEqual([8, 8, 3]);
});

test.each([undefined, null, 'x', [], {}])('読めない選択 %j は初期状態', value => {
  expect(parseChoice(value)).toEqual(DEFAULT_CHOICE);
});

test('知らない値は、その項目だけ初期状態にする', () => {
  expect(parseChoice({ person: 'random', animal: 'dragon', back: 'beach' }))
    .toEqual({ person: 'random', animal: 'cat', back: 'beach' });
});
