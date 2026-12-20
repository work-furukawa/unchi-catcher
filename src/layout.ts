import type { Drop } from './schedule';

/** 論理画面の大きさ。位置と大きさはすべてこの座標で考える。 */
export const STAGE = { width: 270, height: 520 } as const;

/** 掃除人と地面が接する高さ */
export const GROUND_Y = 478;

export function fitStage(vw: number, vh: number) {
  const scale = Math.min(vw / STAGE.width, vh / STAGE.height);
  const width = STAGE.width * scale;
  const height = STAGE.height * scale;
  return { scale, left: (vw - width) / 2, top: (vh - height) / 2, width, height };
}

export function layoutFor(columns: number) {
  const columnWidth = STAGE.width / columns;
  const catSize = Math.min(columnWidth * 0.98, 74);
  const poopSize = Math.min(columnWidth * 0.7, 40);
  const sweeperSize = Math.min(columnWidth * 1.25, 78);
  const sweeperTop = GROUND_Y - sweeperSize;
  return {
    columnWidth,
    catSize,
    poopSize,
    sweeperSize,
    catTop: 136 - catSize * 0.98,
    sweeperTop,
    dropStartY: 142,
    dropCatchY: sweeperTop - poopSize * 0.6,
  };
}

export function columnCenter(column: number, columns: number): number {
  return (column + 0.5) * (STAGE.width / columns);
}

/** うんちの上端の高さ */
export function dropY(drop: Drop, time: number, columns: number): number {
  const { dropStartY, dropCatchY } = layoutFor(columns);
  const progress = (time - drop.spawnAt) / (drop.landAt - drop.spawnAt);
  return dropStartY + (dropCatchY - dropStartY) * progress;
}
