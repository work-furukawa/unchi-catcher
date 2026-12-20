import { TUNING } from './config';
import type { Drop, DropSource } from './schedule';

export type GameEvent =
  | { type: 'catch' | 'miss'; column: number; at: number }
  | { type: 'over'; at: number };

/** 小数の誤差で境界の判定がぶれないための許容差 */
const EPS = 1e-9;

/** 1プレイ分の状態。画面、時計、保存には触れない。 */
export class Game {
  #time = 0;
  #score = 0;
  #misses = 0;
  #column: number;
  /** 予告中、落下中、着地後の猶予中のうんち（着地順） */
  #drops: Drop[] = [];
  #upcoming: Drop;
  #events: GameEvent[] = [];
  readonly #source: DropSource;

  constructor(readonly columns: number, source: DropSource) {
    this.#source = source;
    this.#column = Math.floor((columns - 1) / 2);
    this.#upcoming = source.next();
    this.#announce();
  }

  get time() { return this.#time; }
  get score() { return this.#score; }
  get misses() { return this.#misses; }
  get column() { return this.#column; }
  get isOver() { return this.#misses >= TUNING.maxMisses; }
  get drops(): readonly Drop[] { return this.#drops; }

  moveTo(column: number): void {
    if (this.isOver) return;
    this.#column = Math.min(Math.max(column, 0), this.columns - 1);
    // 着地済みで残っているのは猶予内のものだけなので、移動先にあれば拾える
    this.#settle();
  }

  advance(dt: number): void {
    if (this.isOver) return;
    this.#time += dt;
    this.#announce();
    this.#settle();
  }

  takeEvents(): GameEvent[] {
    const events = this.#events;
    this.#events = [];
    return events;
  }

  #announce(): void {
    while (this.#upcoming.spawnAt - TUNING.telegraph <= this.#time) {
      this.#drops.push(this.#upcoming);
      this.#upcoming = this.#source.next();
    }
  }

  #settle(): void {
    const remaining: Drop[] = [];
    for (const drop of this.#drops) {
      const { column, landAt } = drop;
      const deadline = landAt + TUNING.catchGrace;
      if (this.isOver || landAt > this.#time + EPS) {
        remaining.push(drop);
      } else if (column === this.#column) {
        this.#score++;
        this.#events.push({ type: 'catch', column, at: this.#time });
      } else if (this.#time > deadline + EPS) {
        this.#misses++;
        this.#events.push({ type: 'miss', column, at: this.#time });
        if (this.isOver) this.#events.push({ type: 'over', at: this.#time });
      } else {
        remaining.push(drop);
      }
    }
    this.#drops = remaining;
  }
}
