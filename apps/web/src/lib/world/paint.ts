import type { TownLook } from '@crewquest/pack-schema';
import { canvas, dice, disc, dither, glow, mix, rect, type Ctx } from '../stage/pixels';
import type { Building, GameMap } from './maps';

/** Paints the ground, trees and buildings, 16 pixels to a tile, seen from above and in front. */

export const TILE = 16;

type Palette = {
  grass: string;
  /** Shade and light in the grass. */
  low: string;
  high: string;
  path: string;
  edge: string;
  /** Leaves from dark to light. */
  leaves: [string, string, string, string];
  water: string;
  long: [string, string, string];
  roofs: [string, string, string];
  hall: string;
  walls: string;
  /** Blocks with flat roofs instead of houses. */
  blocks?: boolean;
  snow?: boolean;
};

const VILLAGE: Palette = {
  grass: '#84d070',
  low: '#6cbc60',
  high: '#a4e488',
  path: '#ecdcac',
  edge: '#cdb680',
  leaves: ['#1c5c48', '#2c8054', '#48a45c', '#80cc68'],
  water: '#5cacf0',
  long: ['#2c8c50', '#44ac58', '#7cd468'],
  roofs: ['#d85848', '#4c84cc', '#e09c44'],
  hall: '#8c5cc0',
  walls: '#f8f0dc',
};
export const PALETTES: Record<TownLook, Palette> = {
  village: VILLAGE,
  city: {
    ...VILLAGE,
    grass: '#90c884',
    low: '#78b470',
    high: '#aedc9c',
    path: '#d4d4dc',
    edge: '#a8a8b8',
    roofs: ['#b86058', '#5870a0', '#789878'],
    hall: '#c84858',
    walls: '#ece4dc',
    blocks: true,
  },
  seaside: {
    ...VILLAGE,
    grass: '#9cd878',
    low: '#84c468',
    high: '#bcec94',
    path: '#f4e4b8',
    edge: '#d8c08c',
    water: '#48bce8',
    roofs: ['#4ca8c8', '#f08870', '#f4f0e8'],
    hall: '#f07850',
  },
  woods: {
    ...VILLAGE,
    grass: '#60b068',
    low: '#4c9858',
    high: '#80c87c',
    path: '#d4c090',
    edge: '#a89464',
    leaves: ['#143c40', '#1c5c4c', '#30805c', '#58a868'],
    long: ['#186048', '#2c8054', '#54ac60'],
    water: '#4c94cc',
    roofs: ['#8c6444', '#5c8058', '#a05c50'],
    hall: '#4c7c6c',
    walls: '#e8d8b8',
  },
  hills: {
    ...VILLAGE,
    grass: '#e4eef8',
    low: '#c8d8ec',
    high: '#ffffff',
    path: '#c8c0c0',
    edge: '#a49ca8',
    leaves: ['#24485c', '#34706c', '#a4c8d8', '#f4faff'],
    long: ['#6c94b0', '#98bcd4', '#d8ecf8'],
    water: '#7cb8e0',
    roofs: ['#c85058', '#4c6ca8', '#4c8878'],
    hall: '#b03848',
    walls: '#e8dcd0',
    snow: true,
  },
  business: {
    ...VILLAGE,
    grass: '#8cc890',
    low: '#74b47c',
    high: '#a8dca4',
    path: '#c8ccd8',
    edge: '#9ca4b8',
    leaves: ['#205058', '#2c7060', '#449470', '#74b888'],
    roofs: ['#68809c', '#5c9c9c', '#8c7ca0'],
    hall: '#3c6cb4',
    walls: '#dce4f0',
    blocks: true,
  },
};

const px = (n: number) => n * TILE;

function grassTile(c: Ctx, p: Palette, x: number, y: number, roll: () => number): void {
  rect(c, p.grass, x, y, TILE, TILE);
  // A quiet two-tone check, as if it had been mown, with a few blades.
  if (((x + y) / TILE) % 2 === 0) {
    c.globalAlpha = 0.22;
    rect(c, p.high, x, y, TILE, TILE);
    c.globalAlpha = 1;
  }
  for (let i = 0; i < 2; i++) {
    if (roll() > 0.55) continue;
    const bx = x + 2 + Math.floor(roll() * 11);
    const by = y + 3 + Math.floor(roll() * 10);
    rect(c, p.low, bx, by, 1, 2);
    rect(c, p.low, bx + 2, by, 1, 2);
    rect(c, p.low, bx + 1, by + 1, 1, 1);
  }
}

function flowers(c: Ctx, x: number, y: number, roll: () => number): void {
  const colours = ['#ff7088', '#ffffff', '#ffd848', '#c088f0'];
  const colour = colours[Math.floor(roll() * colours.length)];
  for (const [fx, fy] of [
    [2, 3],
    [9, 1],
    [5, 9],
    [11, 10],
  ]) {
    rect(c, '#3c9050', x + fx + 1, y + fy + 3, 1, 2);
    rect(c, colour, x + fx, y + fy + 1, 3, 1);
    rect(c, colour, x + fx + 1, y + fy, 1, 3);
    rect(c, '#f0a030', x + fx + 1, y + fy + 1, 1, 1);
  }
}

/** A tile of path, sand or water, with its edges where the ground around it is different. */
function patch(
  c: Ctx,
  map: GameMap,
  x: number,
  y: number,
  same: string,
  fill: string,
  edge: string,
) {
  // prettier-ignore
  const is = (dx: number, dy: number) => {
    const t = map.tiles[y + dy]?.[x + dx];
    return t === undefined || same.includes(t);
  };
  const [l, t] = [px(x), px(y)];
  const [n, s, w, e] = [is(0, -1), is(0, 1), is(-1, 0), is(1, 0)];
  const x0 = w ? 0 : 1;
  const x1 = e ? 16 : 15;
  for (let dy = n ? 0 : 1; dy < (s ? 16 : 15); dy++) {
    // Corners are rounded off by a few pixels.
    const cut = Math.max(n ? 0 : 3 - dy, s ? 0 : dy - 12, 0);
    const a = Math.max(x0, w ? 0 : cut);
    const b = Math.min(x1, e ? 16 : 16 - cut);
    rect(c, fill, l + a, t + dy, b - a, 1);
    if (!w) rect(c, edge, l + a, t + dy, 1, 1);
    if (!e) rect(c, edge, l + b - 1, t + dy, 1, 1);
  }
  if (!n) rect(c, edge, l + (w ? 0 : 3), t + 1, 16 - (w ? 0 : 3) - (e ? 0 : 3), 1);
  if (!s) rect(c, edge, l + (w ? 0 : 3), t + 14, 16 - (w ? 0 : 3) - (e ? 0 : 3), 1);
}

const trees = new Map<string, HTMLCanvasElement>();
/** Taller than a tile, and wide enough that a row of them closes up into a wood. */
export const TREE = { w: 26, h: 36 };
export function treeFor(look: TownLook, kind = 0): HTMLCanvasElement {
  const key = `${look}${kind}`;
  const made = trees.get(key);
  if (made) return made;
  const p = PALETTES[look];
  const [d, b, m, l] = p.leaves;
  const { el, ctx: c } = canvas(TREE.w, TREE.h);
  const mid = 13;
  c.globalAlpha = 0.28;
  disc(c, '#102838', mid + 1, 32, 11, 0.32);
  c.globalAlpha = 1;
  rect(c, '#5c3c30', mid - 3, 26, 6, 8);
  rect(c, '#885c40', mid - 2, 26, 2, 7);
  if (look === 'woods' || look === 'hills') {
    // Firs: skirts of branches, each narrower than the one below.
    for (const [top, tall, half] of [
      [14, 15, 12],
      [7, 14, 10],
      [0, 13, 7],
    ]) {
      for (let y = 0; y < tall; y++) {
        const wide = Math.max(1, Math.round((half * (y + 1)) / tall));
        rect(c, d, mid - wide - 1, top + y, wide * 2 + 2, 1);
        rect(c, b, mid - wide, top + y, wide * 2 - 1, 1);
        rect(c, m, mid - wide, top + y, Math.ceil(wide * 0.9), 1);
        if (y < tall * 0.7) rect(c, l, mid - wide + 1, top + y, Math.max(1, Math.floor(wide * 0.6)), 1); // prettier-ignore
      }
      for (let x = -half; x < half; x += 3) rect(c, d, mid + x, top + tall - 1, 2, 2);
    }
  } else {
    disc(c, d, mid, 18, 12.5, 0.95);
    disc(c, b, mid - 0.5, 17, 11.5, 0.93);
    disc(c, d, mid, 11, 10, 0.95);
    disc(c, b, mid - 0.5, 10.5, 9.3, 0.95);
    disc(c, m, mid - 2, 9, 7.4, 0.9);
    disc(c, l, mid - 3, 6.5, 4.4, 0.7);
    for (let y = 16; y < 28; y++) {
      for (let x = 2; x < 20; x++) {
        const inside = ((x - 11) / 9) ** 2 + ((y - 18) / 6) ** 2 < 1;
        if (inside && dither(x, y, 0.45)) rect(c, m, x, y, 1, 1);
      }
    }
    const roll = dice(5 + kind);
    for (let i = 0; i < 12; i++) {
      const a = roll() * Math.PI * 2;
      const r = roll() * 9;
      rect(c, i % 2 ? d : l, mid + Math.cos(a) * r, 14 + Math.sin(a) * r, 2, 1);
    }
  }
  trees.set(key, el);
  return el;
}

const windowAt = (c: Ctx, x: number, y: number, w: number, h: number) => {
  rect(c, '#4c4458', x - 1, y - 1, w + 2, h + 2);
  rect(c, '#fffaf0', x, y, w, h);
  rect(c, '#78b8e8', x + 1, y + 1, w - 2, h - 2);
  rect(c, '#c4e8fc', x + 1, y + 1, Math.floor(w / 2) - 1, Math.floor(h / 2) - 1);
  rect(c, '#fffaf0', x + Math.floor(w / 2) - 1, y, 1, h);
  rect(c, '#fffaf0', x, y + Math.floor(h / 2), w, 1);
  rect(c, 'rgb(40 32 64 / 0.25)', x - 1, y + h + 1, w + 2, 1);
};

const doorAt = (c: Ctx, x: number, y: number, colour: string) => {
  rect(c, '#3c2c38', x + 1, y - 4, 14, 20);
  rect(c, colour, x + 2, y - 3, 12, 19);
  rect(c, mix(colour, '#ffffff', 0.3), x + 2, y - 3, 12, 2);
  rect(c, mix(colour, '#201028', 0.35), x + 4, y, 8, 6);
  rect(c, '#c4e8fc', x + 5, y + 1, 6, 4);
  rect(c, mix(colour, '#201028', 0.3), x + 4, y + 8, 8, 6);
  rect(c, '#ffe078', x + 11, y + 6, 2, 2);
  rect(c, '#c8c0c4', x, y + 15, 16, 2);
};

/** A roof sloping towards you, in rows of tiles, with a lit ridge and a shadow under the eaves. */
function roof(c: Ctx, colour: string, x: number, y: number, w: number, h: number, snow?: boolean) {
  const dark = mix(colour, '#201830', 0.42);
  for (let dy = 0; dy < h; dy++) {
    const inset = Math.max(0, Math.round((1 - dy / (h * 0.55)) * 7));
    const row = Math.floor(dy / 5);
    const shade = mix(colour, dy < 6 ? '#ffffff' : '#201830', dy < 6 ? 0.22 : (0.2 * dy) / h);
    rect(c, dark, x + inset - 1, y + dy, w - inset * 2 + 2, 1);
    rect(c, dy % 5 === 4 ? mix(colour, '#201830', 0.28) : shade, x + inset, y + dy, w - inset * 2, 1); // prettier-ignore
    if (dy % 5 !== 4) {
      for (let dx = (row % 2) * 4 + 3; dx < w - inset; dx += 8) {
        if (dx > inset) rect(c, mix(colour, '#201830', 0.2), x + dx, y + dy, 1, 1);
      }
    }
  }
  rect(c, dark, x + 6, y - 1, w - 12, 1);
  rect(c, mix(colour, '#ffffff', 0.5), x + 7, y, w - 14, 2);
  rect(c, dark, x - 2, y + h, w + 4, 3);
  rect(c, mix(colour, '#ffffff', 0.25), x - 2, y + h, w + 4, 1);
  if (snow) {
    const roll = dice(w + h);
    for (let dx = 4; dx < w - 4; dx++) {
      const deep = Math.floor(h * 0.42 + Math.sin(dx / 5) * 3 + roll() * 2);
      const from = Math.max(0, Math.round((1 - deep / (h * 0.55)) * 7) - 3);
      if (dx < from || dx > w - from) continue;
      rect(c, '#f8fcff', x + dx, y - 1, 1, deep);
      rect(c, '#c4d8ec', x + dx, y - 1 + deep, 1, 1);
    }
  }
}

export function building(b: Building, look: TownLook): HTMLCanvasElement {
  const p = PALETTES[look];
  const [w, h] = [px(b.w), px(b.h)];
  // Room above for a chimney, and at the side for the shadow.
  const { el, ctx: c } = canvas(w + 8, h + 14);
  c.translate(0, 12);
  const doorX = px(b.door.x - b.x);
  const doorY = h - 16;
  c.globalAlpha = 0.25;
  rect(c, '#182038', 6, h - 10, w, 11);
  c.globalAlpha = 1;

  const colour = b.kind === 'hall' ? p.hall : b.kind === 'guide' ? '#c87850' : p.roofs[b.style];
  const wall = b.kind === 'hall' ? mix(p.walls, colour, 0.12) : p.walls;
  const flat = (p.blocks && b.kind !== 'guide') || b.kind === 'hall';
  const eaves = flat ? 20 : Math.round(h * 0.56);
  // Walls.
  rect(c, '#4c4458', 2, eaves - 4, w - 4, h - eaves + 4);
  rect(c, wall, 3, eaves - 4, w - 6, h - eaves + 3);
  rect(c, mix(wall, '#403058', 0.16), w - 12, eaves, 9, h - eaves - 1);
  rect(c, mix(wall, '#403058', 0.28), 3, eaves, w - 6, 4);
  rect(c, '#a89ca0', 3, h - 5, w - 6, 4);
  rect(c, '#c8bcbc', 3, h - 5, w - 6, 1);

  if (flat) {
    rect(c, mix(colour, '#201830', 0.45), 0, 0, w, eaves + 2);
    rect(c, colour, 1, 1, w - 2, eaves - 5);
    rect(c, mix(colour, '#ffffff', 0.35), 1, 1, w - 2, 2);
    rect(c, mix(colour, '#ffffff', 0.12), 5, 6, w - 10, eaves - 13);
    rect(c, mix(colour, '#201830', 0.2), 1, eaves - 4, w - 2, 5);
    if (p.snow) rect(c, '#f8fcff', 2, 0, w - 4, 5);
  }
  if (b.kind === 'hall') {
    // Columns, a crest and glass doors, so you always know which one it is.
    for (const x of [5, 27, w - 35, w - 13]) {
      rect(c, mix(wall, '#403058', 0.3), x, eaves, 8, h - eaves - 5);
      rect(c, '#ffffff', x + 1, eaves, 5, h - eaves - 5);
      rect(c, mix(wall, '#403058', 0.12), x + 5, eaves, 1, h - eaves - 5);
      rect(c, '#e0d8e0', x - 1, h - 8, 10, 3);
    }
    for (const x of [15, w - 24]) {
      rect(c, colour, x, eaves + 5, 9, 26);
      rect(c, mix(colour, '#ffffff', 0.3), x, eaves + 5, 2, 26);
      rect(c, wall, x, eaves + 30, 4, 1);
      disc(c, '#ffe078', x + 5, eaves + 14, 3);
    }
    disc(c, '#4c3820', w / 2, 10, 12);
    disc(c, '#ffd850', w / 2, 10, 11);
    disc(c, colour, w / 2, 10, 8);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      rect(c, '#fff4c0', w / 2 + Math.cos(a) * 4 - 1, 10 + Math.sin(a) * 4 - 1, 3, 3);
    }
    disc(c, '#fff4c0', w / 2, 10, 3);
    rect(c, '#3c3450', doorX - 7, doorY - 10, 30, 26);
    for (const x of [doorX - 5, doorX + 9]) {
      rect(c, '#88c8f0', x, doorY - 8, 12, 24);
      rect(c, '#d4f0ff', x + 1, doorY - 7, 4, 14);
      rect(c, '#ffe078', x === doorX - 5 ? x + 9 : x + 1, doorY + 3, 2, 5);
    }
    rect(c, '#d8d0dc', doorX - 9, h - 2, 34, 3);
  } else if (flat) {
    for (let y = eaves + 5; y < doorY - 8; y += 13) {
      for (let x = 8; x < w - 14; x += 13) windowAt(c, x, y, 9, 8);
    }
    for (const x of [8, w - 18]) windowAt(c, x, doorY + 1, 10, 8);
    doorAt(c, doorX, doorY, colour);
  } else {
    if (b.kind === 'house') {
      rect(c, '#5c4450', w - 24, -8, 11, 16);
      rect(c, '#b07868', w - 23, -7, 9, 15);
      rect(c, '#d0a090', w - 25, -10, 13, 4);
    }
    roof(c, colour, 1, 0, w - 2, eaves, p.snow);
    const side = b.kind === 'guide' ? [8, 22, w - 18] : [9, w - 20];
    for (const x of side) {
      windowAt(c, x, eaves + 8, 11, 9);
      if (b.kind !== 'house') continue;
      rect(c, '#8c5840', x - 2, eaves + 19, 15, 3);
      for (let i = 0; i < 5; i++) rect(c, ['#ff7088', '#ffd848', '#ffffff'][(i + b.style) % 3], x - 1 + i * 3, eaves + 17, 2, 2); // prettier-ignore
    }
    doorAt(c, doorX, doorY, mix(colour, '#402020', 0.3));
    if (b.kind === 'guide') {
      // A striped awning over the front.
      for (let x = 0; x < w - 8; x += 1) {
        const stripe = Math.floor(x / 6) % 2 === 0;
        rect(c, stripe ? '#f4f0e8' : '#d85858', 4 + x, eaves + 1, 1, 6 + (x % 6 > 0 && x % 6 < 5 ? 1 : 0)); // prettier-ignore
      }
    }
  }
  return el;
}

/** Boards, the joins between them, and the carpet. */
export const FLOORS: Record<TownLook, [string, string, string]> = {
  village: ['#e0b880', '#c89c64', '#c04c50'],
  city: ['#c8c0cc', '#aca4b4', '#a83c58'],
  seaside: ['#ecd8b0', '#d0b888', '#3c98b8'],
  woods: ['#b88c60', '#9c7048', '#3c7858'],
  hills: ['#ccb0a0', '#ac8c80', '#a03044'],
  business: ['#b8c4d4', '#9cacc0', '#3464a8'],
};

function room(c: Ctx, map: GameMap): void {
  const [floor, seam, carpet] = FLOORS[map.look];
  const wall = mix(PALETTES[map.look].walls, carpet, 0.14);
  const tileAt = (x: number, y: number) => map.tiles[y]?.[x] ?? ' ';
  map.tiles.forEach((row, y) =>
    row.forEach((tile, x) => {
      const [l, t] = [px(x), px(y)];
      if (tile === ' ') return;
      if ('Wwu'.includes(tile)) {
        rect(c, wall, l, t, 16, 16);
        rect(c, mix(wall, '#ffffff', 0.5), l, t, 16, 2);
        rect(c, mix(wall, '#402848', 0.22), l, t + 11, 16, 5);
        rect(c, mix(wall, '#402848', 0.4), l, t + 11, 16, 1);
        if (tile === 'w') windowAt(c, l + 3, t + 2, 10, 7);
        if (tile === 'u') {
          rect(c, '#2c2438', l, t, 16, 16);
          for (let i = 0; i < 4; i++) rect(c, mix('#8c8498', '#ffffff', i * 0.15), l + i, t + i * 4, 16 - i * 2, 3); // prettier-ignore
        }
        return;
      }
      rect(c, floor, l, t, 16, 16);
      for (const dy of [0, 8]) {
        rect(c, seam, l, t + dy, 16, 1);
        rect(c, mix(floor, '#ffffff', 0.25), l, t + dy + 1, 16, 1);
        rect(c, seam, l + ((x * 5 + y * 3 + dy) % 13), t + dy, 1, 8);
      }
      if (y === 1) {
        c.globalAlpha = 0.2;
        rect(c, '#201830', l, t, 16, 4);
        c.globalAlpha = 1;
      }
      if (tile === 'c' || (tile === 'o' && tileAt(x, y - 1) === 'c' && tileAt(x, y + 1) === 'c')) {
        rect(c, carpet, l, t, 16, 16);
        for (const dx of [0, 13]) {
          rect(c, '#ffd868', l + dx, t, 3, 16);
          rect(c, '#c89038', l + dx + 1, t, 1, 16);
        }
      }
      if (tile === 'd') {
        rect(c, '#784c4c', l + 1, t, 14, 9);
        rect(c, '#b07060', l + 2, t + 1, 12, 7);
        rect(c, '#e8c890', l + 4, t + 3, 8, 3);
      }
      if (tile === 'h') {
        rect(c, '#54382c', l, t - 12, 16, 26);
        rect(c, '#9c6c48', l + 1, t - 11, 14, 24);
        for (const [i, dy] of [-9, -1, 7].entries()) {
          rect(c, '#44302c', l + 2, t + dy, 12, 6);
          for (let k = 0; k < 5; k++) {
            const colour = ['#d85858', '#58a0d8', '#f0c858', '#68b878', '#c080d0'][(k + i + x) % 5];
            rect(c, colour, l + 2 + k * 2.4, t + dy + (k % 2), 2, 6 - (k % 2));
          }
        }
      }
      if (tile === 't') {
        const [left, right] = [tileAt(x - 1, y) !== 't', tileAt(x + 1, y) !== 't'];
        rect(c, 'rgb(30 20 50 / 0.2)', l, t + 13, 16, 3);
        rect(c, '#6c4430', l, t - 2, 16, 16);
        rect(c, '#d09860', l + (left ? 1 : 0), t - 1, 16 - (left ? 1 : 0) - (right ? 1 : 0), 10);
        rect(c, '#e8bc84', l + (left ? 1 : 0), t - 1, 15, 2);
        rect(c, '#a87048', l + (left ? 1 : 0), t + 9, 16 - (left ? 1 : 0) - (right ? 1 : 0), 4);
        if (map.id === 'guide') {
          // One of the friends' cards on each part of the table.
          rect(c, '#fffaf0', l + 4, t + 1, 7, 6);
          rect(c, ['#d85858', '#58a0d8', '#f0c858', '#68b878', '#c080d0'][x % 5], l + 5, t + 2, 5, 4); // prettier-ignore
        }
      }
      if (tile === 'k') {
        const [first, top] = [tileAt(x - 1, y) !== 'k', tileAt(x, y - 1) !== 'k'];
        rect(c, '#6c4430', l, t, 16, 16);
        rect(c, top ? '#f4f0f4' : '#5c88d8', l + (first ? 1 : 0), t + (top ? 1 : 0), 15, 15);
        if (top) {
          rect(c, '#ffffff', l + 3, t + 3, 10, 6);
          rect(c, '#d0c8dc', l + 3, t + 9, 10, 1);
          rect(c, '#5c88d8', l + (first ? 1 : 0), t + 11, 15, 5);
        }
        rect(c, '#88b0f0', l + (first ? 1 : 0), t + (top ? 11 : 6), 15, 2);
      }
      if (tile === 'p') {
        rect(c, 'rgb(30 20 50 / 0.2)', l + 2, t + 12, 12, 3);
        rect(c, '#7c4434', l + 4, t + 6, 8, 8);
        rect(c, '#c87850', l + 5, t + 6, 5, 7);
        disc(c, '#1c5c48', l + 8, t + 1, 7, 0.9);
        disc(c, '#38945c', l + 7, t, 5, 0.9);
        disc(c, '#80cc68', l + 6, t - 2, 2);
      }
      if (tile === 'i') {
        rect(c, 'rgb(30 20 50 / 0.2)', l + 3, t + 10, 13, 5);
        rect(c, '#544860', l + 2, t - 14, 12, 28);
        rect(c, '#f4ecf0', l + 3, t - 13, 9, 26);
        rect(c, '#d0c4d0', l + 9, t - 13, 3, 26);
        rect(c, carpet, l + 3, t - 8, 9, 3);
        rect(c, '#544860', l + 1, t + 10, 14, 4);
        rect(c, '#e0d4dc', l + 2, t + 10, 12, 3);
      }
    }),
  );
}

/** Something that stands up, so people can be in front of it or behind it. */
export type Standing = { image: HTMLCanvasElement; x: number; y: number; base: number };
export type Painted = {
  ground: HTMLCanvasElement;
  standing: Standing[];
  /** What moves: water, by tile. */
  water: { x: number; y: number }[];
  colour: string;
  /** The front of a tile of long grass, which hides your feet. */
  blades: HTMLCanvasElement;
};

function longGrass(p: Palette): { full: HTMLCanvasElement; front: HTMLCanvasElement } {
  const draw = (from: number) => {
    const { el, ctx: c } = canvas(TILE, TILE);
    for (const [bx, by] of [
      [0, 1],
      [8, 1],
      [4, 7],
      [12, 7],
      [-4, 7],
    ]) {
      if (by < from) continue;
      const [d, m, l] = p.long;
      rect(c, d, bx, by + 3, 8, 6);
      rect(c, d, bx + 1, by, 2, 4);
      rect(c, d, bx + 5, by, 2, 4);
      rect(c, m, bx + 1, by + 3, 6, 4);
      rect(c, m, bx + 1, by + 1, 1, 3);
      rect(c, m, bx + 5, by + 1, 1, 3);
      rect(c, l, bx + 3, by + 2, 1, 4);
      rect(c, l, bx + 1, by + 1, 1, 1);
      rect(c, l, bx + 5, by + 1, 1, 1);
    }
    return el;
  };
  return { full: draw(0), front: draw(5) };
}

const painted = new WeakMap<GameMap, Painted>();

export function paintMap(map: GameMap): Painted {
  const made = painted.get(map);
  if (made) return made;
  const p = PALETTES[map.look];
  const { el: ground, ctx: c } = canvas(px(map.w), px(map.h));
  const standing: Standing[] = [];
  const water: Painted['water'] = [];
  const grass = longGrass(p);
  const roll = dice(map.id.length * 131 + map.w * 7 + map.h);
  if (map.inside) room(c, map);
  else {
    map.tiles.forEach((row, y) => row.forEach((_, x) => grassTile(c, p, px(x), px(y), roll)));
    map.tiles.forEach((row, y) =>
      row.forEach((tile, x) => {
        const [l, t] = [px(x), px(y)];
        if (tile === '=') {
          patch(c, map, x, y, '=_', p.path, p.edge);
          for (let i = 0; i < 3; i++) rect(c, i ? p.edge : mix(p.path, '#ffffff', 0.5), l + 2 + roll() * 11, t + 2 + roll() * 11, 2, 1); // prettier-ignore
        }
        if (tile === ':' || (tile === '~' && map.look === 'seaside')) {
          patch(c, map, x, y, ':~_', '#f8ecc0', '#e0cc94');
          if (tile === ':') for (let i = 0; i < 3; i++) rect(c, '#e0cc94', l + roll() * 14, t + roll() * 14, 2, 1); // prettier-ignore
        }
        if (tile === '~') {
          patch(c, map, x, y, '~_', p.water, mix(p.water, '#183868', 0.35));
          const above = map.tiles[y - 1]?.[x];
          if (above !== undefined && !'~_'.includes(above)) {
            rect(c, mix(p.water, '#183868', 0.35), l, t + 1, 16, 3);
            rect(c, mix(p.water, '#ffffff', 0.55), l + 1, t + 4, 14, 1);
          }
          water.push({ x, y });
        }
        if (tile === '_') {
          rect(c, '#6c4838', l, t, 16, 16);
          for (let i = 0; i < 4; i++) {
            rect(c, '#c89468', l, t + i * 4, 16, 3);
            rect(c, '#e4b888', l, t + i * 4, 16, 1);
          }
          for (const [dx, side] of [
            [0, x - 1],
            [13, x + 1],
          ]) {
            if (map.tiles[y][side] === '~') rect(c, '#8c5c40', l + dx, t, 3, 16);
          }
        }
        if (tile === '*') flowers(c, l, t, roll);
        if (tile === ',') {
          for (const dx of [2, 8]) {
            rect(c, p.low, l + dx, t + 6, 1, 4);
            rect(c, p.low, l + dx + 2, t + 5, 1, 5);
            rect(c, p.low, l + dx + 4, t + 6, 1, 4);
            rect(c, p.high, l + dx + 1, t + 7, 1, 3);
          }
        }
        if (tile === '"') {
          rect(c, mix(p.grass, p.long[0], 0.45), l, t, 16, 16);
          c.drawImage(grass.full, l, t);
        }
        const stand = (w: number, h: number, draw: (c: Ctx) => void) => {
          const { el, ctx } = canvas(w, h);
          draw(ctx);
          standing.push({ image: el, x: l + (16 - w) / 2, y: t + 15 - h, base: t + 14 });
        };
        if (tile === '#') {
          const image = treeFor(map.look, Math.floor(roll() * 2));
          standing.push({ image, x: l + 8 - TREE.w / 2, y: t + 16 - TREE.h, base: t + 14 });
        }
        if (tile === 'f') {
          stand(16, 14, (f) => {
            rect(f, '#8c6048', 0, 4, 16, 3);
            rect(f, '#8c6048', 0, 9, 16, 2);
            rect(f, '#fffaf0', 0, 4, 16, 2);
            rect(f, '#fffaf0', 0, 9, 16, 1);
            for (const dx of [2, 10]) {
              rect(f, '#a89484', dx, 1, 4, 13);
              rect(f, '#ffffff', dx, 1, 3, 12);
            }
          });
        }
        if (tile === 'l') {
          stand(12, 34, (f) => {
            c.globalAlpha = 0.25;
            disc(c, '#182038', l + 10, t + 14, 6, 0.35);
            c.globalAlpha = 1;
            rect(f, '#38344c', 5, 10, 3, 23);
            rect(f, '#686484', 5, 10, 1, 23);
            rect(f, '#38344c', 3, 31, 7, 3);
            rect(f, '#38344c', 2, 1, 9, 10);
            rect(f, '#fff0a0', 3, 3, 7, 7);
            rect(f, '#ffffff', 4, 4, 3, 3);
            rect(f, '#38344c', 4, 0, 5, 1);
          });
        }
        if (tile === 'b') {
          stand(18, 14, (f) => {
            rect(f, '#5c4038', 1, 1, 16, 12);
            rect(f, '#c08858', 1, 1, 16, 2);
            rect(f, '#c08858', 1, 4, 16, 2);
            rect(f, '#e0ac78', 0, 8, 18, 3);
            rect(f, '#5c4038', 2, 11, 2, 3);
            rect(f, '#5c4038', 14, 11, 2, 3);
          });
        }
        if (tile === 's') {
          stand(16, 17, (f) => {
            rect(f, '#5c4038', 6, 10, 4, 7);
            rect(f, '#5c4038', 0, 0, 16, 12);
            rect(f, '#dcac74', 1, 1, 14, 10);
            rect(f, '#f4d0a0', 1, 1, 14, 2);
            rect(f, '#7c5844', 3, 4, 10, 1);
            rect(f, '#7c5844', 3, 7, 7, 1);
          });
        }
      }),
    );
    for (const b of map.buildings) {
      const image = building(b, map.look);
      standing.push({ image, x: px(b.x), y: px(b.y) - 12, base: px(b.y + b.h) - 4 });
    }
    for (const s of standing.filter((s) => s.image.width === 12)) glow(c, '#fff0a0', s.x + 6, s.y + 32, 14, 0.25); // prettier-ignore
  }
  const result = { ground, standing, water, colour: p.water, blades: grass.front };
  painted.set(map, result);
  return result;
}
