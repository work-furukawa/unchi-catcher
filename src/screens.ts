import { columnsOf, DIFFICULTIES, type Difficulty } from './config';
import type { Phase, Session } from './session';
import { CAT_URLS } from './sprites';
import type { Store } from './storage';

export interface Actions {
  start(d: Difficulty): void;
  restart(): void;
  pause(): void;
  resume(): void;
  quit(): void;
  toggleSound(): void;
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

const bestLabel = (best: number | null) => `ベスト ${best ?? '-'}`;

export function createScreens(root: HTMLElement, actions: Actions) {
  // タイトル
  const cats = el('div', 'title-cats');
  cats.setAttribute('aria-hidden', 'true');
  for (const url of CAT_URLS) {
    const image = el('img');
    image.src = url;
    image.alt = '';
    image.draggable = false;
    cats.append(image);
  }
  const bests = new Map<Difficulty, HTMLElement>();
  const levels = el('div', 'levels');
  for (const { id } of DIFFICULTIES) {
    const best = el('span', 'level-best');
    bests.set(id, best);
    const level = button('level', '', () => actions.start(id));
    level.append(el('span', 'level-name', id), el('span', 'level-cats', `${columnsOf(id)}匹`), best);
    levels.append(level);
  }
  const titleSound = button('quiet', '', actions.toggleSound);
  const title = el('section', 'screen title',
    el('div', 'title-inner', el('h1', '', 'Poo Sweeper'), cats, levels, titleSound));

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

  root.append(title, pauseButton, hint, countdown, paused, result);

  let lastPhase: Phase | null = null;

  function update(session: Session, store: Store): void {
    const { phase } = session;
    title.hidden = phase !== 'title';
    pauseButton.hidden = phase !== 'playing' && phase !== 'countdown';
    hint.hidden = !session.showHint;
    countdown.hidden = phase !== 'countdown';
    paused.hidden = phase !== 'paused' && phase !== 'autoPaused';
    result.hidden = phase !== 'result';

    const soundLabel = `音: ${store.soundOn ? 'オン' : 'オフ'}`;
    setText(titleSound, soundLabel);
    setText(pausedSound, soundLabel);

    if (phase === 'title') {
      for (const [id, node] of bests) setText(node, bestLabel(store.best(id)));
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
      if (phase === 'paused') resume.focus({ preventScroll: true });
      if (phase === 'result') again.disabled = toTitle.disabled = true;
      lastPhase = phase;
    }
  }

  return { update };
}
