import type { CrewType, Status } from '@crewquest/pack-schema';
import { clamp, dice, disc, easeOut, glow, lerp, line, mix, part, rect, ring, STAGE_H, STAGE_W, stamp, type Ctx, type Mark, type Point } from './pixels'; // prettier-ignore

/**
 * What a move looks like. Each type throws its own things along its own path and bursts in its own
 * way, so you can tell them apart without reading.
 */

type Glyph = { rows: string[]; colours: Record<string, string> };
const K = '#181430';

const BULB: Glyph = {
  rows: ['..kkkkk..', '.kyyyyyk.', 'kywwyyyyk', 'kywyyyyyk', 'kyyyyyyyk', '.kyyoyyk.', '..kyoyk..', '..kgggk..', '..kgggk..', '...kkk...'], // prettier-ignore
  colours: { k: K, y: '#ffe04a', w: '#ffffff', o: '#f09020', g: '#a8b0d0' },
};
/** Drawn flying to the right. */
const FIST: Glyph = {
  rows: [
    '......kkkkk..',
    'kkkkkkyyyyyk.',
    'krrwkoooookkk',
    'krrwkooyyyyyk',
    'krrwkoooookkk',
    'krrwkooyyyyyk',
    'krrwkoooookkk',
    'krrwkkkooyyyk',
    'kkkkkyyokokk.',
    '....koooook..',
    '.....kkkkk...',
  ],
  colours: { k: K, o: '#ff9a4a', y: '#ffd890', r: '#d83c3c', w: '#ffffff' },
};
const BOLT: Glyph = {
  rows: [
    '...kkkk.',
    '..kyyk..',
    '.kyyk...',
    'kyyykkk.',
    'kkkyyyk.',
    '..kyyk..',
    '.kyyk...',
    '.kyk....',
    '.kk.....',
  ],
  colours: { k: K, y: '#ff5cc8' },
};
const FLAKE: Glyph = {
  rows: ['....w....', '.w..w..w.', '..w.b.w..', '...bwb...', 'wwbwwwbww', '...bwb...', '..w.b.w..', '.w..w..w.', '....w....'], // prettier-ignore
  colours: { w: '#ffffff', b: '#7ad4ff' },
};
const HEART: Glyph = {
  rows: ['.kkk.kkk.', 'kpppkpppk', 'kpwppppdk', 'kpwppppdk', 'kpppppddk', '.kpppddk.', '..kpddk..', '...kdk...', '....k....'], // prettier-ignore
  colours: { k: K, p: '#ff6ea8', w: '#ffffff', d: '#d83878' },
};
const STAR: Glyph = {
  rows: ['.....k.....', '....kyk....', '....kyk....', 'kkkkywykkkk', 'kyyywwyyyok', '.kyyyyyyok.', '..kyyyyok..', '..kyyoyok..', '.kyyokoyok.', '.kyokkkoyk.', '.kkk...kkk.'], // prettier-ignore
  colours: { k: K, y: '#ffe04a', w: '#ffffff', o: '#f0a020' },
};
const GEM: Glyph = {
  rows: ['..kkkkkkk..', '.kwbbwbbdk.', 'kwbbbwbbbdk', 'kkkkkkkkkkk', '.kbwbbbddk.', '..kbwbddk..', '...kbbdk...', '....kbk....', '.....k.....'], // prettier-ignore
  colours: { k: K, b: '#5c9cff', w: '#e8f4ff', d: '#2c58c8' },
};
const COG: Glyph = {
  rows: ['....kkk....', '.kk.kgk.kk.', 'kggkgggkggk', 'kggggggggdk', '.kggkkkgdk.', 'kggk...kgdk', 'kggk...kgdk', '.kggkkkgdk.', 'kggggggggdk', 'kgdkgddkddk', '.kk.kkk.kk.'], // prettier-ignore
  colours: { k: K, g: '#e0a860', d: '#a86b32' },
};
const PAINT: Glyph = {
  rows: [
    '..kkkk...',
    '.kggggkk.',
    'kgwggggdk',
    'kwggggggk',
    'kggggggdk',
    'kgggggddk',
    '.kggdddk.',
    '..kkkkk..',
  ],
  colours: { k: K, g: '#3fe0a8', w: '#ffffff', d: '#1c9870' },
};
const SLAP: Glyph = {
  rows: [
    '...kkk...',
    '..kwwwk..',
    '.kwwwwwk.',
    'kwwwwwwsk',
    'kwwwwwwsk',
    'kwwwwwwsk',
    '.kwwwssk.',
    '..kssk...',
  ],
  colours: { k: K, w: '#ffffff', s: '#a8b0d0' },
};
const NOTE: Glyph = {
  rows: [
    '...kkkkk',
    '...kyyyk',
    '...kykyk',
    '...kykyk',
    '.kkkykkk',
    'kyyykyyk',
    'kyyykyyk',
    '.kkk.kk.',
  ],
  colours: { k: K, y: '#ffd23e' },
};

type Path = 'straight' | 'arc' | 'wave' | 'zigzag' | 'spiral' | 'roll';
type Style = {
  glyph: Glyph;
  /** What the pieces are after it lands, if not the same thing smaller. */
  shard?: Glyph;
  path: Path;
  count: number;
  colours: [string, string, string];
};

const PLAIN: Style = { glyph: SLAP, shard: STAR, path: 'straight', count: 1, colours: ['#ffffff', '#c8d0f0', '#8890b8'] }; // prettier-ignore
const STYLES: Record<CrewType, Style> = {
  smarts: { glyph: BULB, path: 'arc', count: 3, colours: ['#fff0a0', '#9c8cff', '#6c5ce7'] },
  muscle: { glyph: FIST, shard: STAR, path: 'straight', count: 1, colours: ['#ffe0a0', '#ff9a4a', '#e1663a'] }, // prettier-ignore
  chaos: { glyph: BOLT, path: 'zigzag', count: 5, colours: ['#ffffff', '#ff7ad0', '#d63384'] },
  chill: { glyph: FLAKE, path: 'wave', count: 6, colours: ['#ffffff', '#a8e8ff', '#3fa9d8'] },
  charm: { glyph: HEART, path: 'spiral', count: 5, colours: ['#ffffff', '#ffb0d0', '#f2609c'] },
  hype: { glyph: STAR, shard: NOTE, path: 'wave', count: 4, colours: ['#ffffff', '#ffe878', '#f4b020'] }, // prettier-ignore
  swagger: { glyph: GEM, path: 'straight', count: 4, colours: ['#ffffff', '#8cbcff', '#3c68e0'] },
  grind: { glyph: COG, path: 'roll', count: 2, colours: ['#ffe8b8', '#e0a860', '#a86b32'] },
  flair: { glyph: PAINT, shard: STAR, path: 'arc', count: 6, colours: ['#d8fff0', '#3fe0a8', '#ff6ea8'] }, // prettier-ignore
};
const style = (type: CrewType | null) => (type ? STYLES[type] : PLAIN);

const glyph = (c: Ctx, g: Glyph, p: Point, scale = 1) =>
  stamp(c, g.rows, g.colours, p.x, p.y, scale);

function along(path: Path, from: Mark, to: Mark, t: number, i: number): Point {
  const x = lerp(from.x, to.x, t);
  const y = lerp(from.y, to.y, t);
  const side = i % 2 ? 1 : -1;
  switch (path) {
    case 'arc':
      return { x, y: y - Math.sin(t * Math.PI) * (34 + i * 7) };
    case 'wave':
      return { x, y: y + Math.sin(t * 9 + i * 1.3) * 13 };
    case 'zigzag':
      return { x, y: y + (Math.abs(((t * 4 + i * 0.4) % 2) - 1) * 2 - 1) * 22 * side };
    case 'spiral':
      return {
        x: x + Math.cos(t * 12 + i * 1.3) * 12,
        y: y + Math.sin(t * 12 + i * 1.3) * 18 * (1 - t * 0.5),
      };
    case 'roll':
      return {
        x,
        y: lerp(from.floor, to.floor, t) - 12 - Math.abs(Math.sin(t * Math.PI * 2.5 + i)) * 26,
      };
    default:
      return { x, y: y + (i % 3) * 9 - 9 * Math.min(1, i) };
  }
}

/** The move on its way across, `t` from 0 to 1. */
export function drawFlight(
  c: Ctx,
  type: CrewType | null,
  from: Mark,
  to: Mark,
  t: number,
  big: boolean,
): void {
  if (t <= 0 || t >= 1) return;
  const s = style(type);
  const flip = to.x < from.x;
  const thrown = flip
    ? { ...s.glyph, rows: s.glyph.rows.map((r) => [...r].reverse().join('')) }
    : s.glyph;
  const count = big ? s.count * 2 + 1 : s.count;
  const spread = count > 1 ? (big ? 0.55 : 0.34) : 0;
  for (let i = 0; i < count; i++) {
    const own = (t - (i / count) * spread) / (1 - spread);
    if (own <= 0 || own >= 1) continue;
    const at = own ** 1.35;
    // Bigger on the way towards you, smaller going away.
    const near = lerp(from.scale, to.scale, at);
    // A trail of shrinking blocks behind each one.
    for (let k = 5; k > 0; k--) {
      const p = along(s.path, from, to, Math.max(0, at - k * 0.035), i);
      disc(c, s.colours[k > 3 ? 2 : k > 1 ? 1 : 0], p.x, p.y, ((big ? 6 : 4) - k * 0.6) * near);
    }
    const lone = s.count === 1;
    glyph(c, thrown, along(s.path, from, to, at, i), (lone ? 2.4 : 1.3) * (big ? 1.2 : 1) * near);
  }
  if (big) {
    // Streaks of light down the whole path.
    const roll = dice(Math.floor(t * 14));
    for (let i = 0; i < 9; i++) {
      const off = (roll() - 0.5) * 62;
      const far = clamp(t * 1.3 - roll() * 0.5);
      const [x, y] = [lerp(from.x, to.x, far), lerp(from.y, to.y, far) + off];
      rect(c, s.colours[i % 2], x - 14, y, 14 + roll() * 22, i % 3 ? 1 : 2);
    }
  }
}

/** The burst where a move lands, `t` from 0 to 1. */
export function drawBurst(
  c: Ctx,
  type: CrewType | null,
  at: Mark,
  t: number,
  size: number,
  seed: number,
): void {
  if (t <= 0 || t >= 1) return;
  const s = style(type);
  const [light, mid, deep] = s.colours;
  const roll = dice(seed);
  const out = easeOut(t);
  if (t < 0.3) {
    // A spiky flash first.
    const r = size * (0.45 + t);
    const spikes = 8;
    for (const [colour, scale] of [
      [deep, 1.25],
      [mid, 1],
      [light, 0.68],
    ] as const) {
      for (let i = 0; i < spikes; i++) {
        const a = (i / spikes) * Math.PI * 2 + 0.3;
        const long = r * scale * (i % 2 ? 1.5 : 1.05);
        for (let k = 0; k < long; k += 1.5) {
          disc(
            c,
            colour,
            at.x + Math.cos(a) * k,
            at.y + Math.sin(a) * k,
            (1 - k / long) * r * 0.32,
          );
        }
      }
      disc(c, colour, at.x, at.y, r * scale * 0.62);
    }
  }
  if (t > 0.08 && t < 0.75) {
    ring(c, light, at.x, at.y, size * (0.5 + out * 1.5), Math.max(1, 5 * (1 - t * 1.3)));
    ring(c, mid, at.x, at.y, size * (0.4 + out * 1.1), Math.max(1, 4 * (1 - t * 1.3)));
  }
  const pieces = Math.round(size * 0.65);
  for (let i = 0; i < pieces; i++) {
    const a = roll() * Math.PI * 2;
    const far = size * (0.7 + roll() * 1.7);
    const p = {
      x: at.x + Math.cos(a) * far * out,
      y: at.y + Math.sin(a) * far * out * 0.85 + t * t * 26,
    };
    const shrink = 1 - part(t, 0.55, 1);
    if (i % 3 === 0)
      glyph(c, i % 6 ? (s.shard ?? s.glyph) : s.glyph, p, Math.max(0.35, shrink * (0.6 + roll() * 0.6))); // prettier-ignore
    else {
      const w = Math.max(1, Math.round((1 + roll() * 3) * shrink));
      rect(c, s.colours[i % 3], p.x, p.y, w, w);
    }
  }
  if (type === 'muscle' || type === 'grind') {
    // The floor cracks.
    for (let i = 0; i < 6 && t < 0.8; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      line(c, deep, { x: at.x, y: at.floor - 2 }, { x: at.x + Math.cos(a) * 44 * out, y: at.floor - 2 + Math.sin(a) * 11 * out }, 2); // prettier-ignore
    }
  }
  if (type === 'chaos' && t < 0.6) {
    for (let i = 0; i < 4; i++) {
      let p = { x: at.x + (roll() - 0.5) * 60, y: at.floor - 138 };
      const flick = dice(seed + i + Math.floor(t * 12) * 7);
      while (p.y < at.floor - 6) {
        const next = { x: p.x + (flick() - 0.5) * 20, y: p.y + 8 + flick() * 12 };
        line(c, i % 2 ? light : mid, p, next, i % 2 ? 1 : 2);
        p = next;
      }
    }
  }
}

/** Light gathering round someone using a move that doesn't hit. */
export function drawCast(c: Ctx, type: CrewType | null, at: Mark, t: number): void {
  if (t <= 0 || t >= 1) return;
  const s = style(type);
  const { scale } = at;
  const base = at.floor - 2;
  for (let i = 0; i < 3; i++) {
    const own = (t * 1.4 + i / 3) % 1;
    ring(c, s.colours[i], at.x, base - own * 78 * scale, 38 * scale * (1 - own * 0.35), 2, 0.28);
  }
  for (let i = 0; i < 7; i++) {
    const own = (t * 1.2 + i / 7) % 1;
    const a = i * 2.2 + own * 4;
    glyph(
      c,
      s.glyph,
      { x: at.x + Math.cos(a) * 40 * scale, y: base - own * 96 * scale },
      0.8 * scale * (1 - own * 0.5),
    );
  }
}

const ARROW_UP: Glyph = {
  rows: [
    '...kk...',
    '..kaak..',
    '.kaaaak.',
    'kaaaaaak',
    'kkkaakkk',
    '..kaak..',
    '..kaak..',
    '..kkkk..',
  ],
  colours: { k: K, a: '#5cf08c' },
};
const ARROW_DOWN: Glyph = { rows: [...ARROW_UP.rows].reverse(), colours: { k: K, a: '#ff6c6c' } };
const PLUS: Glyph = {
  rows: ['..kkk..', '..kgk..', 'kkkgkkk', 'kgggggk', 'kkkgkkk', '..kgk..', '..kkk..'],
  colours: { k: K, g: '#7dffa0' },
};
const ZED: Glyph = {
  rows: ['kkkkkkk', 'kwwwwwk', 'kkkkwwk', '.kkwkk.', 'kwwkkkk', 'kwwwwwk', 'kkkkkkk'],
  colours: { k: K, w: '#c8e0ff' },
};
const DROP: Glyph = {
  rows: ['..k..', '.kbk.', '.kbk.', 'kbwbk', 'kbbbk', '.kkk.'],
  colours: { k: K, b: '#6cc8ff', w: '#ffffff' },
};
const CROSS: Glyph = {
  rows: [
    '.rr..rr.',
    '.rr..rr.',
    'rrr..rrr',
    '........',
    '........',
    'rrr..rrr',
    '.rr..rr.',
    '.rr..rr.',
  ],
  colours: { r: '#ff3c3c' },
};
const PUFF: Glyph = {
  rows: ['..www..', '.wwwww.', 'wwwwwss', 'wwwwsss', '.wsss..'],
  colours: { w: '#ffffff', s: '#c8d0e8' },
};

export function drawStat(c: Ctx, at: Mark, t: number, rising: boolean): void {
  if (t >= 1) return;
  for (let i = 0; i < 8; i++) {
    const own = part(t, (i % 4) * 0.12, 0.6 + (i % 4) * 0.12);
    if (own <= 0 || own >= 1) continue;
    const y = at.floor - 6 - (rising ? own : 1 - own) * 94 * at.scale;
    const x = at.x + (((i * 29) % 77) - 38) * at.scale;
    glyph(c, rising ? ARROW_UP : ARROW_DOWN, { x, y }, 1.5 * at.scale);
  }
}

export function drawHeal(c: Ctx, at: Mark, t: number): void {
  if (t >= 1) return;
  glow(c, '#7dffa0', at.x, at.y, Math.round(46 * at.scale), Math.sin(t * Math.PI) * 0.7);
  for (let i = 0; i < 10; i++) {
    const own = part(t, (i % 5) * 0.1, 0.55 + (i % 5) * 0.1);
    if (own <= 0 || own >= 1) continue;
    const x = at.x + (((i * 31) % 81) - 40 + Math.sin(own * 7 + i) * 4) * at.scale;
    glyph(c, PLUS, { x, y: at.floor - 6 - own * 92 * at.scale }, (1 + (i % 3) * 0.35) * at.scale);
  }
}

export function drawRest(c: Ctx, at: Mark, t: number): void {
  if (t >= 1) return;
  for (let i = 0; i < 12; i++) {
    const own = part(t, (i % 4) * 0.14, 0.5 + (i % 4) * 0.14);
    if (own <= 0 || own >= 1) continue;
    const a = i * 2.1;
    const far = 62 * at.scale * (1 - own);
    disc(c, i % 2 ? '#ffe04a' : '#fff8c8', at.x + Math.cos(a) * far, at.y + Math.sin(a) * far, 3 - own * 1.5); // prettier-ignore
  }
  ring(c, '#ffe04a', at.x, at.y, (20 + Math.sin(t * Math.PI) * 24) * at.scale, 2);
}

export function drawDust(c: Ctx, at: Point, t: number, size: number): void {
  if (t <= 0 || t >= 1) return;
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const far = (20 + (i >> 1) * 9) * easeOut(t) * size;
    glyph(c, PUFF, { x: at.x + side * far, y: at.y - (i % 3) * 4 - t * 8 }, (1.7 - t * 1.4) * size);
  }
}

/** What hangs round someone for as long as a status lasts. */
export function drawStatus(c: Ctx, status: Status, at: Mark, ms: number): void {
  /** Offsets are from the chin of somebody at full size. */
  const put = (g: Glyph, dx: number, dy: number, size: number) =>
    glyph(c, g, { x: at.x + dx * at.scale, y: at.y + (dy - 16) * at.scale }, size * at.scale);
  if (status === 'asleep') {
    for (let i = 0; i < 3; i++) {
      const own = (ms / 2400 + i / 3) % 1;
      put(ZED, 22 + own * 20 + Math.sin(own * 6) * 4, -26 - own * 36, 0.7 + own * 0.9);
    }
  } else if (status === 'flustered') {
    for (let i = 0; i < 4; i++) {
      const own = (ms / 900 + i / 4) % 1;
      put(DROP, (i % 2 ? 1 : -1) * (24 + own * 16), -34 + own * own * 34 - own * 12, 1.2);
    }
  } else {
    put(CROSS, 27, -32, 1.5 * (1 + Math.max(0, Math.sin(ms / 170)) * 0.3));
    for (let i = 0; i < 2; i++) {
      const own = (ms / 1100 + i / 2) % 1;
      put(PUFF, (i ? 1 : -1) * (26 + own * 10), -14 - own * 26, 1 - own * 0.5);
    }
  }
}

/** Flames round the feet of someone on a hot streak, taller each step. */
export function drawFlames(c: Ctx, at: Mark, streak: number, ms: number): void {
  if (streak <= 0) return;
  const base = at.floor + 5 * at.scale;
  for (const [colour, scale] of [
    ['#e83c28', 1],
    ['#ff9a28', 0.7],
    ['#ffe878', 0.38],
  ] as const) {
    for (let i = -4; i <= 4; i++) {
      const lick = 0.65 + Math.sin(ms / 85 + i * 2.3) * 0.35;
      const tall = (7 + streak * 6) * at.scale * lick * scale * (1 - Math.abs(i) * 0.1);
      const fx = at.x + i * 9 * at.scale;
      for (let k = 0; k < tall; k++) {
        const w = (1 - k / tall) * 8 * at.scale * scale + 1;
        rect(c, colour, fx - w / 2 + Math.sin(ms / 90 + k * 0.5 + i) * (k / 7), base - k, w, 1);
      }
    }
  }
}

/** Lines rushing past behind a close-up. */
export function drawSpeedLines(c: Ctx, colour: string, ms: number, way: number): void {
  rect(c, mix(colour, '#100820', 0.45), 0, 0, STAGE_W, STAGE_H);
  const roll = dice(77);
  for (let i = 0; i < 74; i++) {
    const y = roll() * STAGE_H;
    const long = 34 + roll() * 110;
    const speed = 0.5 + roll() * 0.9;
    const gone = (roll() * 400 + ms * speed) % (STAGE_W + long);
    const x = way > 0 ? gone - long : STAGE_W - gone;
    const shade = [mix(colour, '#ffffff', 0.55), colour, mix(colour, '#100820', 0.2), '#ffffff'];
    rect(c, shade[i % 7 === 0 ? 3 : i % 3], x, y, long, 1 + Math.floor(roll() * 3));
  }
}

export function drawConfetti(c: Ctx, ms: number): void {
  const roll = dice(41);
  const colours = ['#ff5c8c', '#ffe04a', '#5ce0ff', '#7dff8a', '#c88cff', '#ffffff'];
  for (let i = 0; i < 90; i++) {
    const start = roll() * 1700;
    if (ms < start) continue;
    const speed = 0.05 + roll() * 0.05;
    const y = ((ms - start) * speed) % (STAGE_H + 10);
    const x = roll() * STAGE_W + Math.sin(ms / 330 + i) * 7;
    const turn = Math.abs(Math.sin(ms / 130 + i));
    rect(c, colours[i % 6], x, y - 5, 1 + turn * 3, 3);
  }
}

export const burstColours = (type: CrewType | null) => style(type).colours;
