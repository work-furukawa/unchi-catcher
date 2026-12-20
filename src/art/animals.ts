import type { Animal } from '../look';
import { circle, CREAM, DARK, line, mirror, oval, shape, WHITE } from './draw';

/** 1種類の動物につき用意する色違いの数 */
export const ANIMAL_COLORS = 5;

interface Coat {
  fur: string;
  /** 模様や耳など、もう1色 */
  accent: string;
  eye?: string;
}

const coats = (...pairs: [fur: string, accent: string, eye?: string][]): Coat[] =>
  pairs.map(([fur, accent, eye]) => ({ fur, accent, eye }));

const body = (fur: string) => shape('M28 98C18 70 28 52 50 52C72 52 82 70 72 98Z', fur);
const legs = (color: string) => line('M40 98v-12M60 98v-12', color, 3);
const eyes = (y: number, dx: number, color = DARK, r = 4) =>
  circle(50 - dx, y, r, color) + circle(50 + dx, y, r, color);

const TRUNK = 'M50 41C49 58 48 70 53 76C58 81 67 78 66 70';
const ANTLER = '#7A5238';

const ANIMAL_ART: Record<Animal, { coats: Coat[]; draw(coat: Coat): string }> = {
  cat: {
    coats: coats(
      ['#E8A45C', '#C97F3A'],
      ['#6E6A73', '#4F4B55', '#FFE9A8'],
      [CREAM, '#E3CDAE'],
      ['#B98B66', '#94694A'],
      ['#3F3B45', '#2B2830', '#FFE9A8'],
    ),
    draw: ({ fur, accent, eye }) => [
      line('M78 88C100 84 100 60 90 54', fur, 9),
      body(fur),
      shape('M20 34L18 4L40 16H60L82 4L80 34C82 54 68 62 50 62C32 62 18 54 20 34Z', fur),
      line('M44 16v9M50 15v12M56 16v9', accent, 4),
      eyes(38, 13, eye),
      shape('M46 45H54L50 50Z', '#E58A86'),
      legs(accent),
    ].join(''),
  },
  dog: {
    coats: coats(
      ['#D9A066', '#A86F3C'],
      ['#F7EBD6', '#B98355'],
      ['#8C6A52', '#5E4433'],
      ['#F2F0EC', '#4A4650'],
      ['#C9B8A4', '#8E7B67'],
    ),
    draw: ({ fur, accent }) => [
      line('M76 84C90 78 94 66 88 56', fur, 9),
      body(fur),
      oval(50, 34, 28, 27, fur),
      mirror(shape('M30 10C12 8 6 30 12 50C14 57 25 55 27 46C28 36 28 24 34 14Z', accent)),
      oval(50, 47, 14, 11, CREAM),
      oval(50, 41, 6, 4.5, DARK),
      line('M50 46v5M44 52C47 55 53 55 56 52', DARK, 2.5),
      shape('M47 54H53V59C53 63 47 63 47 59Z', '#E58A86'),
      eyes(32, 12),
      legs(accent),
    ].join(''),
  },
  elephant: {
    coats: coats(
      ['#9DB0C0', '#7C91A3'],
      ['#B7B2C4', '#948EA6'],
      ['#8FA5A0', '#6E8782'],
      ['#C2B8AE', '#9F9388'],
      ['#7F8FA6', '#627189'],
    ),
    draw: ({ fur, accent }) => [
      line('M76 80C84 80 88 86 88 92', accent, 4),
      body(fur),
      mirror(
        shape('M34 12C10 2 -2 22 4 42C8 56 26 56 34 46Z', fur) +
        shape('M30 19C16 13 8 24 11 38C14 47 25 47 30 41Z', '#E9B9BC'),
      ),
      legs(accent),
      oval(50, 32, 25, 25, fur),
      line(TRUNK, accent, 16),
      line(TRUNK, fur, 12),
      line('M45 53H54M44 61H53M46 69H54', accent, 2.2),
      mirror(line('M36 52C34 58 35 62 38 64', WHITE, 4.5)),
      eyes(32, 13),
    ].join(''),
  },
  lion: {
    coats: coats(
      ['#F0B95A', '#B8642E'],
      ['#E8C88A', '#8A5A3C'],
      ['#F3CC74', '#D9793A'],
      ['#D9A860', '#6B4A3A'],
      ['#F5E0B5', '#C99A5B'],
    ),
    draw: ({ fur, accent }) => {
      const mane = Array.from({ length: 12 }, (_, i) => {
        const angle = (i * Math.PI) / 6;
        const round = (n: number) => Math.round(n * 10) / 10;
        return circle(round(50 + 25 * Math.cos(angle)), round(35 + 25 * Math.sin(angle)), 10.5, accent);
      });
      return [
        line('M76 88C92 88 96 74 92 64', fur, 6),
        circle(91, 60, 7, accent),
        body(fur),
        ...mane,
        mirror(circle(31, 17, 7, fur)),
        circle(50, 36, 22, fur),
        oval(50, 46, 11, 8, CREAM),
        shape('M45 39H55L50 45Z', DARK),
        line('M50 45v3M45 49C48 52 52 52 55 49', DARK, 2.2),
        eyes(33, 11),
        legs(accent),
      ].join('');
    },
  },
  deer: {
    coats: coats(
      ['#C68A55', '#F3DFC1'],
      ['#A9714A', '#EBD3B2'],
      ['#D9A877', '#FFF1DC'],
      ['#8F6246', '#E0C5A5'],
      ['#BF9A78', '#F7E8D2'],
    ),
    draw: ({ fur, accent }) => [
      body(fur),
      ...[[38, 70], [62, 68], [33, 82], [67, 82], [50, 74]].map(([x, y]) => circle(x!, y!, 3, accent)),
      mirror(
        line('M41 24C36 18 34 10 34 2M36 14C30 14 25 10 23 4', ANTLER, 5) +
        shape('M32 30C20 20 8 22 6 28C10 38 24 42 32 38Z', fur) +
        shape('M28 31C20 26 13 26 11 29C15 34 22 36 28 35Z', accent),
      ),
      shape('M28 34C28 20 38 18 50 18C62 18 72 20 72 34C72 50 62 62 50 62C38 62 28 50 28 34Z', fur),
      oval(50, 53, 11, 9, accent),
      oval(50, 49, 6, 4.5, DARK),
      eyes(37, 13),
      legs(ANTLER),
    ].join(''),
  },
  bear: {
    coats: coats(
      ['#8A5F43', '#6B4630'],
      ['#5B4A45', '#423431'],
      ['#B98A5E', '#94683F'],
      ['#EDE7DC', '#CFC5B4'],
      ['#A06A4A', '#7C4D33'],
    ),
    draw: ({ fur, accent }) => [
      body(fur),
      mirror(circle(27, 15, 12, fur) + circle(27, 15, 6, accent)),
      oval(50, 35, 30, 27, fur),
      oval(50, 46, 14, 11, CREAM),
      oval(50, 41, 6, 4.5, DARK),
      line('M50 45v4M44 50C47 54 53 54 56 50', DARK, 2.5),
      eyes(31, 13),
      oval(50, 78, 12, 13, accent),
      legs(accent),
    ].join(''),
  },
  panda: {
    coats: coats(
      [WHITE, '#3F3B45'],
      [WHITE, '#6A4B3C'],
      [WHITE, '#4A5568'],
      [WHITE, '#2F2C33'],
      [WHITE, '#7A5A52'],
    ),
    draw: ({ fur, accent }) => [
      body(accent),
      oval(50, 80, 15, 15, fur),
      mirror(circle(25, 15, 12, accent)),
      oval(50, 36, 31, 27, fur),
      mirror(`<ellipse cx="36" cy="36" rx="8" ry="10" transform="rotate(28 36 36)" fill="${accent}"/>`),
      eyes(35, 12.5, WHITE, 3),
      oval(50, 47, 5.5, 4, DARK),
      line('M50 50v3M45 54C48 57 52 57 55 54', DARK, 2.3),
    ].join(''),
  },
  monkey: {
    coats: coats(
      ['#9A6A48', '#F3CFA8'],
      ['#6F5244', '#E9BE98'],
      ['#C08A56', '#FBE0BE'],
      ['#7D7470', '#F0C7B0'],
      ['#B5654A', '#F7D3B4'],
    ),
    draw: ({ fur, accent }) => [
      line('M74 88C96 90 100 68 88 64C80 62 78 72 85 74', fur, 6),
      body(fur),
      oval(50, 80, 12, 14, accent),
      mirror(circle(19, 36, 12, fur) + circle(19, 36, 7, accent)),
      oval(50, 33, 29, 27, fur),
      shape('M44 12C46 4 54 2 58 5C54 6 54 9 56 12Z', fur),
      shape('M50 24C42 14 26 20 28 34C29 40 32 42 32 46C33 56 42 59 50 59C58 59 67 56 68 46C68 42 71 40 72 34C74 20 58 14 50 24Z', accent),
      eyes(35, 10),
      circle(47, 44, 1.6, DARK),
      circle(53, 44, 1.6, DARK),
      line('M42 49C46 54 54 54 58 49', DARK, 2.5),
    ].join(''),
  },
};

/** color は色違いの番号。用意した数を超えたら最初に戻る。 */
export function animalSvg(id: Animal, color: number): string {
  const { coats: options, draw } = ANIMAL_ART[id];
  return draw(options[color % options.length]!);
}
