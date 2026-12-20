import { STAGE } from './layout';

// 採用デザイン「昼下がりの塀」の絵。背景以外は 100×100 の枠に描く。

const rect = (x: number, y: number, w: number, h: number, fill: string, rx = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${rx}"/>`;
const circle = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
const line = (d: string, color: string, width: number) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** 線が枠から少しはみ出す絵があるため、周りに余白を付ける */
export const SPRITE_PAD = 5;
const SPRITE_PIXELS = 440;

const DARK = '#3A2E2A';
const SKIN = '#F1C9A5';
const CREAM = '#FFF6E6';

const CATS = [
  { fur: '#E8A45C', stripe: '#C97F3A', eye: DARK },
  { fur: '#6E6A73', stripe: '#4F4B55', eye: '#FFE9A8' },
  { fur: CREAM, stripe: '#E3CDAE', eye: DARK },
  { fur: '#B98B66', stripe: '#94694A', eye: DARK },
  { fur: '#3F3B45', stripe: '#2B2830', eye: '#FFE9A8' },
];

function background(): string {
  const { width, height } = STAGE;
  const bricks = [0, 1, 2, 3, 4].map(i => rect(i * 58 - 10, 144, 2, 14, '#BFA988'));
  const grass = Array.from({ length: 9 }, (_, i) =>
    line(`M${14 + i * 31} 492l-3 -9m3 9l4 -8`, '#5F9670', 2));
  return [
    rect(0, 0, width, height, '#CDE7E3'),
    circle(222, 92, 20, '#FFF3C9'),
    shape('M0 330C60 300 110 322 160 306C210 292 240 306 270 298V470H0Z', '#B3D8BE'),
    rect(0, 136, width, 22, '#D9C7AE'),
    rect(0, 134, width, 6, '#EFE1CB'),
    ...bricks,
    shape('M0 462C70 454 200 454 270 462V520H0Z', '#7FB38A'),
    ...grass,
  ].join('');
}

function cat({ fur, stripe, eye }: (typeof CATS)[number]): string {
  return [
    line('M78 88C100 84 100 60 90 54', fur, 9),
    shape('M28 98C18 70 28 52 50 52C72 52 82 70 72 98Z', fur),
    shape('M20 34L18 4L40 16H60L82 4L80 34C82 54 68 62 50 62C32 62 18 54 20 34Z', fur),
    line('M44 16v9M50 15v12M56 16v9', stripe, 4),
    circle(37, 38, 4, eye),
    circle(63, 38, 4, eye),
    shape('M46 45H54L50 50Z', '#E58A86'),
    line('M40 98v-12M60 98v-12', stripe, 3),
  ].join('');
}

function poop(): string {
  return [
    shape('M50 8C62 18 66 26 62 36C76 38 80 50 74 58C92 62 92 88 72 88H28C8 88 8 62 26 58C20 48 26 38 40 37C50 32 54 20 50 8Z', '#8A5A3B'),
    line('M36 48C44 52 54 51 62 47', '#B27F57', 5),
    line('M28 70C40 75 58 75 70 69', '#B27F57', 5),
  ].join('');
}

function sweeper(): string {
  return [
    shape('M6 4H94L86 22H14Z', '#E9694F'),
    line('M18 22L24 50M82 22L76 50', SKIN, 8),
    circle(50, 42, 15, SKIN),
    shape('M24 36C34 33 66 33 76 36L64 30C62 18 38 18 36 30Z', '#E7C25A'),
    circle(44, 43, 2.2, DARK),
    circle(56, 43, 2.2, DARK),
    line('M45 49C48 52 52 52 55 49', DARK, 2),
    shape('M32 58H68L72 86H28Z', '#4C7A9C'),
    shape('M40 58H60V74H40Z', CREAM),
    rect(33, 84, 13, 14, '#3F4A52', 4),
    rect(54, 84, 13, 14, '#3F4A52', 4),
  ].join('');
}

function dataUrl(body: string, viewBox: string, width: number, height: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}">${body}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const spriteUrl = (body: string) => {
  const size = 100 + SPRITE_PAD * 2;
  return dataUrl(body, `${-SPRITE_PAD} ${-SPRITE_PAD} ${size} ${size}`, SPRITE_PIXELS, SPRITE_PIXELS);
};

export const CAT_URLS: readonly string[] = CATS.map(c => spriteUrl(cat(c)));

export interface Sprites {
  background: HTMLImageElement;
  cats: HTMLImageElement[];
  poop: HTMLImageElement;
  sweeper: HTMLImageElement;
}

function load(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('絵を読み込めませんでした'));
    image.src = url;
  });
}

export async function loadSprites(): Promise<Sprites> {
  const { width, height } = STAGE;
  const [backgroundImage, poopImage, sweeperImage, ...cats] = await Promise.all([
    load(dataUrl(background(), `0 0 ${width} ${height}`, width * 4, height * 4)),
    load(spriteUrl(poop())),
    load(spriteUrl(sweeper())),
    ...CAT_URLS.map(load),
  ]);
  return { background: backgroundImage!, poop: poopImage!, sweeper: sweeperImage!, cats };
}
