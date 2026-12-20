import type { Person } from '../look';
import { circle, CREAM, DARK, line, mirror, rect, shape, WHITE } from './draw';

interface Parts {
  /** ちりとりの色 */
  pan: string;
  skin: string;
  sleeve?: string;
  legs?: string;
  shoes?: string;
  cheek?: boolean;
  /** 体より後ろに描くもの（長い髪など） */
  behind?: string;
  top: string;
  hair: string;
  /** 顔より手前に描くもの（メガネ、ひげなど） */
  front?: string;
}

const face = (cheek: boolean) => [
  circle(44, 43, 2.2, DARK),
  circle(56, 43, 2.2, DARK),
  line('M45 49C48 52 52 52 55 49', DARK, 2),
  cheek ? mirror(circle(40, 47, 2.6, '#F2A08F')) : '',
].join('');

const glasses = (color: string) =>
  `<g fill="none" stroke="${color}" stroke-width="1.8"><circle cx="43.5" cy="43" r="4.6"/><circle cx="56.5" cy="43" r="4.6"/><path d="M48 43h4"/></g>`;

/** ちりとりの高さと足元は全員同じにし、見た目で遊びやすさが変わらないようにする */
function person({ pan, skin, sleeve, legs, shoes = '#3F4A52', cheek = false, behind = '', top, hair, front = '' }: Parts): string {
  return [
    shape('M6 4H94L86 22H14Z', pan),
    behind,
    line('M18 22L24 50M82 22L76 50', skin, 8),
    sleeve ? line('M24 48L33 62M76 48L67 62', sleeve, 10) : '',
    legs ? rect(36, 80, 10, 12, legs) + rect(54, 80, 10, 12, legs) : '',
    top,
    circle(50, 42, 15, skin),
    face(cheek),
    hair,
    front,
    rect(33, 86, 13, 12, shoes, 4),
    rect(54, 86, 13, 12, shoes, 4),
  ].join('');
}

const SHIRT = 'M33 58H67L69 84H31Z';

const PEOPLE_ART: Record<Person, string> = {
  farmer: person({
    pan: '#E9694F',
    skin: '#F1C9A5',
    top: shape('M32 58H68L72 86H28Z', '#4C7A9C') + shape('M40 58H60V74H40Z', CREAM),
    hair: shape('M24 36C34 33 66 33 76 36L64 30C62 18 38 18 36 30Z', '#E7C25A') + line('M37 30C44 28 56 28 63 30', '#C9803C', 3),
  }),
  cleaner: person({
    pan: '#F2C14E',
    skin: '#D9A07A',
    sleeve: '#3F6C8F',
    legs: '#2F4A66',
    top: shape(SHIRT, '#3F6C8F') + shape('M36 58H45L47 84H33ZM55 58H64L67 84H53Z', '#F28C38') + rect(32, 70, 36, 4, '#FFF3B8'),
    hair: shape('M34 36C33 20 67 20 66 36Z', '#2F4A66') + shape('M50 33C60 31 72 33 77 38C68 38 58 37 50 37Z', '#22384F') + circle(50, 27, 3, '#F2C14E'),
  }),
  student: person({
    pan: '#6BAA75',
    skin: '#F6D7B8',
    sleeve: '#5C8F6B',
    legs: '#4B4A63',
    top: shape(SHIRT, '#5C8F6B') + shape('M43 57H57L50 68Z', WHITE),
    hair: shape('M33 42C29 18 70 16 67 42C64 36 63 33 60 31C52 35 42 34 38 32C36 35 35 38 33 42Z', '#2E2A33'),
    front: glasses('#2E2A33'),
  }),
  grandpa: person({
    pan: '#8C6BB1',
    skin: '#EFC3A0',
    sleeve: '#F3EBDD',
    legs: '#6E6256',
    top: shape(SHIRT, '#F3EBDD') + shape('M33 58H44L48 84H31ZM56 58H67L69 84H52Z', '#8A5A44'),
    hair: mirror(circle(35, 38, 5.5, '#F4F4F2') + circle(34, 45, 4.5, '#F4F4F2')),
    front: mirror(line('M40 37.5L47 38.5', '#F4F4F2', 3)) +
      shape('M36 48C40 50 45 46 50 47C55 46 60 50 64 48C64 60 56 64 50 64C44 64 36 60 36 48Z', '#F4F4F2') +
      line('M46 52C48 54 52 54 54 52', '#B5705C', 2),
  }),
  sporty: person({
    pan: '#3FA7A0',
    skin: '#E8B48A',
    sleeve: '#F4B63F',
    legs: '#E8B48A',
    shoes: '#E9694F',
    cheek: true,
    behind: shape('M60 26C82 18 90 40 80 60C76 52 74 42 62 38Z', '#7A4528'),
    top: shape('M34 58H66L67 76H33Z', '#F4B63F') + shape('M32 74H68L70 86H53L50 80L47 86H30Z', '#3C5A99'),
    hair: shape('M34 42C30 20 68 18 66 42C62 34 56 31 48 31C42 32 37 36 34 42Z', '#7A4528') + circle(64, 29, 4, '#E9694F'),
  }),
  apron: person({
    pan: '#E77C8E',
    skin: '#F8DCC4',
    sleeve: '#8FB8DE',
    cheek: true,
    behind: shape('M34 40C30 56 34 60 40 60H60C66 60 70 56 66 40Z', '#5A3A2C'),
    top: shape('M33 58H67L74 88H26Z', '#8FB8DE') + shape('M39 58H61L66 88H34Z', WHITE) + shape('M44 70H56V78H44Z', '#F6C9D2'),
    hair: shape('M35 40C36 34 42 32 50 32C58 32 64 34 65 40L67 36H33Z', '#5A3A2C') +
      shape('M31 36C34 18 66 18 69 36C58 31 42 31 31 36Z', '#E77C8E') +
      circle(42, 27, 1.8, WHITE) + circle(50, 24.5, 1.8, WHITE) + circle(58, 27, 1.8, WHITE),
  }),
  bob: person({
    pan: '#F2994A',
    skin: '#B97A56',
    sleeve: '#8C6BB1',
    legs: '#3B3A4A',
    behind: shape('M31 42C26 14 74 14 69 42L70 58H30Z', '#2B2226'),
    top: shape('M32 58H68L70 84H30Z', '#8C6BB1') + line('M45 60v9M55 60v9', WHITE, 2),
    hair: shape('M33 42C32 22 68 22 67 42L64 37H36Z', '#2B2226'),
  }),
  grandma: person({
    pan: '#5B8DB8',
    skin: '#F3CFB3',
    sleeve: '#B0567A',
    cheek: true,
    behind: circle(50, 20, 9, '#D3D3DA'),
    top: shape('M33 58H67L74 88H26Z', '#6D6A9C') + shape('M30 60C38 54 62 54 70 60L62 76L50 66L38 76Z', '#B0567A'),
    hair: shape('M33 43C28 20 72 20 67 43C64 33 58 31 50 31C42 31 36 33 33 43Z', '#D3D3DA'),
    front: glasses('#8A5A44'),
  }),
};

export function personSvg(id: Person): string {
  return PEOPLE_ART[id];
}
