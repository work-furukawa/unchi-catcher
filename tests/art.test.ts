import { expect, test } from 'vitest';
import { ANIMAL_COLORS, animalSvg } from '../src/art/animals';
import { BACK_COLORS, backSvg } from '../src/art/backs';
import { personSvg } from '../src/art/people';
import { ANIMALS, BACKS, PEOPLE } from '../src/look';

const drawings = [
  ...ANIMALS.flatMap(a => Array.from({ length: ANIMAL_COLORS }, (_, c) => [`${a.name} ${c + 1}色目`, animalSvg(a.id, c)] as const)),
  ...PEOPLE.map(p => [p.name, personSvg(p.id)] as const),
  ...BACKS.map(b => [b.name, backSvg(b.id)] as const),
];

test('絵の数', () => expect(drawings).toHaveLength(8 * 5 + 8 + 3));

test.each(drawings)('%s の絵に欠けた値がない', (_name, svg) => {
  expect(svg).toMatch(/^<(path|rect|circle|ellipse|g)[ >]/);
  expect(svg).not.toMatch(/undefined|NaN|null/);
});

test('同じ絵が2つない', () => {
  expect(new Set(drawings.map(([, svg]) => svg)).size).toBe(drawings.length);
});

/** WCAG のコントラスト比 */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map(i => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

test.each(BACKS)('$name: 得点の文字が読みやすい', ({ id }) => {
  const { ink, bands } = BACK_COLORS[id];
  expect(contrast(ink, bands[0]!.color)).toBeGreaterThanOrEqual(4.5);
});
