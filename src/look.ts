import type { Rng } from './schedule';

export const PEOPLE = [
  { id: 'farmer', name: '麦わら' },
  { id: 'cleaner', name: '清掃員' },
  { id: 'student', name: 'メガネ' },
  { id: 'grandpa', name: 'じいじ' },
  { id: 'sporty', name: 'ポニテ' },
  { id: 'apron', name: '三角巾' },
  { id: 'bob', name: 'ボブ' },
  { id: 'grandma', name: 'ばあば' },
] as const;

export const ANIMALS = [
  { id: 'cat', name: '猫' },
  { id: 'dog', name: '犬' },
  { id: 'elephant', name: '象' },
  { id: 'lion', name: 'ライオン' },
  { id: 'deer', name: '鹿' },
  { id: 'bear', name: '熊' },
  { id: 'panda', name: 'パンダ' },
  { id: 'monkey', name: '猿' },
] as const;

export const BACKS = [
  { id: 'wall', name: '昼下がりの塀' },
  { id: 'beach', name: '夕日と海岸' },
  { id: 'meadow', name: '朝の山と草原' },
] as const;

export type Person = (typeof PEOPLE)[number]['id'];
export type Animal = (typeof ANIMALS)[number]['id'];
export type Back = (typeof BACKS)[number]['id'];

/** 1回のゲームで使う見た目 */
export interface Look {
  person: Person;
  animal: Animal;
  back: Back;
}

/** 設定で選んだ内容。random は「おまかせ」 */
export type Choice = { [K in keyof Look]: Look[K] | 'random' };

export const DEFAULT_CHOICE: Readonly<Choice> = { person: 'farmer', animal: 'cat', back: 'wall' };

export const LOOK_OPTIONS: { [K in keyof Look]: readonly { id: Look[K]; name: string }[] } = {
  person: PEOPLE,
  animal: ANIMALS,
  back: BACKS,
};

/** 保存されていた値を読む。知らない値は、その項目だけ初期状態にする。 */
export function parseChoice(value: unknown): Choice {
  const saved = (value ?? {}) as Partial<Record<keyof Choice, unknown>>;
  const read = <K extends keyof Choice>(key: K): Choice[K] => {
    if (saved[key] === 'random') return 'random';
    return LOOK_OPTIONS[key].find(o => o.id === saved[key])?.id ?? DEFAULT_CHOICE[key];
  };
  return { person: read('person'), animal: read('animal'), back: read('back') };
}

/** おまかせの項目は、直前と違うものから選ぶ */
export function decideLook(choice: Choice, previous: Look | null, rng: Rng): Look {
  const decide = <K extends keyof Look>(key: K): Look[K] => {
    const chosen = choice[key];
    if (chosen !== 'random') return chosen as Look[K];
    const others = LOOK_OPTIONS[key].filter(o => o.id !== previous?.[key]);
    return others[Math.floor(rng() * others.length)]!.id;
  };
  return { person: decide('person'), animal: decide('animal'), back: decide('back') };
}
