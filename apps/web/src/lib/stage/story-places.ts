import { TOWN_LOOKS, type TownLook } from '@crewquest/pack-schema';
import { building, FLOORS, PALETTES, TREE, treeFor } from '../world/paint';
import { dice, disc, dither, fade, glow, line, mix, rect, ring, STAGE_W, type Ctx } from './pixels';
import { floor, HORIZON, skyline, still, type Scene } from './set';

/**
 * Where story battles are fought. Each looks like the part of the map it starts on, in the same
 * colours and with the same trees and houses.
 */

/** In the long grass, on the road, at the guide's, in front of a leader, and at the very end. */
export const SETTINGS = ['grass', 'road', 'home', 'hall', 'final'] as const;
export type Setting = (typeof SETTINGS)[number];
export type StoryPlace = `${Setting}-${TownLook}`;
export const STORY_PLACES = SETTINGS.flatMap((setting) =>
  TOWN_LOOKS.map((look): StoryPlace => `${setting}-${look}`),
);

export function paintStoryPlace(place: StoryPlace, bottom: number): Scene {
  const [setting, look] = place.split('-') as [Setting, TownLook];
  if (setting === 'grass' || setting === 'road') return outdoors(look, setting === 'grass', bottom);
  return setting === 'home' ? home(look, bottom) : hall(look, setting === 'final', bottom);
}

const SKIES: Record<TownLook, string[]> = {
  village: ['#3c9cf0', '#64b8f8', '#94d4fc', '#c8ecfc', '#f0fcf4'],
  city: ['#4c90d8', '#78b0e8', '#a8ccf0', '#d0e0f4', '#f4ecdc'],
  seaside: ['#2c9cec', '#5cb8f4', '#94d8fc', '#d0f4fc', '#fff4d8'],
  woods: ['#3c88b8', '#5ca4bc', '#88c0b8', '#b4d8b8', '#dcecc4'],
  hills: ['#5c94d0', '#88b4e0', '#b4d0ec', '#dce8f8', '#f8fcff'],
  business: ['#4888d0', '#70a8e4', '#a0c8f0', '#cce0f4', '#e8f0f8'],
};

function clouds(): HTMLCanvasElement {
  return still((c) => {
    for (const [x, y, s] of [
      [40, 58, 0.8],
      [120, 48, 0.6],
      [204, 56, 1],
    ]) {
      for (const dx of [0, -STAGE_W]) {
        for (const [colour, lift] of [
          ['#c0d8f0', 2],
          ['#ffffff', 0],
        ] as const) {
          for (const [ox, oy, r] of [
            [-15, 3, 6],
            [-5, -2, 10],
            [8, 0, 8],
            [18, 4, 5],
          ]) {
            disc(c, colour, x + dx + ox * s, y + oy * s + lift, r * s);
          }
        }
      }
    }
  });
}

function mountains(c: Ctx): void {
  for (const [peak, tall, wide] of [
    [34, 44, 56],
    [96, 34, 50],
    [214, 56, 66],
    [158, 38, 50],
  ]) {
    for (let y = 0; y < tall; y++) {
      const half = (wide * y) / tall;
      const top = HORIZON - 6 - tall + y;
      const snow = y < tall * 0.5 - (y % 4);
      rect(c, snow ? '#ffffff' : '#90acd0', peak - half, top, half, 1);
      rect(c, snow ? '#c8d8f0' : '#7090bc', peak, top, half, 1);
    }
  }
}

function hills(c: Ctx, colour: string, base: number, size: number, step: number): void {
  for (let x = 0; x < STAGE_W; x++) {
    const top = Math.round(base + Math.sin(x * step + base) * size);
    rect(c, colour, x, top, 1, HORIZON - top + 2);
    rect(c, mix(colour, '#ffffff', 0.25), x, top, 1, 2);
  }
}

/** What you can see from the road: the sort of place it's leading to. */
function distance(c: Ctx, look: TownLook): void {
  const p = PALETTES[look];
  const roll = dice(27);
  const house = (x: number, style: number) =>
    c.drawImage(
      building({ kind: 'house', style, x: 0, y: 0, w: 4, h: 3, door: { x: 1, y: 2 } }, look),
      x,
      HORIZON - 57,
    );
  /** A row of trees, their feet just over the edge of the field. */
  const trees = (from: number, to: number, gap: number, drop = 0) => {
    for (let x = from; x < to; x += gap) {
      const image = treeFor(look, Math.floor(roll() * 2));
      c.drawImage(image, Math.round(x), HORIZON + 4 - TREE.h + Math.round(roll() * 3) + drop);
    }
  };
  if (look === 'village') {
    hills(c, '#80c4a4', 106, 7, 0.03);
    hills(c, '#5cb070', 116, 5, 0.045);
    house(88, 0);
    house(150, 1);
    trees(-10, 84, 17);
    trees(210, 240, 17);
  }
  if (look === 'city' || look === 'business') {
    const [far, near] = look === 'city' ? ['#a8b8d0', '#7888b0'] : ['#98bcd8', '#5c84b0'];
    const glass = look === 'city' ? ['#ffe8a8', '#c8dcf0'] : ['#d4f0ff', '#a0d4f4'];
    skyline(c, 21, { base: HORIZON, low: 30, high: 62, colour: far, edge: mix(far, '#ffffff', 0.3), lit: glass }); // prettier-ignore
    skyline(c, look === 'city' ? 8 : 15, { base: HORIZON, low: 16, high: 54, colour: near, edge: mix(near, '#ffffff', 0.25), lit: glass }); // prettier-ignore
    trees(-8, 240, look === 'city' ? 21 : 32);
    rect(c, mix(p.edge, '#302848', 0.3), 0, HORIZON - 1, STAGE_W, 3);
  }
  if (look === 'seaside') {
    fade(c, ['#3c94d0', '#48b0dc', '#74ccdc'], 0, 98, STAGE_W, 26);
    fade(c, ['#f8ecc0', '#ecd49c'], 0, 122, STAGE_W, 8);
    house(168, 1);
    trees(-10, 40, 18);
    trees(228, 240, 18);
  }
  if (look === 'woods') {
    hills(c, '#4c8c80', 96, 5, 0.05);
    for (let x = -14; x < STAGE_W; x += 13) {
      c.drawImage(treeFor(look), Math.round(x + roll() * 5), HORIZON - TREE.h - 12);
    }
    c.globalAlpha = 0.35;
    rect(c, '#88c0b8', 0, 0, STAGE_W, HORIZON);
    c.globalAlpha = 1;
    trees(-12, 240, 15);
  }
  if (look === 'hills') {
    mountains(c);
    hills(c, '#d0e0f0', 117, 4, 0.04);
    house(92, 0);
    trees(-10, 84, 16);
    trees(164, 240, 19);
  }
}

/** A tuft of the long grass from the map, `size` times as big, leaning over by `lean`. */
function tuft(c: Ctx, shades: string[], x: number, y: number, size: number, lean = 0): void {
  shades.forEach((shade, i) => {
    for (const [dx, tall] of [
      [-3, 6],
      [0, 9],
      [3, 7],
    ]) {
      const top = { x: x + (dx * 1.5 + i - 1) * size + lean, y: y - (tall - i * 2) * size };
      line(c, shade, { x: x + (dx + i * 0.5) * size, y }, top, Math.max(1, Math.round(size * (1.6 - i * 0.4)))); // prettier-ignore
    }
  });
}

function outdoors(look: TownLook, grass: boolean, bottom: number): Scene {
  const p = PALETTES[look];
  const tall = bottom - HORIZON;
  const sky = still((c) => fade(c, SKIES[look], 0, 0, STAGE_W, HORIZON));
  const drifting = clouds();
  const land = still((c) => {
    distance(c, look);
    fade(c, [p.high, p.grass, p.grass, p.low], 0, HORIZON, STAGE_W, tall);
    for (let y = HORIZON; y < bottom; y++) {
      if (Math.floor(Math.sqrt((y - HORIZON) / tall) * 7) % 2) continue;
      c.globalAlpha = 0.25;
      rect(c, p.high, 0, y, STAGE_W, 1);
      c.globalAlpha = 1;
    }
    const roll = dice(61);
    if (!grass) {
      // The road comes past one of you and goes off behind the other.
      for (let y = HORIZON; y < bottom; y++) {
        const t = (y - HORIZON) / tall;
        const mid = 168 - t * 74 + Math.sin(t * 4) * 12;
        const half = 13 + t * 78;
        rect(c, p.edge, mid - half - 2, y, half * 2 + 4, 1);
        rect(c, p.path, mid - half, y, half * 2, 1);
        for (let x = mid - half; x < mid + half; x++) {
          if (dither(Math.round(x), y, 0.1 + 0.2 * Math.abs((x - mid) / half) ** 3)) rect(c, mix(p.path, p.edge, 0.4), x, y, 1, 1); // prettier-ignore
        }
      }
      for (let i = 0; i < 46; i++) {
        const t = roll();
        const x = 168 - t * 74 + (roll() - 0.5) * 2 * (10 + t * 66);
        rect(c, i % 2 ? p.edge : mix(p.path, '#ffffff', 0.5), x, HORIZON + t * tall, 1 + t * 4, 1 + t); // prettier-ignore
      }
    }
    // Back to front, so nearer tufts cover the ones behind.
    for (let i = 0; i < (grass ? 330 : 60); i++) {
      const t = (i / (grass ? 330 : 60)) ** 1.5;
      const x = roll() * (STAGE_W + 12) - 6;
      const y = HORIZON + 5 + t * (tall - 5);
      const onRoad = Math.abs(x - (168 - t * 74 + Math.sin(t * 4) * 12)) < 18 + t * 82;
      if (grass) tuft(c, [...p.long], x, y, 0.7 + t * 1.1);
      else if (!onRoad) tuft(c, [p.low, p.grass, p.high], x, y, 0.4 + t * 0.6);
    }
    for (let i = 0; i < 24 && !p.snow && !grass; i++) {
      const t = roll();
      const x = roll() * STAGE_W;
      if (Math.abs(x - (168 - t * 74 + Math.sin(t * 4) * 12)) < 18 + t * 82) continue;
      const y = HORIZON + 6 + t * (tall - 8);
      const colour = ['#ffffff', '#ffd848', '#f890b8'][i % 3];
      rect(c, colour, x - 1, y, 3, 1);
      rect(c, colour, x, y - 1, 1, 3);
      rect(c, '#f0a030', x, y, 1, 1);
    }
  });
  return {
    light: p.snow ? '#e0ecff' : look === 'woods' ? '#d8e8a8' : '#fff2b0',
    draw(c, ms) {
      c.drawImage(sky, 0, 0);
      const drift = Math.floor((ms / 210) % STAGE_W);
      c.drawImage(drifting, drift, 0);
      c.drawImage(drifting, drift - STAGE_W, 0);
      c.drawImage(land, 0, 0);
      if (look === 'seaside') {
        const roll = dice(3);
        for (let i = 0; i < 40; i++) {
          const [x, y] = [48 + roll() * 116, 101 + roll() * 18];
          if (Math.sin(ms / 420 + i * 1.9) > 0.4) rect(c, '#d8f8fc', x, y, 2 + roll() * 5, 1);
        }
      }
    },
    front(c, ms) {
      if (grass) {
        // The nearest grass comes up round your feet, and leans with the wind.
        const roll = dice(88);
        for (let x = -4; x < STAGE_W + 4; x += 7) {
          const lean = Math.sin(ms / 700 + x / 30) * 3;
          tuft(c, [...p.long], x + roll() * 4, bottom + 1, 1.3 + roll() * 0.6, lean);
        }
      }
      if (p.snow) {
        const roll = dice(17);
        for (let i = 0; i < 44; i++) {
          const speed = 0.018 + roll() * 0.02;
          const y = (roll() * bottom + ms * speed) % bottom;
          const x = (roll() * STAGE_W + Math.sin(ms / 900 + i) * 8 + STAGE_W) % STAGE_W;
          rect(c, '#ffffff', x, y, i % 3 ? 1 : 2, i % 3 ? 1 : 2);
        }
      }
    },
  };
}

/** A wall with a skirting board, and a boarded floor in the colours of the room on the map. */
function shell(c: Ctx, wall: string, look: TownLook, bottom: number, dark = 0): void {
  const [boards, seam] = FLOORS[look].map((colour) => mix(colour, '#181430', dark));
  fade(c, [mix(wall, '#302040', 0.3), mix(wall, '#302040', 0.12), wall], 0, 0, STAGE_W, HORIZON);
  rect(c, mix(wall, '#302040', 0.35), 0, HORIZON - 9, STAGE_W, 9);
  rect(c, mix(wall, '#ffffff', 0.4), 0, HORIZON - 9, STAGE_W, 1);
  floor(c, [mix(boards, seam, 0.6), boards, mix(boards, '#ffffff', 0.12)], seam, 9, bottom);
  c.globalAlpha = 0.25;
  rect(c, '#201830', 0, HORIZON, STAGE_W, 3);
  c.globalAlpha = 1;
}

function pane(c: Ctx, x: number, y: number, w: number, h: number, sky: string[]): void {
  rect(c, '#4c4458', x - 3, y - 3, w + 6, h + 6);
  rect(c, '#fffaf0', x - 2, y - 2, w + 4, h + 4);
  fade(c, sky, x, y, w, h);
  c.globalAlpha = 0.5;
  for (let k = 0; k < h; k++) rect(c, '#ffffff', x + Math.max(0, w * 0.6 - k), y + k, Math.min(3, Math.max(0, w * 0.6 - k + 3)), 1); // prettier-ignore
  c.globalAlpha = 1;
  rect(c, '#fffaf0', x + w / 2 - 1, y, 2, h);
  rect(c, '#fffaf0', x, y + h / 2, w, 2);
  rect(c, '#b8a8a8', x - 4, y + h + 2, w + 8, 2);
}

function plant(c: Ctx, x: number, y: number, size: number): void {
  c.globalAlpha = 0.25;
  disc(c, '#201830', x + 2, y, 11 * size, 0.25);
  c.globalAlpha = 1;
  rect(c, '#7c4434', x - 6 * size, y - 11 * size, 12 * size, 11 * size);
  rect(c, '#c87850', x - 5 * size, y - 11 * size, 8 * size, 10 * size);
  rect(c, '#e0987c', x - 7 * size, y - 12 * size, 14 * size, 3 * size);
  disc(c, '#1c5c48', x, y - 22 * size, 12 * size, 0.95);
  disc(c, '#38945c', x - 1, y - 23 * size, 10 * size, 0.95);
  disc(c, '#80cc68', x - 3 * size, y - 27 * size, 4 * size, 0.8);
}

function star(c: Ctx, colour: string, x: number, y: number, r: number): void {
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    for (let k = 0; k < r; k += 0.5) {
      disc(c, colour, x + Math.cos(a) * k, y + Math.sin(a) * k, (1 - k / r) * r * 0.42);
    }
  }
}

/** A leader's hall: columns, banners and a marked-out floor. The last one is grander, by night. */
function hall(look: TownLook, grand: boolean, bottom: number): Scene {
  const p = PALETTES[look];
  const [, , carpet] = FLOORS[look];
  const wall = mix(mix(p.walls, carpet, 0.14), '#201848', grand ? 0.72 : 0);
  const trim = grand ? mix(p.hall, '#201848', 0.15) : p.hall;
  const stone = grand ? '#c8b8d8' : '#ffffff';
  const column = (c: Ctx, x: number, w: number) => {
    rect(c, mix(stone, '#403058', 0.55), x - 1, 0, w + 2, HORIZON);
    rect(c, stone, x, 0, w, HORIZON);
    rect(c, mix(stone, '#403058', 0.12), x + w * 0.45, 0, w * 0.55, HORIZON);
    rect(c, mix(stone, '#403058', 0.28), x + w * 0.75, 0, w * 0.25, HORIZON);
    rect(c, mix(stone, '#403058', 0.55), x - 4, HORIZON - 7, w + 8, 9);
    rect(c, stone, x - 3, HORIZON - 6, w + 6, 3);
    rect(c, mix(stone, '#403058', 0.18), x - 3, HORIZON - 3, w + 6, 4);
  };
  const back = still((c) => {
    shell(c, wall, look, bottom, grand ? 0.35 : 0);
    const sky = grand ? ['#101440', '#2c2c70', '#6c4488', '#d07080'] : SKIES[look];
    for (const x of [22, 190]) {
      pane(c, x, 40, 30, 54, sky);
      if (!grand) continue;
      for (const [dx, dy] of [
        [5, 6],
        [20, 12],
        [11, 22],
        [25, 28],
      ]) {
        rect(c, '#ffffff', x + dx, 40 + dy, 1, 1);
      }
    }
    // A raised stage at the back with the crest over it, and steps or a door behind.
    rect(c, mix(trim, '#201830', 0.4), 72, 0, 96, HORIZON);
    rect(c, mix(trim, '#201830', 0.15), 75, 0, 90, HORIZON);
    for (let x = 75; x < 165; x += 9) rect(c, mix(trim, '#201830', 0.28), x, 0, 3, HORIZON);
    if (grand) {
      for (let i = 0; i < 6; i++) {
        rect(c, mix('#8c7cb0', '#ffffff', i * 0.08), 98 - i * 3, 92 + i * 6, 44 + i * 6, 6);
        rect(c, mix('#c8b8e8', '#ffffff', i * 0.1), 98 - i * 3, 92 + i * 6, 44 + i * 6, 2);
        rect(c, carpet, 111 - i, 92 + i * 6, 18 + i * 2, 6);
        rect(c, mix(carpet, '#ffffff', 0.25), 111 - i, 92 + i * 6, 18 + i * 2, 1);
      }
      rect(c, '#0c0a24', 104, 58, 32, 34);
      ring(c, '#ffd868', 120, 60, 17, 2);
      disc(c, '#0c0a24', 120, 60, 16);
      rect(c, '#0c0a24', 104, 60, 32, 32);
      rect(c, '#ffd868', 102, 60, 2, 32);
      rect(c, '#ffd868', 136, 60, 2, 32);
    } else {
      disc(c, '#4c3820', 120, 70, 25);
      disc(c, '#ffd850', 120, 70, 24);
      disc(c, '#c89038', 120, 71, 20);
      disc(c, trim, 120, 70, 19);
      star(c, '#fff4c0', 120, 71, 15);
      rect(c, '#6c4430', 80, 116, 80, 12);
      rect(c, '#d09860', 80, 113, 80, 4);
      rect(c, '#e8bc84', 80, 113, 80, 1);
    }
    // Banners between the columns.
    for (const x of [59, 171]) {
      rect(c, mix(trim, '#201830', 0.35), x - 1, 30, 12, 68);
      rect(c, trim, x, 30, 10, 66);
      rect(c, mix(trim, '#ffffff', 0.3), x, 30, 2, 66);
      for (let k = 0; k < 5; k++) rect(c, wall, x + 5 - k, 97 - k, k * 2, 1);
      disc(c, '#ffe078', x + 5, 54, 3);
    }
    for (const x of [4, 74, 154, 224]) column(c, x, 12);
    if (!grand) for (const x of [32, 206]) plant(c, x, HORIZON + 3, 0.9);

    // The floor's marked out like a sports hall, with the crest in the middle.
    const line2 = grand ? '#ffd868' : '#ffffff';
    const mid = HORIZON + 40;
    for (const [r, colour] of [
      [70, line2],
      [69, line2],
      [67, mix(carpet, '#ffffff', 0.1)],
    ] as const) {
      ring(c, colour, 120, mid, r, 2, 0.36);
    }
    c.globalAlpha = 0.55;
    disc(c, carpet, 120, mid, 66, 0.36);
    c.globalAlpha = 1;
    rect(c, line2, 0, mid - 1, 50, 2);
    rect(c, line2, 190, mid - 1, 50, 2);
    for (const way of [-1, 1]) {
      line(c, line2, { x: 120 + way * 96, y: HORIZON + 6 }, { x: 120 + way * 176, y: bottom }, 2);
    }
    rect(c, line2, 24, HORIZON + 6, 192, 1);
    if (grand) {
      c.globalAlpha = 0.5;
      for (let y = HORIZON; y < bottom; y++) {
        const t = (y - HORIZON) / (bottom - HORIZON);
        rect(c, carpet, 120 - 17 - t * 26, y, 34 + t * 52, 1);
      }
      c.globalAlpha = 1;
    }
  });
  return {
    light: grand ? '#c090ff' : '#fff0d8',
    draw(c, ms) {
      c.drawImage(back, 0, 0);
      if (grand) {
        // Lamps on the columns, and spotlights that wander.
        for (const x of [10, 80, 160, 230]) {
          const flicker = 0.5 + 0.08 * Math.sin(ms / 140 + x);
          glow(c, '#ffc860', x, 66, 20, flicker);
          rect(c, '#5c4020', x - 3, 70, 6, 5);
          disc(c, '#ffe8a0', x, 67, 3, 1.3);
        }
        for (const [i, x] of [40, 200].entries()) {
          const aim = Math.sin(ms / 1500 + i * 2.4) * 34 + (i ? -30 : 30);
          c.globalAlpha = 0.5;
          c.fillStyle = '#ffe8b0';
          for (let y = 0; y < bottom - 40; y++) {
            const t = y / (bottom - 40);
            const [from, half] = [x + aim * t, 3 + t * 20];
            for (let px = Math.round(from - half); px < from + half; px++) {
              if (dither(px, y, 0.24 * (1 - t * 0.6))) c.fillRect(px, y, 1, 1);
            }
          }
          c.globalAlpha = 1;
        }
      } else {
        // Sun through the windows, slanting over the floor.
        c.globalAlpha = 0.13 + 0.02 * Math.sin(ms / 1600);
        for (const x of [22, 190]) {
          for (let k = 0; k < 34; k++) rect(c, '#fff8d0', x - 8 - k * 0.8, HORIZON + 3 + k, 34 + k * 0.5, 1); // prettier-ignore
        }
        c.globalAlpha = 1;
      }
    },
    front(c, ms) {
      const roll = dice(77);
      for (let i = 0; i < 16; i++) {
        const x = (roll() * STAGE_W + Math.sin(ms / 1800 + i) * 9 + STAGE_W) % STAGE_W;
        const y = HORIZON - 90 + ((roll() * 150 + ms / 190) % 150);
        if (Math.sin(ms / 700 + i * 2) > 0.3) rect(c, grand ? '#ffd868' : '#ffffff', x, y, 1, 1);
      }
    },
  };
}

/** At the guide's: shelves, a table and a rug. */
function home(look: TownLook, bottom: number): Scene {
  const [, , carpet] = FLOORS[look];
  const wall = mix(PALETTES[look].walls, carpet, 0.14);
  const spines = ['#d85858', '#58a0d8', '#f0c858', '#68b878', '#c080d0', '#f0e8d8'];
  const back = still((c) => {
    shell(c, wall, look, bottom);
    for (let x = 4; x < STAGE_W; x += 12) {
      for (let y = 4; y < 116; y += 12) rect(c, mix(wall, carpet, 0.16), x + ((y / 12) % 2 < 1 ? 0 : 6), y, 2, 2); // prettier-ignore
    }
    const roll = dice(9);
    for (const [x, w] of [
      [6, 64],
      [196, 40],
    ]) {
      rect(c, '#54382c', x, 44, w, 86);
      rect(c, '#9c6c48', x + 1, 45, w - 2, 84);
      for (const y of [48, 68, 88, 108]) {
        rect(c, '#44302c', x + 4, y, w - 8, 17);
        for (let bx = x + 5; bx < x + w - 9;) {
          const [bw, bh] = [3 + Math.floor(roll() * 3), 10 + Math.floor(roll() * 6)];
          const colour = spines[Math.floor(roll() * spines.length)];
          rect(c, colour, bx, y + 17 - bh, bw, bh);
          rect(c, mix(colour, '#201830', 0.3), bx + bw - 1, y + 17 - bh, 1, bh);
          bx += bw + (roll() > 0.8 ? 4 : 0);
        }
      }
    }
    pane(c, 88, 44, 34, 40, SKIES[look]);
    pane(c, 142, 44, 34, 40, SKIES[look]);
    // The table, with everybody's cards out on it.
    rect(c, '#6c4430', 82, 108, 98, 6);
    rect(c, '#d09860', 83, 102, 96, 8);
    rect(c, '#e8bc84', 83, 102, 96, 2);
    for (const x of [86, 170]) rect(c, '#6c4430', x, 113, 6, 18);
    for (let i = 0; i < 5; i++) {
      rect(c, '#fffaf0', 92 + i * 17, 95, 9, 9);
      rect(c, spines[i], 93 + i * 17, 96, 7, 6);
    }
    plant(c, 184, HORIZON + 4, 0.9);
    const mid = HORIZON + 46;
    disc(c, mix(carpet, '#201830', 0.3), 118, mid + 2, 84, 0.38);
    disc(c, '#ffd868', 118, mid, 84, 0.38);
    disc(c, carpet, 118, mid, 80, 0.37);
    ring(c, mix(carpet, '#ffffff', 0.35), 118, mid, 68, 2, 0.36);
  });
  return {
    light: '#ffe8c0',
    draw(c, ms) {
      c.drawImage(back, 0, 0);
      // A lamp over the table.
      const sway = Math.sin(ms / 1500) * 1.4;
      line(c, '#4c4458', { x: 131, y: 0 }, { x: 131 + sway, y: 44 });
      for (let k = 0; k < 8; k++) rect(c, carpet, 131 + sway - 4 - k, 44 + k, 9 + k * 2, 1);
      rect(c, '#fff4c0', 131 + sway - 8, 52, 17, 2);
      glow(c, '#ffd880', 131 + sway, 60, 30, 0.4);
    },
  };
}
