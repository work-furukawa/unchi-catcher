import './style.css';
import { BACK_COLORS } from './art/backs';
import { TUNING } from './config';
import type { Game } from './game';
import { columnAt, KeyRepeater, SlideTracker } from './input';
import { fitStage, layoutFor, STAGE } from './layout';
import { decideLook, type Look } from './look';
import { createSchedule } from './schedule';
import { Scene } from './scene';
import { createScreens } from './screens';
import { Session, type SessionEvent } from './session';
import { createSound } from './sound';
import { loadSprites, type Sprites } from './sprites';
import { createStore } from './storage';

/** 画面に戻ってから自動で再開するまでの待ち時間。この間のボタン操作を優先する。 */
const RESUME_DELAY_MS = 200;

const app = document.querySelector<HTMLDivElement>('#app')!;

loadSprites().then(run, () => {
  app.textContent = '読み込めませんでした。ページを再読み込みしてください。';
});

function run(sprites: Sprites): void {
  const stage = document.createElement('div');
  stage.id = 'stage';
  const canvas = document.createElement('canvas');
  stage.append(canvas);
  app.append(stage);

  const store = createStore(() => window.localStorage);
  const session = new Session(store, columns => createSchedule(columns, Math.random));
  const sound = createSound(() => new AudioContext(), () => store.soundOn);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const scene = new Scene(canvas, sprites, () => reducedMotion.matches);
  const keys = new KeyRepeater();
  const screens = createScreens(app, {
    start: d => session.start(d),
    restart: () => session.restart(),
    pause: () => session.pause(),
    resume: () => session.resume(),
    quit: () => session.quit(),
    toggleSound() {
      store.soundOn = !store.soundOn;
      void sound.unlock().then(() => sound.play('catch'));
    },
    openSettings: () => session.openSettings(),
    closeSettings: () => session.closeSettings(),
    choose(key, value) {
      const reroll = value === 'random' && store.choice[key] !== 'random';
      store.choose(key, value);
      // 別のタブでの変更も含めて反映する。「おまかせ」は、今切り替えた項目だけ選び直す
      const next = decideLook(store.choice, look, Math.random);
      const keep = (k: keyof Look) => store.choice[k] === 'random' && !(k === key && reroll);
      wear({
        person: keep('person') ? look.person : next.person,
        animal: keep('animal') ? look.animal : next.animal,
        back: keep('back') ? look.back : next.back,
      });
    },
  });

  let look = decideLook(store.choice, null, Math.random);

  function wear(next: Look): void {
    look = next;
    const { ink, ledge, bands } = BACK_COLORS[look.back];
    const at = (y: number) => `calc(var(--stage-top) + var(--stage-height) * ${y / STAGE.height})`;
    const stops = bands.map((band, i) => `${band.color} ${at(bands[i - 1]?.until ?? 0)} ${at(band.until)}`);
    const page = document.documentElement.style;
    page.setProperty('--ink', ink);
    page.setProperty('--ledge', ledge);
    page.setProperty('--sky', bands[0]!.color);
    page.setProperty('--scenery', `linear-gradient(${stops.join(', ')})`);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bands[0]!.color);
    Object.assign(app.dataset, look);
  }
  wear(look);

  let view = fitStage(1, 1);
  let game: Game | null = null;
  let slide = new SlideTracker(1, 1);
  const columnWidthPx = (columns: number) => layoutFor(columns).columnWidth * view.scale;

  function resize(): void {
    const { width, height, top } = app.getBoundingClientRect();
    view = fitStage(width, height);
    Object.assign(stage.style, {
      left: `${view.left}px`,
      top: `${view.top}px`,
      width: `${view.width}px`,
      height: `${view.height}px`,
    });
    const page = document.documentElement.style;
    page.setProperty('--stage-top', `${top + view.top}px`);
    page.setProperty('--stage-height', `${view.height}px`);
    page.setProperty('--pause-left', `${view.left + 239.5 * view.scale - 24}px`);
    page.setProperty('--pause-top', `${view.top + 27 * view.scale - 24}px`);
    scene.resize(view.width, view.height, window.devicePixelRatio);
    if (game) {
      slide.setColumnWidth(columnWidthPx(game.columns));
      // 大きさを変えるとCanvasが消えるため、次のフレームを待たずに描き直す
      if (!stage.hidden) scene.draw(game, session.best, [], 0);
    }
  }

  // --- 指とマウス ---
  /** ボタンの上で触れ始めた指。掃除人は動かさない。 */
  const ignored = new Set<number>();

  window.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    if (e.target instanceof Element && e.target.closest('button')) ignored.add(e.pointerId);
    else if (session.phase === 'playing') slide.down(e.pointerId, e.clientX);
  });
  window.addEventListener('pointermove', e => {
    if (session.phase !== 'playing' || !game) return;
    if (e.pointerType === 'mouse') {
      const { left, width } = stage.getBoundingClientRect();
      session.moveTo(columnAt(e.clientX, left, width, game.columns));
    } else if (e.buttons !== 0 && !ignored.has(e.pointerId)) {
      session.moveTo(slide.move(e.pointerId, e.clientX, game.column));
    }
  });
  const lift = (e: PointerEvent) => {
    ignored.delete(e.pointerId);
    slide.up(e.pointerId);
  };
  window.addEventListener('pointerup', lift);
  window.addEventListener('pointercancel', lift);

  // --- キー ---
  const now = () => performance.now() / 1000;
  const directionOf = (key: string) => (key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : null);
  const moveBy = (steps: number) => {
    if (steps !== 0 && game) session.moveTo(game.column + steps);
  };

  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const dir = directionOf(e.key);
    if (dir !== null) {
      if (session.phase !== 'playing') return;
      e.preventDefault();
      moveBy(keys.press(dir, now()));
    } else if (!e.repeat && (e.key === 'Escape' || e.key.toLowerCase() === 'p')) {
      if (session.phase === 'settings') session.closeSettings();
      else session.togglePause();
    }
  });
  window.addEventListener('keyup', e => {
    const dir = directionOf(e.key);
    if (dir !== null) keys.release(dir);
  });

  // 音はタップやキー操作の中でしか有効にできない
  for (const type of ['pointerup', 'keydown'] as const) window.addEventListener(type, () => void sound.unlock());

  // --- 画面を離れたとき ---
  const isPhone = matchMedia('(pointer: coarse)');
  let resumeTimer = 0;
  let buttonPressedAt = -Infinity;

  const leave = () => {
    clearTimeout(resumeTimer);
    buttonPressedAt = -Infinity;
    session.hide();
  };
  const comeBack = () => {
    // PCでは、ウィンドウが見えていても別のアプリを操作中のことがある。
    // スマホでは focus が届かない場合に備え、表示に戻っただけで再開する。
    if (document.hidden || (!isPhone.matches && !document.hasFocus())) return;
    // ボタンを押して戻ってきたときは、自動の再開よりそのボタンを優先する
    if (performance.now() - buttonPressedAt < RESUME_DELAY_MS) return;
    clearTimeout(resumeTimer);
    resumeTimer = window.setTimeout(() => session.show(), RESUME_DELAY_MS);
  };
  window.addEventListener('pointerdown', e => {
    if (!(e.target instanceof Element && e.target.closest('button'))) return;
    buttonPressedAt = performance.now();
    clearTimeout(resumeTimer);
  });
  document.addEventListener('visibilitychange', () => (document.hidden ? leave() : comeBack()));
  window.addEventListener('blur', leave);
  window.addEventListener('focus', comeBack);

  // --- 毎フレーム ---
  let last = performance.now();
  function frame(time: number): void {
    const dt = Math.min(Math.max((time - last) / 1000, 0), TUNING.maxFrame);
    last = time;

    if (session.game !== game) {
      game = session.game;
      if (game) {
        slide = new SlideTracker(game.columns, columnWidthPx(game.columns));
        keys.reset();
        wear(decideLook(store.choice, look, Math.random));
        scene.reset(game, look);
      }
    }
    moveBy(keys.take(now()));
    const events: SessionEvent[] = session.tick(dt);
    if (session.phase !== 'playing') {
      slide.cancel();
      keys.reset();
    }
    for (const e of events) sound.play(e.type);

    stage.hidden = session.phase === 'title' || session.phase === 'settings';
    if (game && !stage.hidden) {
      const moving = session.phase === 'playing' || session.phase === 'ending' || session.phase === 'result';
      const gameEvents = events.filter(e => e.type !== 'newBest');
      scene.draw(game, session.best, gameEvents, moving ? dt : 0);
    }
    screens.update(session, store, look);
    requestAnimationFrame(frame);
  }

  new ResizeObserver(resize).observe(app);
  resize();
  // 最初のフレームまでの間に、ほかの画面のボタンが押せてしまわないようにする
  screens.update(session, store, look);
  requestAnimationFrame(frame);
}
