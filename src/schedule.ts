import { TUNING } from './config';

/** 0以上1未満の乱数 */
export type Rng = () => number;

export interface Drop {
  id: number;
  column: number;
  spawnAt: number;
  landAt: number;
}

export interface DropSource {
  next(): Drop;
}

function ramp(t: number, { start, min }: { start: number; min: number }): number {
  return min + (start - min) * Math.exp(-t / TUNING.rampSeconds);
}

export function fallTimeAt(t: number): number {
  return ramp(t, TUNING.fall);
}

export function intervalAt(t: number): number {
  return ramp(t, TUNING.interval);
}

/** ランダムに見えて、必ず前の列から間に合う落とし方を作る。 */
export function createSchedule(columns: number, rng: Rng): DropSource {
  const { reach, interval } = TUNING;
  const allColumns = Array.from({ length: columns }, (_, c) => c);
  let prev: Drop | null = null;

  return {
    next() {
      let landAt = TUNING.firstDropDelay + fallTimeAt(0);
      let candidates = allColumns;
      if (prev) {
        const from = prev.column;
        const gap = intervalAt(prev.landAt) * (1 + interval.jitter * (rng() * 2 - 1));
        landAt = prev.landAt + gap;
        candidates = allColumns.filter(
          c => gap >= reach.base + reach.perColumn * Math.abs(c - from),
        );
      }
      const column = candidates[Math.floor(rng() * candidates.length)]!;
      prev = { id: prev ? prev.id + 1 : 0, column, spawnAt: landAt - fallTimeAt(landAt), landAt };
      return prev;
    },
  };
}
