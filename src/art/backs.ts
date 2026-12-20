import { STAGE } from '../layout';
import type { Back } from '../look';
import { circle, line, rect, shape, WHITE } from './draw';

// 動物の足元は y=136、掃除人の足元は y=478。足場と地面の位置は全背景で共通。

const { width: W, height: H } = STAGE;

interface Band {
  color: string;
  /** この色で塗る範囲の下端（論理画面の高さ） */
  until: number;
}

interface BackColors {
  /** 文字や一時停止ボタンの色 */
  ink: string;
  /** 動物が並ぶ足場の色 */
  ledge: string;
  /** プレイ画面の外側を塗る色（上から順） */
  bands: readonly Band[];
}

export const BACK_COLORS: Record<Back, BackColors> = {
  wall: {
    ink: '#31544B',
    ledge: '#D9C7AE',
    bands: [
      { color: '#CDE7E3', until: 312 },
      { color: '#B3D8BE', until: 462 },
      { color: '#7FB38A', until: H },
    ],
  },
  beach: {
    ink: '#6B2F45',
    ledge: '#B57F70',
    bands: [
      { color: '#FFE0B5', until: 190 },
      { color: '#FFD0A0', until: 250 },
      { color: '#FFBC91', until: 336 },
      { color: '#A9C4D3', until: 455 },
      { color: '#EBCB94', until: H },
    ],
  },
  meadow: {
    ink: '#2F4A6B',
    ledge: '#B08556',
    bands: [
      { color: '#DCEAF7', until: 200 },
      { color: '#F3E9E4', until: 240 },
      { color: '#FFEBC8', until: 316 },
      { color: '#EAF1F4', until: 338 },
      { color: '#C9DF9F', until: 394 },
      { color: '#B5D389', until: 462 },
      { color: '#8DBB68', until: H },
    ],
  },
};

const ground = (fill: string) => shape('M0 462C70 454 200 454 270 462V520H0Z', fill);

function wall(): string {
  const [sky, hill, grass] = BACK_COLORS.wall.bands.map(b => b.color);
  return [
    rect(0, 0, W, H, sky!),
    circle(222, 92, 20, '#FFF3C9'),
    shape('M0 330C60 300 110 322 160 306C210 292 240 306 270 298V470H0Z', hill!),
    rect(0, 136, W, 22, BACK_COLORS.wall.ledge),
    rect(0, 134, W, 6, '#EFE1CB'),
    ...[0, 1, 2, 3, 4].map(i => rect(i * 58 - 10, 144, 2, 14, '#BFA988')),
    ground(grass!),
    ...Array.from({ length: 9 }, (_, i) => line(`M${14 + i * 31} 492l-3 -9m3 9l4 -8`, '#5F9670', 2)),
  ].join('');
}

function beach(): string {
  const [high, middle, low, sea, sand] = BACK_COLORS.beach.bands.map(b => b.color);
  const waves = [[18, 356, 34], [206, 350, 40], [34, 388, 30], [196, 398, 48], [70, 418, 40], [150, 426, 36]];
  const grains = [[24, 498], [78, 506], [120, 492], [172, 508], [214, 496], [250, 505]];
  return [
    rect(0, 0, W, H, high!),
    rect(0, 190, W, 70, middle!),
    rect(0, 250, W, 90, low!),
    circle(135, 336, 62, '#FFDDA0'),
    circle(135, 336, 46, '#FF8A5C'),
    shape('M0 70C20 60 34 66 44 72C60 66 76 72 80 80H0Z', '#FFF0D6'),
    shape('M196 222C210 212 224 216 232 222C246 218 262 222 270 230V232H196Z', '#FFE6C4'),
    rect(0, 336, W, 134, sea!),
    shape('M86 336H184L168 352H102ZM96 360H174L162 372H108ZM108 382H162L152 392H118Z', '#FFD3A6'),
    ...waves.map(([x, y, w]) => rect(x!, y!, w!, 3, '#D6E4EA', 1.5)),
    shape('M0 446C50 436 90 452 140 444C190 436 230 450 270 442V470H0Z', '#EAF3F3'),
    shape('M0 458C60 448 110 462 160 455C210 448 240 458 270 452V520H0Z', sand!),
    ...grains.map(([x, y]) => circle(x!, y!, 1.8, '#CFA86C')),
    shape('M232 486l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z', '#F08A6C'),
    // 桟橋
    ...[22, 96, 170, 244].map(x => rect(x, 150, 9, 22, '#8D5B57', 2)),
    rect(0, 136, W, 20, BACK_COLORS.beach.ledge),
    rect(0, 134, W, 6, '#D8A48C'),
    ...[40, 84, 128, 172, 216, 260].map(x => rect(x, 140, 2, 16, '#946159')),
  ].join('');
}

function meadow(): string {
  const [sky, haze, glow, mist, far, near, front] = BACK_COLORS.meadow.bands.map(b => b.color);
  const flowers: [number, number, string][] = [
    [20, 494, WHITE], [58, 506, '#FFD166'], [98, 494, '#F59CB0'], [140, 507, WHITE],
    [184, 495, '#FFD166'], [222, 507, '#F59CB0'], [254, 494, WHITE],
  ];
  return [
    rect(0, 0, W, H, sky!),
    rect(0, 200, W, 60, haze!),
    rect(0, 240, W, 80, glow!),
    circle(206, 262, 26, '#FFF7DC'),
    shape('M-20 340L62 206L104 270L150 214L236 340Z', '#A9BEDB'),
    shape('M62 206L42 239L54 234L62 243L72 235L82 238ZM150 214L131 237L143 234L151 242L160 234L166 238Z', WHITE),
    shape('M120 350L214 268L300 350Z', '#8FA9CB'),
    shape('M0 318C50 300 90 326 140 314C190 302 230 322 270 312V360H0Z', mist!),
    shape('M0 344C60 322 120 346 170 334C215 324 245 336 270 330V470H0Z', far!),
    shape('M0 400C70 380 150 408 270 388V470H0Z', near!),
    ground(front!),
    ...flowers.map(([x, y, color]) => line(`M${x} ${y}v8`, '#5F8F45', 2) + circle(x, y, 4, color) + circle(x, y, 1.5, '#E5963B')),
    // 丸太の柵
    ...[20, 94, 168, 242].map(x => rect(x, 140, 10, 32, '#8A6343', 2)),
    rect(0, 138, W, 16, BACK_COLORS.meadow.ledge, 3),
    rect(0, 134, W, 6, '#CFA873', 3),
    line('M14 148H60M96 149H150M190 147H236', '#946B42', 1.5),
  ].join('');
}

const BACK_ART: Record<Back, string> = { wall: wall(), beach: beach(), meadow: meadow() };

export function backSvg(id: Back): string {
  return BACK_ART[id];
}
