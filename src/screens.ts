import { ANIMAL_COLORS } from './art/animals';
import { columnsOf, DIFFICULTIES, type Difficulty } from './config';
import { LOOK_OPTIONS, type Choice, type Look } from './look';
import type { Phase, Session } from './session';
import { animalUrl, backUrl, personUrl } from './sprites';
import type { Store } from './storage';

export interface Actions {
  start(d: Difficulty): void;
  restart(): void;
  pause(): void;
  resume(): void;
  quit(): void;
  toggleSound(): void;
  openSettings(): void;
  closeSettings(): void;
  choose<K extends keyof Choice>(key: K, value: Choice[K]): void;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function button(className: string, label: string, onClick: () => void): HTMLButtonElement {
  const node = el('button', className, label);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

/** 名前や見出しが別にあるため、読み上げの対象にはしない */
function picture(url = ''): HTMLImageElement {
  const image = el('img');
  if (url) image.src = url;
  image.alt = '';
  image.draggable = false;
  return image;
}

const bestLabel = (best: number | null) => `ベスト ${best ?? '-'}`;

export function createScreens(root: HTMLElement, actions: Actions) {
  // タイトル
  const animals = Array.from({ length: ANIMAL_COLORS }, () => picture());
  const ledge = el('div', 'title-animals', ...animals);
  const bests = new Map<Difficulty, HTMLElement>();
  const levels = el('div', 'levels');
  for (const { id } of DIFFICULTIES) {
    const best = el('span', 'level-best');
    bests.set(id, best);
    const level = button('level', '', () => actions.start(id));
    level.append(el('span', 'level-name', id), el('span', 'level-columns', `${columnsOf(id)}列`), best);
    levels.append(level);
  }
  const openSettings = button('open-settings', '設定', actions.openSettings);
  // section の中の footer はページのフッターとして読み上げられないため、role を付ける
  const copyright = el('footer', 'copyright', '© 2026 work-furukawa');
  copyright.setAttribute('role', 'contentinfo');
  const title = el('section', 'screen title',
    el('div', 'title-inner', el('h1', '', 'うんちキャッチャー'), ledge, levels, openSettings),
    copyright);

  // 設定
  const close = button('primary', 'もどる', actions.closeSettings);
  const settingsSound = button('', '', actions.toggleSound);
  const choices: { key: keyof Choice; value: string; node: HTMLButtonElement }[] = [];
  const group = <K extends keyof Look>(key: K, title: string, urlOf: (id: Look[K]) => string) => {
    const add = (value: Choice[K], node: HTMLButtonElement) => {
      choices.push({ key, value, node });
      return node;
    };
    const random = add('random', button('choice random', 'おまかせ（毎回変わる）', () => actions.choose(key, 'random')));
    const options = LOOK_OPTIONS[key].map(({ id, name }) => {
      const node = button('choice', '', () => actions.choose(key, id));
      node.append(picture(urlOf(id)), name);
      return add(id, node);
    });
    const heading = el('h3', '', title);
    heading.id = `settings-${key}`;
    const grid = el('div', `choices choices-${key}`, random, ...options);
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-labelledby', heading.id);
    return [heading, grid];
  };
  const settingsHeading = el('h2', '', '設定');
  settingsHeading.tabIndex = -1;
  const settings = el('section', 'screen settings', el('div', 'settings-inner',
    el('header', '', settingsHeading, close),
    ...group('person', 'キャラクター', personUrl),
    ...group('animal', '動物', id => animalUrl(id, 0)),
    ...group('back', '背景', backUrl),
    el('h3', '', '音'),
    settingsSound));

  // プレイ中
  const pauseButton = button('pause', '', actions.pause);
  pauseButton.setAttribute('aria-label', '一時停止');
  const coarse = matchMedia('(pointer: coarse)').matches;
  const hint = el('p', 'hint', coarse ? '指を左右にスライド' : '← → キーかマウスで移動');
  const countdown = el('p', 'countdown');

  // 一時停止
  const resume = button('primary', 'つづける', actions.resume);
  const pausedSound = button('quiet', '', actions.toggleSound);
  const paused = el('section', 'screen dim', el('div', 'panel',
    el('h2', '', '一時停止'),
    resume,
    button('', '最初から', actions.restart),
    button('', '難易度選択へ', actions.quit),
    pausedSound));

  // 結果
  const score = el('p', 'score');
  const newBest = el('p', 'new-best', '★ 自己ベスト更新！');
  const resultBest = el('p', 'result-best');
  const again = button('primary', 'もう一回', actions.restart);
  const toTitle = button('', '難易度選択へ', actions.quit);
  const result = el('section', 'screen dim', el('div', 'panel',
    el('h2', '', 'おしまい！'), score, newBest, resultBest, again, toTitle));

  root.append(title, settings, pauseButton, hint, countdown, paused, result);

  let lastPhase: Phase | null = null;
  let shownAnimal: Look['animal'] | null = null;

  function update(session: Session, store: Store, look: Look): void {
    const { phase } = session;
    title.hidden = phase !== 'title';
    settings.hidden = phase !== 'settings';
    pauseButton.hidden = phase !== 'playing' && phase !== 'countdown';
    hint.hidden = !session.showHint;
    countdown.hidden = phase !== 'countdown';
    paused.hidden = phase !== 'paused' && phase !== 'autoPaused';
    result.hidden = phase !== 'result';

    const soundLabel = `音: ${store.soundOn ? 'オン' : 'オフ'}`;
    setText(settingsSound, soundLabel);
    setText(pausedSound, soundLabel);

    if (phase === 'title') {
      for (const [id, node] of bests) setText(node, bestLabel(store.best(id)));
      if (look.animal !== shownAnimal) {
        shownAnimal = look.animal;
        animals.forEach((image, color) => { image.src = animalUrl(look.animal, color); });
      }
    } else if (phase === 'settings') {
      settingsSound.disabled = !session.settingsReady;
      for (const { key, value, node } of choices) {
        node.disabled = !session.settingsReady;
        const pressed = String(store.choice[key] === value);
        if (node.getAttribute('aria-pressed') !== pressed) node.setAttribute('aria-pressed', pressed);
      }
    } else if (phase === 'countdown') {
      setText(countdown, String(session.countdown));
    } else if (phase === 'result') {
      setText(score, `${session.game?.score ?? 0} 個`);
      newBest.hidden = !session.isNewBest;
      setText(resultBest, `${session.difficulty} の${bestLabel(session.best)}`);
      const becameReady = again.disabled && session.resultReady;
      again.disabled = toTitle.disabled = !session.resultReady;
      if (becameReady) again.focus({ preventScroll: true });
    }

    if (phase !== lastPhase) {
      // 「もどる」には移さない。Enterを押したままだと、すぐ閉じてしまうため
      if (phase === 'settings') {
        settings.scrollTop = 0;
        settingsHeading.focus({ preventScroll: true });
      }
      if (phase === 'title' && lastPhase === 'settings') openSettings.focus({ preventScroll: true });
      if (phase === 'paused') resume.focus({ preventScroll: true });
      if (phase === 'result') again.disabled = toTitle.disabled = true;
      lastPhase = phase;
    }
  }

  return { update };
}
