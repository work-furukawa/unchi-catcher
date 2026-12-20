import { TUNING } from './config';

/** 指の移動量を列の移動に変える。置いた位置は関係しない。 */
export class SlideTracker {
  #active: number | null = null;
  /** ここから1列分動くと、隣の列に移る */
  #anchor = 0;
  #lastX = 0;
  readonly #columns: number;
  #step: number;

  constructor(columns: number, columnWidthPx: number) {
    this.#columns = columns;
    this.#step = Math.min(columnWidthPx, TUNING.slideStepMaxPx);
  }

  down(id: number, x: number): void {
    if (this.#active === null) this.#track(id, x);
  }

  /** 今の列を受け取り、移動先の列を返す */
  move(id: number, x: number, column: number): number {
    if (this.#active === null) this.#track(id, x);
    if (this.#active !== id) return column;
    this.#lastX = x;

    const steps = Math.trunc((x - this.#anchor) / this.#step);
    const target = Math.min(Math.max(column + steps, 0), this.#columns - 1);
    this.#anchor += steps * this.#step;

    // 端より外へ動かした分は捨て、逆向きにすぐ反応できるようにする
    const beyondLeft = target === 0 && x < this.#anchor;
    const beyondRight = target === this.#columns - 1 && x > this.#anchor;
    if (target !== column + steps || beyondLeft || beyondRight) this.#anchor = x;
    return target;
  }

  up(id: number): void {
    if (this.#active === id) this.#active = null;
  }

  cancel(): void {
    this.#active = null;
  }

  setColumnWidth(px: number): void {
    this.#step = Math.min(px, TUNING.slideStepMaxPx);
    this.#anchor = this.#lastX;
  }

  #track(id: number, x: number): void {
    this.#active = id;
    this.#anchor = x;
    this.#lastX = x;
  }
}

type Direction = -1 | 1;

/** 矢印キーの長押し。ブラウザの自動入力は環境で速さが違うため使わない。 */
export class KeyRepeater {
  /** 押している向き（後から押したものが末尾） */
  #held: Direction[] = [];
  #nextAt = 0;

  /** 動かす列数を返す。now は秒。 */
  press(dir: Direction, now: number): number {
    if (this.#held.includes(dir)) return 0;
    this.#held.push(dir);
    this.#nextAt = now + TUNING.keyRepeatDelay;
    return dir;
  }

  release(dir: Direction): void {
    this.#held = this.#held.filter(d => d !== dir);
  }

  take(now: number): number {
    const dir = this.#held.at(-1);
    if (dir === undefined || now < this.#nextAt) return 0;
    const steps = 1 + Math.floor((now - this.#nextAt) / TUNING.keyRepeat);
    this.#nextAt += steps * TUNING.keyRepeat;
    return dir * steps;
  }

  reset(): void {
    this.#held = [];
  }
}

export function columnAt(x: number, left: number, width: number, columns: number): number {
  const column = Math.floor(((x - left) / width) * columns);
  return Math.min(Math.max(column, 0), columns - 1);
}
