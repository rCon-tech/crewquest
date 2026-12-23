import { canvas, dice, disc, dither, fade, glow, lerp, line, mix, rect, ring, STAGE_H, STAGE_W, type Ctx } from './pixels'; // prettier-ignore

/**
 * The places battles happen: a rooftop, a club, a rainy high street and a festival. Each paints its
 * still parts once and then only the moving parts each frame.
 */

export const SCENES = ['rooftop', 'club', 'street', 'festival'] as const;
export type SceneId = (typeof SCENES)[number];

/** Where the floor starts. Everyone stands below this. */
export const HORIZON = 128;

export type Scene = {
  /** Everything behind the fighters, at `ms` on the stage's clock. */
  draw: (c: Ctx, ms: number) => void;
  /** Light that falls in front of the fighters, such as rain. */
  front?: (c: Ctx, ms: number) => void;
  /** The colour of the light, which is laid thinly over the fighters so they belong there. */
  light: string;
};

export function paintScene(id: SceneId): Scene {
  return PAINTERS[id]();
}

function still(paint: (c: Ctx) => void): HTMLCanvasElement {
  const { el, ctx } = canvas(STAGE_W, STAGE_H);
  paint(ctx);
  return el;
}

/** A row of tower blocks with some windows lit. Returns where the lit windows are. */
function skyline(
  c: Ctx,
  seed: number,
  look: { base: number; low: number; high: number; colour: string; edge: string; lit: string[] },
): { x: number; y: number; colour: string }[] {
  const roll = dice(seed);
  const lit: { x: number; y: number; colour: string }[] = [];
  for (let x = -4; x < STAGE_W;) {
    const w = 13 + Math.floor(roll() * 17);
    const h = look.low + Math.floor(roll() * (look.high - look.low));
    const top = look.base - h;
    rect(c, look.colour, x, top, w, h);
    rect(c, look.edge, x, top, 1, h);
    rect(c, look.edge, x, top, w, 1);
    const roof = roll();
    if (roof > 0.7) {
      rect(c, look.colour, x + Math.floor(w / 2), top - 9, 1, 9);
      rect(c, '#ff5a5a', x + Math.floor(w / 2), top - 10, 1, 1);
    } else if (roof > 0.4) {
      rect(c, look.colour, x + 3, top - 4, w - 8, 4);
      rect(c, look.edge, x + 3, top - 4, w - 8, 1);
    }
    for (let wy = top + 4; wy < look.base - 3; wy += 5) {
      for (let wx = x + 3; wx < x + w - 3; wx += 4) {
        const colour = look.lit[Math.floor(roll() * look.lit.length)];
        if (roll() < 0.42) {
          rect(c, colour, wx, wy, 2, 2);
          if (roll() < 0.12) lit.push({ x: wx, y: wy, colour });
        } else rect(c, look.edge, wx, wy, 2, 2);
      }
    }
    x += w + Math.floor(roll() * 2);
  }
  return lit;
}

/** Boards or slabs running away to a point, with cross joins that get closer together. */
function floor(c: Ctx, colours: string[], join: string, spokes: number): void {
  fade(c, colours, 0, HORIZON, STAGE_W, STAGE_H - HORIZON);
  const tall = STAGE_H - HORIZON;
  for (let i = -spokes; i <= spokes; i++) {
    line(
      c,
      join,
      { x: STAGE_W / 2 + i * (STAGE_W / spokes) * 0.62, y: HORIZON },
      { x: STAGE_W / 2 + i * (STAGE_W / spokes) * 1.7, y: STAGE_H },
    );
  }
  for (let i = 1; i < 7; i++) rect(c, join, 0, HORIZON + tall * (i / 7) ** 1.7, STAGE_W, 1);
}

/** Heads and raised arms, seen from behind and bobbing to the music. */
function crowd(c: Ctx, ms: number, seed: number, y: number, colour: string, rim: string, beat = 1) {
  const roll = dice(seed);
  for (let x = -4; x < STAGE_W + 6; x += 9 + Math.floor(roll() * 5)) {
    const size = 4 + Math.floor(roll() * 2);
    const bob = Math.round(Math.abs(Math.sin(ms / 260 + roll() * 0.9)) * 3 * beat);
    const top = y + Math.floor(roll() * 4) - bob;
    const arms = roll();
    if (arms > 0.55) {
      const wave = Math.round(Math.sin(ms / 260 + x) * 2);
      line(c, colour, { x: x - size, y: top + 9 }, { x: x - size - 2 + wave, y: top - 6 }, 2);
      if (arms > 0.75) {
        line(c, colour, { x: x + size, y: top + 9 }, { x: x + size + 2 + wave, y: top - 7 }, 2);
      }
    }
    disc(c, rim, x, top - 1, size);
    disc(c, colour, x, top, size);
    disc(c, colour, x, top + size + 7, size + 4);
    rect(
      c,
      colour,
      x - size - 4,
      top + size + 7,
      size * 2 + 8,
      Math.max(0, HORIZON + 3 - top - size - 7),
    );
  }
}

function rooftop(): Scene {
  let windows: { x: number; y: number; colour: string }[] = [];
  const sky = still((c) => {
    fade(
      c,
      ['#2b2163', '#4b2d84', '#8a3b93', '#d2527f', '#f5835f', '#fdbe6c', '#ffe59a'],
      0,
      0,
      STAGE_W,
      HORIZON,
    );
    const roll = dice(4);
    for (let i = 0; i < 40; i++) {
      rect(c, roll() > 0.6 ? '#fff4d8' : '#a98be0', roll() * STAGE_W, roll() * 44, 1, 1);
    }
    disc(c, '#ffd98a', 168, 104, 27);
    disc(c, '#ffeeb8', 168, 104, 23);
    disc(c, '#fffbe6', 168, 104, 17);
    // The sun sinks behind bars of haze.
    for (let i = 0; i < 5; i++) rect(c, '#fdbe6c', 138, 98 + i * 6, 60, 1 + i);
  });
  const clouds = still((c) => {
    const roll = dice(12);
    for (let i = 0; i < 7; i++) {
      const x = roll() * STAGE_W;
      const y = 38 + i * 8 + roll() * 6;
      const w = 26 + roll() * 46;
      const colour = ['#7a3a92', '#b04a8c', '#d8607f', '#f0886c'][Math.min(3, Math.floor(i / 2))];
      for (let r = 0; r < 4; r++) {
        const inset = [8, 2, 0, 5][r];
        for (const dx of [0, -STAGE_W]) {
          rect(c, r === 0 ? mix(colour, '#ffe0a0', 0.5) : colour, x + inset + dx, y + r, w - inset * 2, 1); // prettier-ignore
        }
      }
    }
  });
  const town = still((c) => {
    skyline(c, 21, { base: HORIZON, low: 22, high: 52, colour: '#a8497e', edge: '#c25a82', lit: ['#ffcf7a', '#f58c6c'] }); // prettier-ignore
    windows = skyline(c, 8, { base: HORIZON, low: 14, high: 62, colour: '#4a2a68', edge: '#693a80', lit: ['#ffe08a', '#ffb35c', '#8ad8ff'] }); // prettier-ignore
    floor(c, ['#5a4478', '#4a3868', '#3a2c58'], '#33264f', 9);
    // A low wall with a lit top.
    rect(c, '#2c2148', 0, HORIZON - 9, STAGE_W, 11);
    rect(c, '#7a5a96', 0, HORIZON - 9, STAGE_W, 2);
    for (let x = 0; x < STAGE_W; x += 16) rect(c, '#3c2e60', x, HORIZON - 6, 14, 6);
    // Plant pots at the ends.
    for (const [x, s] of [
      [10, 1],
      [226, -1],
    ]) {
      rect(c, '#b0563c', x - 6, HORIZON - 4, 12, 9);
      rect(c, '#d87850', x - 7, HORIZON - 5, 14, 3);
      const roll = dice(x);
      for (let i = 0; i < 16; i++) {
        const tip = { x: x + (roll() - 0.5) * 24, y: HORIZON - 14 - roll() * 18 };
        line(c, i % 2 ? '#2f7a56' : '#48a868', { x: x + s, y: HORIZON - 5 }, tip, i % 3 ? 1 : 2);
      }
    }
  });
  const bulbs = ['#ffe28a', '#ff9e7a', '#8fe0ff', '#ffb0d8'];
  return {
    light: '#ff9a5c',
    draw(c, ms) {
      c.drawImage(sky, 0, 0);
      const drift = (ms / 260) % STAGE_W;
      c.drawImage(clouds, Math.floor(drift), 0);
      c.drawImage(clouds, Math.floor(drift) - STAGE_W, 0);
      c.drawImage(town, 0, 0);
      windows.forEach((w, i) => {
        if (Math.sin(ms / 900 + i * 2.4) > 0.5) rect(c, '#4a2a68', w.x, w.y, 2, 2);
      });
      // Party lights strung across in two swags.
      for (const [from, to, y, sag] of [
        [-6, 128, 52, 22],
        [112, 248, 48, 26],
      ]) {
        const at = (t: number) => ({
          x: lerp(from, to, t),
          y: y + Math.sin(t * Math.PI) * sag + Math.sin(ms / 900 + t * 3),
        });
        for (let t = 0; t < 1; t += 0.02) line(c, '#2c1c48', at(t), at(t + 0.02));
        for (let i = 1; i < 9; i++) {
          const p = at(i / 9);
          const on = Math.sin(ms / 420 + i * 1.7 + from) > -0.55;
          const colour = bulbs[i % 4];
          if (on) glow(c, colour, p.x, p.y + 4, 8, 0.45);
          disc(c, on ? colour : mix(colour, '#4a2a68', 0.6), p.x, p.y + 4, 2);
          if (on) rect(c, '#ffffff', p.x - 1, p.y + 3, 1, 1);
        }
      }
    },
  };
}

function club(): Scene {
  const back = still((c) => {
    fade(c, ['#0d0822', '#1c0f40', '#2f1560', '#4c1c74'], 0, 0, STAGE_W, HORIZON);
    // Truss.
    rect(c, '#3b3560', 0, 45, STAGE_W, 2);
    rect(c, '#3b3560', 0, 55, STAGE_W, 2);
    for (let x = 0; x < STAGE_W; x += 10) {
      line(c, '#2c2750', { x, y: 46 }, { x: x + 5, y: 56 });
      line(c, '#2c2750', { x: x + 5, y: 56 }, { x: x + 10, y: 46 });
    }
    // Speaker stacks either side of the booth.
    for (const x of [58, 158]) {
      rect(c, '#0f0b20', x, 78, 24, 50);
      rect(c, '#3b3560', x, 78, 24, 1);
      rect(c, '#3b3560', x, 78, 1, 50);
      rect(c, '#2c2750', x, 102, 24, 1);
    }
    rect(c, '#1a1236', 88, 104, 64, 24);
    rect(c, '#ff4fb0', 88, 104, 64, 2);
    rect(c, '#231a48', 92, 109, 56, 16);
  });
  const lamps = [
    { x: 24, colour: '#ff3fa0' },
    { x: 72, colour: '#38d8ff' },
    { x: 120, colour: '#ffe04a' },
    { x: 168, colour: '#8a5cff' },
    { x: 216, colour: '#3dffa8' },
  ];
  const beam = (c: Ctx, x: number, colour: string, swing: number) => {
    c.globalAlpha = 0.55;
    c.fillStyle = colour;
    for (let y = 58; y < STAGE_H - 24; y++) {
      const along = y - 58;
      const mid = x + swing * along;
      const half = 1 + along * 0.11;
      const strength = 0.42 * (1 - along / 150);
      for (let px = Math.round(mid - half); px < mid + half; px++) {
        if (dither(px, y, strength * 1.5)) c.fillRect(px, y, 1, 1);
      }
    }
    c.globalAlpha = 1;
  };
  return {
    light: '#c04cff',
    draw(c, ms) {
      c.drawImage(back, 0, 0);
      const pulse = Math.abs(Math.sin(ms / 260));
      for (const x of [58, 158]) {
        for (const [y, r] of [
          [90, 8],
          [115, 9],
        ]) {
          disc(c, '#2c2750', x + 12, y, r);
          disc(c, '#5a4c98', x + 12, y, r - 2 + pulse);
          disc(c, '#15102c', x + 12, y, r - 4 + pulse);
          disc(c, '#8a7cd0', x + 12, y, 2);
        }
      }
      // The booth's lights go up and down like a level meter.
      for (let i = 0; i < 11; i++) {
        const tall = 2 + Math.round(Math.abs(Math.sin(ms / 190 + i * 1.3)) * 11);
        for (let k = 0; k < tall; k += 3) {
          rect(c, k > 7 ? '#ff4fb0' : k > 4 ? '#ffe04a' : '#38d8ff', 95 + i * 5, 122 - k, 3, 2);
        }
      }
      // The DJ, one hand on the headphones.
      const nod = Math.round(pulse * 2);
      disc(c, '#c05ce8', 120, 85 + nod, 6);
      disc(c, '#090616', 120, 86 + nod, 6);
      rect(c, '#c05ce8', 110, 92 + nod, 20, 1);
      rect(c, '#090616', 110, 93 + nod, 20, 11 - nod);
      line(c, '#090616', { x: 129, y: 95 + nod }, { x: 136, y: 80 - nod * 2 }, 3);
      rect(c, '#ff4fb0', 113, 84 + nod, 2, 5);
      rect(c, '#ff4fb0', 125, 84 + nod, 2, 5);
      // Mirror ball.
      rect(c, '#5a4c98', 120, 0, 1, 52);
      disc(c, '#6a6494', 120, 62, 10);
      for (let y = -8; y <= 8; y += 3) {
        const half = Math.sqrt(100 - y * y);
        for (let k = -3; k <= 3; k++) {
          const a = (k / 3.5) * 1.4 + ((ms / 1400) % 0.4);
          const x = Math.sin(a) * half;
          const shine = Math.sin(ms / 240 + k * 2 + y);
          rect(
            c,
            shine > 0.75 ? '#ffffff' : shine > 0 ? '#cfc8f8' : '#8a82bc',
            120 + x,
            62 + y,
            2,
            2,
          );
        }
      }
      // Flecks of light it throws round the walls.
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4 + ms / 2600;
        const x = 120 + Math.cos(a) * (30 + ((i * 37) % 100));
        const y = 66 + Math.sin(a * 1.3) * 48;
        if (y > 46) rect(c, i % 3 ? '#7a5cc8' : '#d8b8ff', x, y, 2, 1);
      }
      crowd(c, ms, 5, 117, '#120a2a', '#a040c8');
      // Lit dance floor.
      const tall = STAGE_H - HORIZON;
      const colours = ['#e0389a', '#3a6cf0', '#7a34d8', '#28b8c8'];
      const step = Math.floor(ms / 520);
      for (let y = 0; y < tall; y++) {
        const depth = y / tall;
        const wide = 17 + depth * 34;
        const row = Math.floor(Math.sqrt(depth) * 5.6);
        for (let k = -8; k <= 8; k++) {
          const x = STAGE_W / 2 + (k - 0.5) * wide;
          const on = (k * 7 + row * 5 + step * 3) % 4;
          const colour = colours[((on % 4) + 4) % 4];
          const lit = (k + row + step) % 2 === 0;
          rect(c, lit ? colour : mix(colour, '#140a30', 0.62), x, HORIZON + y, wide - 1, 1);
          rect(c, '#140a30', x + wide - 1, HORIZON + y, 1.5, 1);
        }
      }
      for (let r = 1; r < 6; r++)
        rect(c, '#140a30', 0, HORIZON + tall * (r / 5.6) ** 2, STAGE_W, 1);
      lamps.forEach((l, i) => {
        rect(c, '#15102c', l.x - 4, 54, 8, 6);
        beam(c, l.x, l.colour, Math.sin(ms / 1100 + i * 1.3) * 0.75);
        rect(c, '#ffffff', l.x - 2, 59, 4, 2);
      });
    },
  };
}

/** Big blocky sign lettering, 3 by 5. Only the letters the signs use. */
const LETTERS: Record<string, string> = {
  A: '010101111101101',
  B: '110101110101110',
  C: '011100100100011',
  E: '111100110100111',
  H: '101101111101101',
  I: '111010010010111',
  K: '101101110101101',
  L: '100100100100111',
  N: '110101101101101',
  O: '010101101101010',
  P: '110101110100100',
  R: '110101110101101',
  S: '011100010001110',
  T: '111010010010010',
  U: '101101101101011',
  Y: '101101010010010',
  '2': '110001010100111',
  '4': '101101111001001',
};

function sign(c: Ctx, text: string, x: number, y: number, colour: string, scale = 2): void {
  c.fillStyle = colour;
  [...text].forEach((letter, n) => {
    const dots = LETTERS[letter];
    if (!dots) return;
    [...dots].forEach((d, i) => {
      if (d === '1') {
        c.fillRect(x + (n * 4 + (i % 3)) * scale, y + Math.floor(i / 3) * scale, scale, scale);
      }
    });
  });
}

function street(): Scene {
  const signs = [
    { text: 'CHIPS', x: 10, y: 74, colour: '#ffd23e', scale: 2 },
    { text: 'KARAOKE', x: 63, y: 66, colour: '#ff4f9a', scale: 2 },
    { text: 'BAR', x: 137, y: 74, colour: '#3fe0ff', scale: 3 },
    { text: 'OPEN 24', x: 184, y: 76, colour: '#7dff8a', scale: 2 },
  ];
  const back = still((c) => {
    fade(c, ['#070b22', '#101a40', '#1c2c5c', '#2c4274'], 0, 0, STAGE_W, HORIZON);
    skyline(c, 33, { base: HORIZON, low: 60, high: 92, colour: '#131d40', edge: '#1d2b58', lit: ['#e8c878', '#7aa0d8'] }); // prettier-ignore
    const shops = [
      { x: 0, w: 58, wall: '#5a3040', trim: '#b8404a', glass: '#ffdf9a' },
      { x: 58, w: 66, wall: '#3c2a5c', trim: '#8a3a90', glass: '#ff9ad0' },
      { x: 124, w: 56, wall: '#24405c', trim: '#2f7a9a', glass: '#a8ecff' },
      { x: 180, w: 60, wall: '#2c4a40', trim: '#3f8a5c', glass: '#eaffc0' },
    ];
    for (const s of shops) {
      rect(c, s.wall, s.x, 58, s.w, 70);
      // Bricks.
      for (let y = 58; y < 92; y += 4) {
        rect(c, mix(s.wall, '#000000', 0.25), s.x, y, s.w, 1);
        for (let x = s.x + (y % 8 ? 3 : 7); x < s.x + s.w; x += 8) {
          rect(c, mix(s.wall, '#000000', 0.25), x, y, 1, 4);
        }
      }
      rect(c, mix(s.wall, '#ffffff', 0.25), s.x, 57, s.w, 2);
      rect(c, '#0e1026', s.x + 3, s.x === 58 ? 62 : 70, s.w - 6, s.x === 58 ? 24 : 20);
      // Striped awning, then the window and door.
      for (let i = 0; i < s.w - 4; i++) {
        rect(c, Math.floor(i / 5) % 2 ? s.trim : '#f4ecd8', s.x + 2 + i, 92, 1, 7 + (i % 5 === 2 ? 1 : 0)); // prettier-ignore
      }
      rect(c, '#14122a', s.x + 4, 100, s.w - 8, 28);
      fade(c, [mix(s.glass, '#ffffff', 0.3), s.glass, mix(s.glass, '#703040', 0.45)], s.x + 6, 102, s.w - 26, 20); // prettier-ignore
      fade(c, [s.glass, mix(s.glass, '#703040', 0.4)], s.x + s.w - 17, 102, 10, 26);
      rect(c, '#14122a', s.x + 6 + (s.w - 26) / 2, 102, 1, 20);
    }
    // People inside, against the light.
    const roll = dice(9);
    for (const x of [16, 28, 74, 90, 134, 146, 196]) {
      disc(c, '#3a2040', x, 112 + roll() * 2, 3);
      rect(c, '#3a2040', x - 4, 116, 8, 6);
    }
    fade(c, ['#2c3458', '#20284a', '#161c3a'], 0, HORIZON, STAGE_W, STAGE_H - HORIZON);
    rect(c, '#5a648c', 0, HORIZON, STAGE_W, 2);
    rect(c, '#3c466e', 0, HORIZON + 2, STAGE_W, 5);
    rect(c, '#101530', 0, HORIZON + 7, STAGE_W, 1);
  });
  // The shops, upside down and stretched, for the wet road.
  const wet = still((c) => {
    c.globalAlpha = 0.55;
    c.translate(0, HORIZON + 8);
    c.scale(1, -0.9);
    c.drawImage(back, 0, 58, STAGE_W, 70, 0, -70, STAGE_W, 70);
  });
  const rain = (c: Ctx, ms: number, seed: number, count: number, colour: string, long: number) => {
    const roll = dice(seed);
    for (let i = 0; i < count; i++) {
      const speed = 0.24 + roll() * 0.1;
      const y = ((roll() * 260 + ms * speed) % 230) - 20;
      const x = (roll() * 300 - y * 0.18 + 300) % 280;
      rect(c, colour, x, y, 1, long);
      rect(c, colour, x - 1, y + long, 1, 2);
    }
  };
  return {
    light: '#4a8cff',
    draw(c, ms) {
      c.drawImage(back, 0, 0);
      for (const [i, s] of signs.entries()) {
        // One sign has a loose wire.
        const on = i !== 1 || (Math.sin(ms / 90) + Math.sin(ms / 370) > -1.25 && ms % 5200 > 160);
        if (on) glow(c, s.colour, s.x + s.text.length * 2 * s.scale, s.y + 5, 25, 0.2);
        sign(c, s.text, s.x + 1, s.y + 1, mix(s.colour, '#000000', 0.7), s.scale);
        sign(c, s.text, s.x, s.y, on ? mix(s.colour, '#ffffff', 0.35) : '#4a4460', s.scale);
        if (on) {
          c.globalAlpha = 0.5;
          for (let k = 0; k < 11; k++) {
            const wide = s.text.length * 4 * s.scale;
            const sway = Math.sin(ms / 300 + k * 1.1 + i) * 3;
            if (k % 3 !== 2) rect(c, s.colour, s.x + sway + 3, HORIZON + 14 + k * 4, wide - 6, 2);
          }
          c.globalAlpha = 1;
        }
      }
      for (let y = HORIZON + 8; y < STAGE_H; y++) {
        const sway = Math.round(Math.sin(ms / 260 + y * 0.6) * ((y - HORIZON) / 26));
        c.drawImage(wet, 0, y, STAGE_W, 1, sway, y, STAGE_W, 1);
      }
      const roll = dice(Math.floor(ms / 130));
      for (let i = 0; i < 14; i++) {
        const x = roll() * STAGE_W;
        const y = HORIZON + 10 + roll() * 54;
        rect(c, '#9ab4e8', x - 2, y, 1, 1);
        rect(c, '#c8dcff', x, y - 1, 1, 1);
        rect(c, '#9ab4e8', x + 2, y, 1, 1);
      }
      rain(c, ms, 3, 60, '#4c64a0', 4);
    },
    front(c, ms) {
      c.globalAlpha = 0.6;
      rain(c, ms * 1.35, 17, 26, '#b8d0ff', 7);
      c.globalAlpha = 1;
    },
  };
}

function festival(): Scene {
  const wheel = { x: 47, y: 86, r: 33 };
  const sky = still((c) => {
    fade(c, ['#2f7fe0', '#4f9ff0', '#7cc0fa', '#b4e2ff', '#eafaff'], 0, 0, STAGE_W, HORIZON);
  });
  const clouds = still((c) => {
    for (const [x, y, s] of [
      [30, 50, 1],
      [118, 62, 0.7],
      [196, 46, 1.2],
    ]) {
      for (const dx of [0, -STAGE_W]) {
        for (const [ox, oy, r] of [
          [-14, 3, 7],
          [-4, -2, 10],
          [9, 0, 8],
          [18, 4, 5],
        ]) {
          disc(c, '#c4e2fa', x + dx + ox * s, y + oy * s + 2, r * s);
        }
        for (const [ox, oy, r] of [
          [-14, 2, 7],
          [-4, -3, 10],
          [9, -1, 8],
          [18, 3, 5],
        ]) {
          disc(c, '#ffffff', x + dx + ox * s, y + oy * s, r * s - 1);
        }
      }
    }
  });
  const land = still((c) => {
    // Hills, back to front.
    for (const [colour, light, base, size, step] of [
      ['#5fae9a', '#7cc4a8', 112, 12, 0.021],
      ['#4c9c5c', '#6cb868', 119, 8, 0.034],
    ] as const) {
      for (let x = 0; x < STAGE_W; x++) {
        const top = Math.round(base + Math.sin(x * step + base) * size - 4);
        rect(c, colour, x, top, 1, HORIZON - top + 2);
        rect(c, light, x, top, 1, 2);
      }
    }
    // Tents.
    const roll = dice(6);
    for (let i = 0; i < 11; i++) {
      const x = 88 + i * 6 + roll() * 6;
      const y = 121 + roll() * 6;
      const colour = ['#f0604c', '#ffc83c', '#4c8cf0', '#f088c0', '#fff0d8'][
        Math.floor(roll() * 5)
      ];
      for (let k = 0; k < 6; k++) {
        rect(c, colour, x - k, y - 6 + k, k, 1);
        rect(c, mix(colour, '#203060', 0.3), x, y - 6 + k, k, 1);
      }
    }
    // The main stage.
    rect(c, '#2a2450', 158, 78, 78, 50);
    rect(c, '#3c3470', 163, 84, 68, 36);
    for (let k = 0; k < 14; k++) {
      rect(c, k % 4 < 2 ? '#f0484c' : '#fff0d8', 158 + k * 5.6, 70, 5.6, 9);
      rect(c, k % 4 < 2 ? '#c03040' : '#e0c8a8', 158 + k * 5.6, 79, 5.6, 2);
    }
    rect(c, '#ffd23e', 156, 68, 82, 3);
    rect(c, '#14102c', 163, 98, 10, 22);
    rect(c, '#14102c', 221, 98, 10, 22);
    rect(c, '#7a5a3c', 158, 120, 78, 4);
    fade(c, ['#7cc850', '#5cae40', '#469638', '#388430'], 0, HORIZON, STAGE_W, STAGE_H - HORIZON);
    const blades = dice(14);
    for (let i = 0; i < 230; i++) {
      const y = HORIZON + 5 + blades() * 62;
      const tall = 1 + ((y - HORIZON) / 68) * 3;
      rect(c, blades() > 0.5 ? '#a4e068' : '#33782c', blades() * STAGE_W, y, 1, tall);
    }
    for (let i = 0; i < 26; i++) {
      const x = blades() * STAGE_W;
      const y = HORIZON + 8 + blades() * 56;
      const colour = blades() > 0.5 ? '#fff4b0' : '#ffb0d0';
      rect(c, colour, x - 1, y, 3, 1);
      rect(c, colour, x, y - 1, 1, 3);
      rect(c, '#f0a030', x, y, 1, 1);
    }
  });
  return {
    light: '#ffe9a8',
    draw(c, ms) {
      c.drawImage(sky, 0, 0);
      const drift = Math.floor((ms / 190) % STAGE_W);
      c.drawImage(clouds, drift, 0);
      c.drawImage(clouds, drift - STAGE_W, 0);
      // The big wheel, behind the hills.
      line(c, '#e8ecf8', wheel, { x: wheel.x - 14, y: 126 }, 2);
      line(c, '#c0c8e0', wheel, { x: wheel.x + 14, y: 126 }, 2);
      ring(c, '#f4f6ff', wheel.x, wheel.y, wheel.r, 2);
      ring(c, '#f0604c', wheel.x, wheel.y, wheel.r - 4, 1);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + ms / 5200;
        const end = { x: wheel.x + Math.cos(a) * wheel.r, y: wheel.y + Math.sin(a) * wheel.r };
        line(c, '#d8def0', wheel, end);
        const colour = ['#f0604c', '#ffc83c', '#4c8cf0', '#58c070', '#f088c0'][i % 5];
        rect(c, '#fff', end.x - 3, end.y, 7, 2);
        rect(c, colour, end.x - 3, end.y + 2, 7, 5);
        rect(c, mix(colour, '#203060', 0.35), end.x - 3, end.y + 5, 7, 2);
      }
      disc(c, '#ffd23e', wheel.x, wheel.y, 4);
      c.drawImage(land, 0, 0);
      // The band.
      const hop = (i: number) => Math.round(Math.abs(Math.sin(ms / 230 + i)) * 2);
      const spots = ['#ff5ca8', '#ffe04a', '#5ce0ff'];
      [182, 197, 212].forEach((x, i) => {
        c.globalAlpha = 0.35;
        for (let y = 84; y < 120; y++) rect(c, spots[(i + Math.floor(ms / 900)) % 3], x - (y - 80) / 5, y, (y - 80) / 2.5, 1); // prettier-ignore
        c.globalAlpha = 1;
        disc(c, '#14102c', x, 103 - hop(i), 3);
        rect(c, '#14102c', x - 3, 106 - hop(i), 7, 14 + hop(i));
        line(c, i === 1 ? '#c0c8e0' : '#c0683c', { x: x - 6, y: 113 - hop(i) }, { x: x + 7, y: 108 - hop(i) }, 2); // prettier-ignore
      });
      crowd(c, ms, 31, 117, '#1f4a48', '#7cc47c', 0.8);
      // Bunting.
      const at = (t: number) => ({ x: lerp(-8, 248, t), y: 47 + Math.sin(t * Math.PI * 2 - 0.5) ** 2 * 11 }); // prettier-ignore
      for (let t = 0; t < 1; t += 0.02) line(c, '#ffffff', at(t), at(t + 0.02));
      for (let i = 0; i < 17; i++) {
        const p = at((i + 0.5) / 17);
        const colour = ['#f0604c', '#ffc83c', '#4c8cf0', '#58c070', '#f088c0'][i % 5];
        const flap = Math.sin(ms / 300 + i) * 1.2;
        for (let k = 0; k < 8; k++)
          rect(c, colour, p.x - 4 + k / 2 + (flap * k) / 8, p.y + k, 8 - k, 1);
      }
    },
  };
}

const PAINTERS: Record<SceneId, () => Scene> = { rooftop, club, street, festival };
