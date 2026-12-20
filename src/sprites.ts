import { ANIMAL_COLORS, animalSvg } from './art/animals';
import { backSvg } from './art/backs';
import { line, shape } from './art/draw';
import { personSvg } from './art/people';
import { STAGE } from './layout';
import { ANIMALS, BACKS, PEOPLE, type Animal, type Back, type Person } from './look';

/** 線が枠から少しはみ出す絵があるため、周りに余白を付ける */
export const SPRITE_PAD = 5;
const SPRITE_PIXELS = 440;

const POOP = [
  shape('M50 8C62 18 66 26 62 36C76 38 80 50 74 58C92 62 92 88 72 88H28C8 88 8 62 26 58C20 48 26 38 40 37C50 32 54 20 50 8Z', '#8A5A3B'),
  line('M36 48C44 52 54 51 62 47', '#B27F57', 5),
  line('M28 70C40 75 58 75 70 69', '#B27F57', 5),
].join('');

function dataUrl(body: string, viewBox: string, width: number, height: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}">${body}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const spriteUrl = (body: string) => {
  const size = 100 + SPRITE_PAD * 2;
  return dataUrl(body, `${-SPRITE_PAD} ${-SPRITE_PAD} ${size} ${size}`, SPRITE_PIXELS, SPRITE_PIXELS);
};

export const animalUrl = (id: Animal, color: number) => spriteUrl(animalSvg(id, color));
export const personUrl = (id: Person) => spriteUrl(personSvg(id));
export const backUrl = (id: Back) =>
  dataUrl(backSvg(id), `0 0 ${STAGE.width} ${STAGE.height}`, STAGE.width * 4, STAGE.height * 4);

export interface Sprites {
  backs: Record<Back, HTMLImageElement>;
  /** 色違いの順 */
  animals: Record<Animal, HTMLImageElement[]>;
  people: Record<Person, HTMLImageElement>;
  poop: HTMLImageElement;
}

function load(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('絵を読み込めませんでした'));
    image.src = url;
  });
}

async function loadAll<Id extends string, T>(
  items: readonly { id: Id }[],
  loadOne: (id: Id) => Promise<T>,
): Promise<Record<Id, T>> {
  const entries = await Promise.all(items.map(async ({ id }) => [id, await loadOne(id)] as const));
  return Object.fromEntries(entries) as Record<Id, T>;
}

export async function loadSprites(): Promise<Sprites> {
  const colors = Array.from({ length: ANIMAL_COLORS }, (_, i) => i);
  const [backs, animals, people, poop] = await Promise.all([
    loadAll(BACKS, id => load(backUrl(id))),
    loadAll(ANIMALS, id => Promise.all(colors.map(c => load(animalUrl(id, c))))),
    loadAll(PEOPLE, id => load(personUrl(id))),
    load(spriteUrl(POOP)),
  ]);
  return { backs, animals, people, poop };
}
