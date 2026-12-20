import { DIFFICULTIES, type Difficulty } from './config';
import { parseChoice, type Choice } from './look';

export type Backend = Pick<Storage, 'getItem' | 'setItem'>;

export interface Store {
  best(d: Difficulty): number | null;
  saveBest(d: Difficulty, score: number): void;
  soundOn: boolean;
  hintSeen: boolean;
  readonly choice: Readonly<Choice>;
  choose<K extends keyof Choice>(key: K, value: Choice[K]): void;
}

interface Data {
  best: Partial<Record<Difficulty, number>>;
  soundOn: boolean;
  hintSeen: boolean;
  choice: Choice;
}

const KEY = 'poo-sweeper:v1';

function parse(raw: string | null): Data {
  const data: Data = { best: {}, soundOn: false, hintSeen: false, choice: parseChoice(null) };
  if (raw === null) return data;
  const saved = JSON.parse(raw);
  data.soundOn = saved?.soundOn === true;
  data.hintSeen = saved?.hintSeen === true;
  data.choice = parseChoice(saved?.choice);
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

  let writable = true;

  /** 別のタブが保存した内容を消さないよう、最新の内容に変更を重ねて書く */
  const save = (change: (latest: Data) => void) => {
    const { best } = data;
    try {
      const raw = writable && backend ? backend.getItem(KEY) : null;
      if (raw !== null) data = parse(raw);
    } catch {
      // 読めなければ手元の内容を使う
    }
    for (const { id } of DIFFICULTIES) {
      const score = Math.max(best[id] ?? -1, data.best[id] ?? -1);
      if (score >= 0) data.best[id] = score;
    }
    change(data);
    try {
      backend?.setItem(KEY, JSON.stringify(data));
    } catch {
      // 保存できなくてもゲームは続ける
      writable = false;
    }
  };

  return {
    best: d => data.best[d] ?? null,
    saveBest(d, score) {
      if (score <= (data.best[d] ?? -1)) return;
      save(latest => { latest.best[d] = Math.max(score, latest.best[d] ?? -1); });
    },
    get soundOn() { return data.soundOn; },
    set soundOn(on) { save(latest => { latest.soundOn = on; }); },
    get hintSeen() { return data.hintSeen; },
    set hintSeen(seen) { save(latest => { latest.hintSeen = seen; }); },
    get choice() { return data.choice; },
    choose(key, value) { save(latest => { latest.choice[key] = value; }); },
  };
}
