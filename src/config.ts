/** 調整用の数値。時間の単位はすべて秒。 */
export const TUNING = {
  rampSeconds: 60,
  fall: { start: 2.8, min: 1.0 },
  interval: { start: 1.3, min: 0.42, jitter: 0.2 },
  firstDropDelay: 0.5,
  reach: { base: 0.12, perColumn: 0.04 },
  telegraph: 0.3,
  catchGrace: 0.08,
  maxMisses: 3,
  maxFrame: 0.05,
  endingSeconds: 0.8,
  resultGuard: 0.4,
  countdownSeconds: 3,
  slideStepMaxPx: 48,
  keyRepeat: 0.08,
  keyRepeatDelay: 0.18,
  sweeperTween: 0.08,
} as const;

export type Difficulty = 'easy' | 'normal' | 'hard' | 'super' | 'hell';

const COLUMNS: Record<Difficulty, number> = { easy: 3, normal: 4, hard: 5, super: 7, hell: 10 };

export const DIFFICULTIES: readonly { id: Difficulty; columns: number }[] = (
  Object.keys(COLUMNS) as Difficulty[]
).map(id => ({ id, columns: COLUMNS[id] }));

export function columnsOf(d: Difficulty): number {
  return COLUMNS[d];
}
