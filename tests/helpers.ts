import type { Drop, DropSource, Rng } from '../src/schedule';
import type { Backend } from '../src/storage';

/** mulberry32 */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drop(id: number, column: number, landAt: number): Drop {
  return { id, column, spawnAt: landAt - 1, landAt };
}

/** 渡した順に返し、尽きたら永遠に落ちてこない */
export function fixed(drops: Drop[]): DropSource {
  let i = 0;
  return {
    next: () => drops[i++] ?? { id: i, column: 0, spawnAt: Infinity, landAt: Infinity },
  };
}

export function memory(initial?: string): Backend {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set('poo-sweeper:v1', initial);
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
}
