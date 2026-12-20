export type SoundName = 'catch' | 'miss' | 'over' | 'newBest';

interface Note {
  /** 鳴り始めるまでの秒数 */
  at: number;
  from: number;
  to: number;
  length: number;
  wave: OscillatorType;
}

const SOUNDS: Record<SoundName, Note[]> = {
  catch: [{ at: 0, from: 520, to: 880, length: 0.1, wave: 'triangle' }],
  miss: [{ at: 0, from: 220, to: 70, length: 0.25, wave: 'sawtooth' }],
  over: [392, 330, 262].map((hz, i) => ({ at: 0.1 + i * 0.18, from: hz, to: hz * 0.97, length: 0.2, wave: 'triangle' })),
  newBest: [523, 659, 784, 1047].map((hz, i) => ({ at: i * 0.1, from: hz, to: hz, length: 0.18, wave: 'triangle' })),
};
const VOLUME = 0.15;

/** 効果音。使えない環境では何も鳴らさず、ゲームは続ける。 */
export function createSound(makeContext: () => AudioContext, isOn: () => boolean) {
  let context: AudioContext | null = null;

  /** ブラウザの制限により、タップやキー操作の中で呼ぶ必要がある */
  async function unlock(): Promise<void> {
    if (!isOn()) return;
    try {
      context ??= makeContext();
      if (context.state !== 'running') await context.resume();
    } catch {
      // 音が出ないだけで、ゲームには影響しない
    }
  }

  function play(name: SoundName): void {
    if (!isOn() || context?.state !== 'running') return;
    try {
      for (const note of SOUNDS[name]) playNote(context, note);
    } catch {
      // unlock と同じ
    }
  }

  return { unlock, play };
}

function playNote(context: AudioContext, { at, from, to, length, wave }: Note): void {
  const start = context.currentTime + at;
  const end = start + length;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, end);
  gain.gain.setValueAtTime(VOLUME, start);
  gain.gain.exponentialRampToValueAtTime(0.001, end);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(end);
}
