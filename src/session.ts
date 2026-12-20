import { columnsOf, TUNING, type Difficulty } from './config';
import { Game, type GameEvent } from './game';
import type { DropSource } from './schedule';
import type { Store } from './storage';

export type Phase = 'title' | 'settings' | 'playing' | 'paused' | 'autoPaused' | 'countdown' | 'ending' | 'result';
export type SessionEvent = GameEvent | { type: 'newBest' };

/** 画面の流れ。今の画面で意味を持たない操作は無視する。 */
export class Session {
  #phase: Phase = 'title';
  /** 今の画面になってからの秒数 */
  #elapsed = Infinity;
  #difficulty: Difficulty | null = null;
  #game: Game | null = null;
  #isNewBest = false;
  readonly #store: Store;
  readonly #makeSource: (columns: number) => DropSource;

  constructor(store: Store, makeSource: (columns: number) => DropSource) {
    this.#store = store;
    this.#makeSource = makeSource;
  }

  get phase() { return this.#phase; }
  get difficulty() { return this.#difficulty; }
  get game() { return this.#game; }
  get isNewBest() { return this.#isNewBest; }
  get best() { return this.#difficulty && this.#store.best(this.#difficulty); }
  get countdown() {
    return this.#phase === 'countdown' ? Math.ceil(TUNING.countdownSeconds - this.#elapsed) : 0;
  }
  get resultReady() {
    return this.#phase === 'result' && this.#elapsed >= TUNING.tapGuard;
  }
  /** 「設定」の連打で、開いた直後に同じ位置の選択肢が押されるのを防ぐ */
  get settingsReady() {
    return this.#phase === 'settings' && this.#elapsed >= TUNING.tapGuard;
  }
  get showHint() { return this.#phase === 'playing' && !this.#store.hintSeen; }

  start(d: Difficulty): void {
    if (this.#titleReady()) this.#begin(d);
  }

  openSettings(): void {
    if (this.#titleReady()) this.#enter('settings');
  }

  closeSettings(): void {
    if (this.#phase === 'settings') this.#enter('title');
  }

  restart(): void {
    if (this.#canLeave() && this.#difficulty) this.#begin(this.#difficulty);
  }

  quit(): void {
    if (this.#canLeave()) this.#enter('title');
  }

  pause(): void {
    if (this.#isRunning()) this.#enter('paused');
  }

  resume(): void {
    if (this.#isPaused()) this.#enter('countdown');
  }

  togglePause(): void {
    if (this.#isPaused()) this.resume();
    else this.pause();
  }

  /** 別のアプリやタブに移ったとき */
  hide(): void {
    if (this.#isRunning()) this.#enter('autoPaused');
  }

  /** 戻ってきたとき。手動の一時停止は続ける。 */
  show(): void {
    if (this.#phase === 'autoPaused') this.#enter('countdown');
  }

  moveTo(column: number): void {
    if (this.#phase !== 'playing' || !this.#game) return;
    const before = this.#game.column;
    this.#game.moveTo(column);
    if (this.#game.column !== before && !this.#store.hintSeen) this.#store.hintSeen = true;
    this.#recordBest(this.#game.score);
  }

  tick(dt: number): SessionEvent[] {
    const step = Math.min(dt, TUNING.maxFrame);
    this.#elapsed += step;

    switch (this.#phase) {
      case 'playing':
        return this.#play(step);
      case 'countdown':
        if (this.#elapsed >= TUNING.countdownSeconds) this.#enter('playing');
        return [];
      case 'ending':
        if (this.#elapsed < TUNING.endingSeconds) return [];
        this.#enter('result');
        return this.#isNewBest ? [{ type: 'newBest' }] : [];
      default:
        return [];
    }
  }

  #play(step: number): SessionEvent[] {
    const game = this.#game!;
    game.advance(step);
    this.#recordBest(game.score);
    if (game.isOver) this.#enter('ending');
    return game.takeEvents();
  }

  #recordBest(score: number): void {
    if (score <= (this.best ?? 0)) return;
    this.#store.saveBest(this.#difficulty!, score);
    this.#isNewBest = true;
  }

  #begin(d: Difficulty): void {
    const columns = columnsOf(d);
    this.#difficulty = d;
    this.#game = new Game(columns, this.#makeSource(columns));
    this.#isNewBest = false;
    this.#enter('playing');
  }

  #enter(phase: Phase): void {
    this.#phase = phase;
    this.#elapsed = 0;
  }

  /** 戻った直後の連打で、同じ位置にあるボタンが押されるのを防ぐ（最初の表示では待たない） */
  #titleReady(): boolean {
    return this.#phase === 'title' && this.#elapsed >= TUNING.tapGuard;
  }

  #isRunning(): boolean {
    return this.#phase === 'playing' || this.#phase === 'countdown';
  }

  #isPaused(): boolean {
    return this.#phase === 'paused' || this.#phase === 'autoPaused';
  }

  #canLeave(): boolean {
    return this.#isPaused() || this.resultReady;
  }
}
