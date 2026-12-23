import type { Look } from '@crewquest/pack-schema';
import { disc, type Ctx } from '../stage/pixels';
import type { Dir } from './maps';
import { figureOf, PERSON_FOOT, PERSON_H, PERSON_W } from './people';

/** The little crew on the title screen. They're invented, and drawn like the people in story mode. */

type Member = {
  /** Where their feet are on the stage. */
  x: number;
  y: number;
  look: Look;
};

const plain = {
  faceHair: 'none',
  eyes: 'open',
  hat: 'none',
  outer: 'none',
  neck: 'crew',
  trousers: '#3c4468',
  shoes: '#30283c',
  props: [],
} satisfies Partial<Look>;

/** Back row first, so the front row stands in front of it. */
export const TITLE_CREW: readonly Member[] = [
  {
    x: 65,
    y: 164,
    look: { ...plain, skin: '#8c5a3c', hair: 'curly', hairColour: '#2c2028', top: '#f0b83c', neck: 'hood' }, // prettier-ignore
  },
  {
    x: 120,
    y: 164,
    look: { ...plain, skin: '#f0c8a0', hair: 'short', hairColour: '#6c4428', faceHair: 'beard', hat: 'beanie', hatColour: '#d85048', top: '#4c7c58' }, // prettier-ignore
  },
  {
    x: 175,
    y: 164,
    look: { ...plain, skin: '#e8b088', hair: 'long', hairColour: '#e8c468', eyes: 'round', top: '#8c5cc4', neck: 'v' }, // prettier-ignore
  },
  {
    x: 38,
    y: 188,
    look: { ...plain, skin: '#f4d0b0', hair: 'long', hairColour: '#d8602c', eyes: 'round', top: '#f4f0e8', outer: 'open', outerColour: '#30988c' }, // prettier-ignore
  },
  {
    x: 93,
    y: 188,
    look: { ...plain, skin: '#c88c60', hair: 'quiff', hairColour: '#2c2430', eyes: 'glasses', top: '#4880d8', neck: 'collar', trousers: '#8c7458' }, // prettier-ignore
  },
  {
    x: 147,
    y: 188,
    look: { ...plain, skin: '#d8a070', hair: 'swept', hairColour: '#3c2820', top: '#f08cb0', neck: 'hood', shoes: '#f0f0f0' }, // prettier-ignore
  },
  {
    x: 202,
    y: 188,
    look: { ...plain, skin: '#6c4430', hair: 'buzz', hairColour: '#1c1820', faceHair: 'stubble', eyes: 'shades', top: '#f4f0e8', outer: 'jacket', outerColour: '#c84040' }, // prettier-ignore
  },
];

/** How long one person's turn at being lively lasts before it goes round again. */
const ROUND_MS = 9000;
const HOP_MS = 360;

/** What someone is doing: mostly standing, with a look to each side and a couple of hops. */
export function poseAt(index: number, ms: number): { dir: Dir; up: number } {
  // Spread out unevenly, so they never all move at once.
  const t = (ms + ((index * 4) % TITLE_CREW.length) * (ROUND_MS / TITLE_CREW.length)) % ROUND_MS;
  if (t >= 3000 && t < 3000 + HOP_MS * 2) {
    return {
      dir: 'down',
      up: Math.round(Math.sin((((t - 3000) % HOP_MS) / HOP_MS) * Math.PI) * 6),
    };
  }
  if (t >= 5200 && t < 6100) return { dir: 'left', up: 0 };
  if (t >= 7000 && t < 7900) return { dir: 'right', up: 0 };
  return { dir: 'down', up: 0 };
}

export function drawTitleCrew(c: Ctx, ms: number): void {
  TITLE_CREW.forEach(({ x, y, look }, i) => {
    const { dir, up } = poseAt(i, ms);
    c.save();
    c.globalAlpha = 0.35;
    disc(c, '#181030', x, y - 1, 15 - up / 2, 0.22);
    c.restore();
    c.drawImage(figureOf(look, dir, 0), x - PERSON_W / 2, y - PERSON_FOOT - up, PERSON_W, PERSON_H); // prettier-ignore
  });
}
