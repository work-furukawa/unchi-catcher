import { DIFFICULTIES, type Difficulty } from './config';

export type Backend = Pick<Storage, 'getItem' | 'setItem'>;

export interface Store {
  best(d: Difficulty): number | null;
  saveBest(d: Difficulty, score: number): void;
  soundOn: boolean;
  hintSeen: boolean;
}

interface Data {
  best: Partial<Record<Difficulty, number>>;
  soundOn: boolean;
  hintSeen: boolean;
}

const KEY = 'poo-sweeper:v1';

function parse(raw: string | null): Data {
  const data: Data = { best: {}, soundOn: false, hintSeen: false };
  if (raw === null) return data;
  const saved = JSON.parse(raw);
  data.soundOn = saved?.soundOn === true;
  data.hintSeen = saved?.hintSeen === true;
  for (const { id } of DIFFICULTIES) {
    const score = saved?.best?.[id];
    if (Number.isSafeInteger(score) && score >= 0) data.best[id] = score;
  }
  return data;
}

/**
 * 記録と設定。保存できない環境では、ページを開いている間だけ保持する。
 * localStorage は参照しただけで例外になることがあるため、関数で受け取る。
 */
export function createStore(open: () => Backend): Store {
  let backend: Backend | null = null;
  let data = parse(null);
  try {
    backend = open();
    data = parse(backend.getItem(KEY));
  } catch {
    // 読めない記録は「記録なし」として扱う
  }

  const save = () => {
    try {
      backend?.setItem(KEY, JSON.stringify(data));
    } catch {
      // 保存できなくてもゲームは続ける
    }
  };

  return {
    best: d => data.best[d] ?? null,
    saveBest(d, score) {
      if (score <= (data.best[d] ?? -1)) return;
      data.best[d] = score;
      save();
    },
    get soundOn() { return data.soundOn; },
    set soundOn(on) { data.soundOn = on; save(); },
    get hintSeen() { return data.hintSeen; },
    set hintSeen(seen) { data.hintSeen = seen; save(); },
  };
}
