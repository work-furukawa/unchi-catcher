// SVGの部品。動物とキャラクターは 100×100 の枠に、足元を y=98 に合わせて描く。

export const rect = (x: number, y: number, w: number, h: number, fill: string, rx = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${rx}"/>`;
export const circle = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
export const oval = (x: number, y: number, rx: number, ry: number, fill: string) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
export const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
export const line = (d: string, color: string, width: number) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** 左側に描いた部品を、右側にも左右対称に描く */
export const mirror = (svg: string) => `${svg}<g transform="matrix(-1 0 0 1 100 0)">${svg}</g>`;

export const DARK = '#3A2E2A';
export const CREAM = '#FFF6E6';
export const WHITE = '#FFFFFF';
