import { BACK_COLORS } from './art/backs';
import { TUNING } from './config';
import type { Game, GameEvent } from './game';
import { columnCenter, dropY, GROUND_Y, layoutFor, STAGE } from './layout';
import type { Look } from './look';
import { fallTimeAt } from './schedule';
import { SPRITE_PAD, type Sprites } from './sprites';

const FONT = 'system-ui, -apple-system, "Hiragino Sans", "Noto Sans JP", sans-serif';
const MAX_DPR = 3;

const PLUS_SECONDS = 0.6;
const SPLAT_SECONDS = 0.5;
const SHAKE_SECONDS = 0.25;
const BOUNCE_SECONDS = 0.18;

interface Baked {
  background: HTMLCanvasElement;
  animals: HTMLCanvasElement[];
  poop: HTMLCanvasElement;
  missIcon: HTMLCanvasElement;
  sweeper: HTMLCanvasElement;
}

interface Plus { column: number; age: number }
/** 拾えなかったうんち。地面まで落ちてからつぶれる。 */
interface Fallen { column: number; y: number; speed: number; splatAge: number }

/** プレイ画面を描く。ゲームの状態は変えない。 */
export class Scene {
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  readonly #sprites: Sprites;
  readonly #reducedMotion: () => boolean;
  /** 論理座標1あたりの実際の画素数 */
  #pixels = 1;
  #columns = 0;
  #look: Look = { person: 'farmer', animal: 'cat', back: 'wall' };
  #baked: Baked | null = null;

  #sweeperFrom = 0;
  #sweeperTo = 0;
  #sweeperAge = Infinity;
  #bounceAge = Infinity;
  #shakeAge = Infinity;
  #plus: Plus[] = [];
  #fallen: Fallen[] = [];

  constructor(canvas: HTMLCanvasElement, sprites: Sprites, reducedMotion: () => boolean) {
    this.#canvas = canvas;
    this.#ctx = canvas.getContext('2d')!;
    this.#sprites = sprites;
    this.#reducedMotion = reducedMotion;
  }

  resize(cssWidth: number, cssHeight: number, dpr: number): void {
    const ratio = Math.min(dpr, MAX_DPR);
    this.#canvas.width = Math.max(1, Math.round(cssWidth * ratio));
    this.#canvas.height = Math.max(1, Math.round(cssHeight * ratio));
    this.#pixels = this.#canvas.width / STAGE.width;
    this.#baked = null;
  }

  /** 新しいゲームを始めるとき、前の演出を消す */
  reset(game: Game, look: Look): void {
    this.#baked = null;
    this.#columns = game.columns;
    this.#look = look;
    this.#sweeperTo = this.#sweeperFrom = columnCenter(game.column, game.columns);
    this.#sweeperAge = this.#bounceAge = this.#shakeAge = Infinity;
    this.#plus = [];
    this.#fallen = [];
  }

  draw(game: Game, best: number | null, events: readonly GameEvent[], dt: number): void {
    const baked = (this.#baked ??= this.#bake());
    for (const event of events) this.#react(event, game);
    this.#animate(dt);

    const ctx = this.#ctx;
    ctx.setTransform(this.#pixels, 0, 0, this.#pixels, 0, 0);
    ctx.clearRect(0, 0, STAGE.width, STAGE.height);
    ctx.save();
    ctx.translate(this.#shakeOffset(), 0);
    ctx.drawImage(baked.background, 0, 0, STAGE.width, STAGE.height);
    this.#drawAnimals(game, baked);
    this.#drawDrops(game, baked);
    this.#drawFallen(baked);
    this.#drawSweeper(game, baked);
    this.#drawPlus();
    ctx.restore();
    this.#drawHud(game, best, baked);
  }

  #react(event: GameEvent, game: Game): void {
    const { dropStartY, dropCatchY } = layoutFor(this.#columns);
    if (event.type === 'catch') {
      this.#bounceAge = 0;
      this.#plus.push({ column: event.column, age: 0 });
    } else if (event.type === 'miss') {
      this.#shakeAge = 0;
      const speed = (dropCatchY - dropStartY) / fallTimeAt(game.time);
      const y = dropCatchY + speed * TUNING.catchGrace;
      this.#fallen.push({ column: event.column, y, speed, splatAge: 0 });
    }
  }

  #animate(dt: number): void {
    this.#sweeperAge += dt;
    this.#bounceAge += dt;
    this.#shakeAge += dt;
    for (const p of this.#plus) p.age += dt;
    this.#plus = this.#plus.filter(p => p.age < PLUS_SECONDS);

    const floor = this.#fallenFloor();
    for (const f of this.#fallen) {
      if (f.y < floor) f.y = Math.min(f.y + f.speed * dt, floor);
      else f.splatAge += dt;
    }
    this.#fallen = this.#fallen.filter(f => f.splatAge < SPLAT_SECONDS);
  }

  #fallenFloor(): number {
    return GROUND_Y - layoutFor(this.#columns).poopSize * 0.88;
  }

  #shakeOffset(): number {
    if (this.#shakeAge >= SHAKE_SECONDS || this.#reducedMotion()) return 0;
    return Math.sin(this.#shakeAge * 70) * 4 * (1 - this.#shakeAge / SHAKE_SECONDS);
  }

  #drawAnimals(game: Game, baked: Baked): void {
    const { catSize, catTop } = layoutFor(this.#columns);
    for (let c = 0; c < this.#columns; c++) {
      const about = game.drops.some(
        d => d.column === c && game.time < d.spawnAt && game.time >= d.spawnAt - TUNING.telegraph,
      );
      const wiggle = about ? Math.sin(game.time * 75) * catSize * 0.045 : 0;
      const x = columnCenter(c, this.#columns) - catSize / 2 + wiggle;
      this.#sprite(baked.animals[c % baked.animals.length]!, x, catTop, catSize, catSize);
    }
  }

  #drawDrops(game: Game, baked: Baked): void {
    const { poopSize } = layoutFor(this.#columns);
    for (const d of game.drops) {
      if (game.time < d.spawnAt) continue;
      const x = columnCenter(d.column, this.#columns) - poopSize / 2;
      this.#sprite(baked.poop, x, dropY(d, game.time, this.#columns), poopSize, poopSize);
    }
  }

  #drawFallen(baked: Baked): void {
    const { poopSize } = layoutFor(this.#columns);
    const floor = this.#fallenFloor();
    for (const f of this.#fallen) {
      const squash = Math.min(f.splatAge / 0.1, 1);
      const width = poopSize * (1 + squash * 0.35);
      const height = poopSize * (1 - squash * 0.5);
      const y = f.y < floor ? f.y : GROUND_Y - height * 0.88;
      this.#ctx.globalAlpha = 1 - (f.splatAge / SPLAT_SECONDS) ** 3;
      this.#sprite(baked.poop, columnCenter(f.column, this.#columns) - width / 2, y, width, height);
    }
    this.#ctx.globalAlpha = 1;
  }

  #sweeperX(): number {
    const t = Math.min(this.#sweeperAge / TUNING.sweeperTween, 1);
    return this.#sweeperFrom + (this.#sweeperTo - this.#sweeperFrom) * (1 - (1 - t) ** 2);
  }

  #drawSweeper(game: Game, baked: Baked): void {
    const to = columnCenter(game.column, this.#columns);
    if (to !== this.#sweeperTo) {
      this.#sweeperFrom = this.#sweeperX();
      this.#sweeperTo = to;
      this.#sweeperAge = 0;
    }
    const { sweeperSize } = layoutFor(this.#columns);
    const bounce = this.#bounceAge < BOUNCE_SECONDS
      ? Math.sin((this.#bounceAge / BOUNCE_SECONDS) * Math.PI) * 0.1
      : 0;
    const height = sweeperSize * (1 - bounce);
    const width = sweeperSize * (1 + bounce * 0.5);
    this.#sprite(baked.sweeper, this.#sweeperX() - width / 2, GROUND_Y - height, width, height);
  }

  #drawPlus(): void {
    const ctx = this.#ctx;
    const { sweeperTop } = layoutFor(this.#columns);
    ctx.font = `800 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#FFFFFF';
    ctx.fillStyle = BACK_COLORS[this.#look.back].ink;
    for (const p of this.#plus) {
      const t = p.age / PLUS_SECONDS;
      const x = columnCenter(p.column, this.#columns);
      const y = sweeperTop - 8 - t * 28;
      ctx.globalAlpha = 1 - t ** 2;
      ctx.strokeText('+1', x, y);
      ctx.fillText('+1', x, y);
    }
    ctx.globalAlpha = 1;
  }

  #drawHud(game: Game, best: number | null, baked: Baked): void {
    const ctx = this.#ctx;
    ctx.fillStyle = BACK_COLORS[this.#look.back].ink;
    ctx.textAlign = 'left';
    ctx.font = `700 28px ${FONT}`;
    ctx.fillText(String(game.score), 16, 36);
    ctx.font = `400 11px ${FONT}`;
    ctx.fillText(`ベスト ${best ?? '-'}`, 16, 52);
    for (let i = 0; i < TUNING.maxMisses; i++) {
      ctx.globalAlpha = i < game.misses ? 1 : 0.25;
      this.#sprite(baked.missIcon, 140 + i * 25, 16, 22, 22);
    }
    ctx.globalAlpha = 1;
  }

  /** 余白付きで用意した絵を、余白を除いた枠が指定の位置に来るように描く */
  #sprite(image: HTMLCanvasElement, x: number, y: number, width: number, height: number): void {
    const px = (width * SPRITE_PAD) / 100;
    const py = (height * SPRITE_PAD) / 100;
    this.#ctx.drawImage(image, x - px, y - py, width + px * 2, height + py * 2);
  }

  #bake(): Baked {
    const { catSize, poopSize, sweeperSize } = layoutFor(this.#columns);
    const bake = (image: HTMLImageElement, width: number, height: number) => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(width * this.#pixels);
      canvas.height = Math.ceil(height * this.#pixels);
      canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas;
    };
    const square = (image: HTMLImageElement, size: number) => {
      const padded = size * (1 + (SPRITE_PAD * 2) / 100);
      return bake(image, padded, padded);
    };
    const { backs, animals, people, poop } = this.#sprites;
    const { person, animal, back } = this.#look;
    return {
      background: bake(backs[back], STAGE.width, STAGE.height),
      animals: animals[animal].map(image => square(image, catSize)),
      poop: square(poop, poopSize),
      missIcon: square(poop, 22),
      sweeper: square(people[person], sweeperSize),
    };
  }
}
