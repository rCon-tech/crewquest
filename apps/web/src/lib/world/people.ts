import type { Look } from '@crewquest/pack-schema';
import { canvas, mix, type Ctx } from '../stage/pixels';
import type { Dir } from './maps';

/** Draws anyone from their look: a small walking figure for the map, and a big one for talking. */

const INK = '#2a2438';
export const PERSON_W = 16;
export const PERSON_H = 20;

/**
 * Letters: `o` outline, `H` hair, `h` hair in shadow, `S` skin, `s` skin in shadow, `e` eye, `T` top,
 * `t` top in shadow, `U` whatever is worn over it, `P` legs, `K` shoes.
 */
const FRONT = [
  '....oooooooo....',
  '...oHHHHHHHHo...',
  '..oHHHHHHHHHHo..',
  '..oHHHHHHHHHHo..',
  '..oHHhHHHHhHHo..',
  '..oHhSSSSSShHo..',
  '..oHSSeSSeSSHo..',
  '..ohSSeSSeSSho..',
  '...oSSSSSSSSo...',
  '...osSSSSSSso...',
  '....oossssoo....',
  '...oUUTTTTUUo...',
  '..oSUUTTTTUUSo..',
  '..oSUUTTTTUUSo..',
  '..oooUttttUooo..',
  '...oPPPPPPPPo...',
  '...oPPPooPPPo...',
  '...oKKKooKKKo...',
  '....ooo..ooo....',
];
const BACK = [
  ...FRONT.slice(0, 4),
  '..oHHHHHHHHHHo..',
  '..oHHHHHHHHHHo..',
  '..oHHHHHHHHHHo..',
  '..ohHHHHHHHHho..',
  '...ohHHHHHHho...',
  '...oshhhhhhso...',
  '....oossssoo....',
  '...oUUUUUUUUo...',
  '..oSUUUUUUUUSo..',
  '..oSUUUUUUUUSo..',
  '..oooUUUUUUooo..',
  ...FRONT.slice(15),
];
const SIDE = [
  '....oooooooo....',
  '...oHHHHHHHHo...',
  '..oHHHHHHHHHHo..',
  '..oHHHHHHHHHHo..',
  '..oHhHHHHHHHHo..',
  '..oSShHHHHHHHo..',
  '..oSeSSHHHHHHo..',
  '..oSeSSSHHHHho..',
  '..oSSSSSShHho...',
  '...oSSSSSsso....',
  '....ooosssoo....',
  '....oTTUUUUo....',
  '....oTTUSSUo....',
  '....oTTUSSUo....',
  '....ootUUUoo....',
  '....oPPPPPPo....',
  '....oPPPPPPo....',
  '....oKKKKKKo....',
  '.....oooooo.....',
];
/** The last four rows while walking: one foot, then the other. */
const STRIDE = {
  front: ['...oPPPPPPPPo...', '...oPPPooKKKo...', '...oKKKo.ooo....', '....ooo.........'],
  side: ['....oPPPPPPo....', '...oPPPooPPPo...', '..oKKKo..oKKKo..', '...ooo....ooo...'],
};

function lettersFor(look: Look): Record<string, string> {
  const outer = look.outer === 'none' ? look.top : (look.outerColour ?? mix(look.top, INK, 0.4));
  const hair = look.hair === 'buzz' ? mix(look.hairColour, look.skin, 0.35) : look.hairColour;
  return {
    o: INK,
    H: hair,
    h: mix(hair, INK, 0.35),
    S: look.skin,
    s: mix(look.skin, '#803040', 0.25),
    e: '#241c30',
    T: look.top,
    t: mix(look.top, INK, 0.25),
    U: outer,
    P: look.trousers,
    K: look.shoes,
  };
}

function draw(c: Ctx, rows: string[], letters: Record<string, string>, dy: number): void {
  rows.forEach((row, y) =>
    [...row].forEach((letter, x) => {
      const colour = letters[letter];
      if (!colour) return;
      c.fillStyle = colour;
      c.fillRect(x, y + dy, 1, 1);
    }),
  );
}

/** Hair that isn't a neat round head of it, hats, glasses and beards. */
function details(c: Ctx, look: Look, dir: Dir, dy: number): void {
  const l = lettersFor(look);
  const put = (colour: string, ...runs: [y: number, from: number, to: number][]) => {
    c.fillStyle = colour;
    for (const [y, from, to] of runs) c.fillRect(from, y + dy, to - from + 1, 1);
  };
  const side = dir === 'left' || dir === 'right';
  const front = dir === 'down';
  if (look.hair === 'bald') {
    put(look.skin, [1, 4, 11], [2, 3, 12], [3, 3, 12], [4, 3, 12]);
    if (front) put(look.skin, [5, 3, 12], [6, 3, 3], [6, 12, 12], [7, 3, 3], [7, 12, 12]);
    else put(look.skin, [5, side ? 5 : 3, 12], [6, side ? 7 : 3, 12]);
    put(mix(look.skin, '#ffffff', 0.5), [2, 5, 6]);
  } else put(mix(l.H, '#ffffff', 0.28), [2, 5, 8], [3, 4, 5]);
  if (look.hair === 'long') {
    if (side) {
      put(l.H, [8, 9, 12], [9, 9, 12], [10, 9, 12], [11, 10, 12], [12, 10, 12]);
      put(INK, [8, 13, 13], [9, 13, 13], [10, 13, 13], [11, 13, 13], [12, 13, 13], [13, 10, 12]);
    } else {
      const ends: [number, number, number][] = front
        ? [8, 9, 10, 11].flatMap(
            (y) =>
              [
                [y, 3, 4],
                [y, 11, 12],
              ] as [number, number, number][],
          )
        : [8, 9, 10, 11, 12].map((y) => [y, 3, 12]);
      for (const y of [8, 9, 10, 11]) put(INK, [y, 2, 2], [y, 13, 13]);
      put(l.H, ...ends);
      put(l.h, [12, 3, front ? 3 : 12], [12, 12, 12]);
    }
  }
  if (look.hair === 'curly') {
    put(INK, [0, 3, 12], [1, 2, 13], [2, 1, 14], [5, 1, 14], [6, 1, 1], [6, 14, 14], [7, 2, 13]);
    put(l.H, [1, 3, 12], [2, 2, 13], [3, 2, 13], [4, 2, 13]);
    put(INK, [3, 1, 1], [3, 14, 14], [4, 1, 1], [4, 14, 14]);
    const face = front ? [5, 10] : side ? [2, 6] : null;
    put(l.H, [5, 2, 13], [6, 2, 13], [7, 3, 12]);
    if (face) {
      put(look.skin, [6, face[0], face[1]], [7, face[0], face[1]]);
      if (front) put(look.skin, [5, 5, 10]);
      put(l.e, ...(front ? ([[6, 6, 6], [6, 9, 9], [7, 6, 6], [7, 9, 9]] as [number, number, number][]) : ([[6, 3, 3], [7, 3, 3]] as [number, number, number][]))); // prettier-ignore
    }
    put(mix(l.H, '#ffffff', 0.25), [1, 5, 5], [2, 8, 8], [3, 4, 4], [2, 11, 11], [4, 12, 12]);
  }
  if (look.hair === 'quiff') {
    put(INK, [0, 5, 12]);
    put(l.H, [0, 6, 11], [1, 5, 12]);
    put(mix(l.H, '#ffffff', 0.3), [0, 7, 9]);
  }
  if (look.hair === 'swept' && front) put(l.H, [5, 3, 7], [6, 3, 4]);
  if (front && look.faceHair !== 'none') {
    const beard = look.faceHair === 'stubble' ? mix(look.skin, l.H, 0.4) : l.H;
    put(beard, [8, 4, 5], [8, 10, 11], [9, 4, 11]);
    if (look.faceHair === 'bigbeard') put(beard, [8, 4, 11], [10, 5, 10], [11, 6, 9]);
  }
  if (side && ['beard', 'bigbeard'].includes(look.faceHair)) put(l.H, [8, 3, 7], [9, 4, 7]);
  if (look.eyes === 'glasses' || look.eyes === 'shades') {
    const lens = look.eyes === 'shades' ? '#181420' : '#e8f4ff';
    if (front) {
      put(INK, [6, 4, 11], [7, 5, 6], [7, 9, 10]);
      put(lens, [6, 5, 6], [6, 9, 10], [7, 5, 6], [7, 9, 10]);
      if (look.eyes === 'glasses') put(l.e, [7, 6, 6], [7, 9, 9]);
    }
    if (side) {
      put(INK, [6, 3, 7]);
      put(lens, [6, 3, 4], [7, 3, 4]);
    }
  }
  if (look.hat !== 'none') {
    const hat = look.hatColour ?? look.top;
    const dark = mix(hat, INK, 0.35);
    c.clearRect(0, dy, 16, 1);
    put(INK, [0, 4, 11], [1, 3, 3], [1, 12, 12]);
    put(hat, [1, 4, 11], [2, 3, 12], [3, 3, 12]);
    put(mix(hat, '#ffffff', 0.35), [1, 5, 8], [2, 4, 5]);
    if (look.hat === 'beanie') put(dark, [4, 3, 12]);
    if (look.hat === 'cap') {
      if (front) put(dark, [4, 3, 12], [5, 4, 11]);
      else if (side) put(dark, [4, 0, 7]);
      else put(dark, [4, 5, 10]);
    }
    if (look.hat === 'trilby') put(dark, [3, 3, 12], [4, 0, 15]);
  }
}

export type Figures = Record<Dir, HTMLCanvasElement[]>;
const figures = new Map<string, Figures>();

/** Someone facing each way: standing, then a step with each foot. */
export function figuresFor(look: Look): Figures {
  const key = JSON.stringify(look);
  const made = figures.get(key);
  if (made) return made;
  const letters = lettersFor(look);
  const pose = (dir: Dir, step: number) => {
    const { el, ctx } = canvas(PERSON_W, PERSON_H);
    const side = dir === 'left' || dir === 'right';
    const base = side ? SIDE : dir === 'down' ? FRONT : BACK;
    const legs = side ? STRIDE.side : STRIDE.front;
    const rows = step === 0 ? base : [...base.slice(0, 15), ...legs];
    const dy = step === 0 ? 1 : 0;
    if (dir === 'right' || (!side && step === 2)) {
      ctx.translate(PERSON_W, 0);
      ctx.scale(-1, 1);
    }
    draw(ctx, rows, letters, dy);
    details(ctx, look, dir, dy);
    return el;
  };
  const all = (dir: Dir) => [pose(dir, 0), pose(dir, 1), pose(dir, 2)];
  const sheet = { up: all('up'), down: all('down'), left: all('left'), right: all('right') };
  figures.set(key, sheet);
  return sheet;
}

export const BUST = 72;
const busts = new Map<string, HTMLCanvasElement>();

/**
 * Someone from the waist up, for when they talk. Painted with ordinary curves on a small canvas, then
 * hardened into pixels with a dark line round them.
 */
export function bustOf(look: Look): HTMLCanvasElement {
  const key = JSON.stringify(look);
  const made = busts.get(key);
  if (made) return made;
  const { el, ctx: c } = canvas(BUST, BUST);
  const l = lettersFor(look);
  const shape = (colour: string, path: () => void) => {
    c.fillStyle = colour;
    c.beginPath();
    path();
    c.fill();
  };
  const oval = (colour: string, x: number, y: number, rx: number, ry: number, tilt = 0) =>
    shape(colour, () => c.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2));
  const light = (colour: string, t = 0.22) => mix(colour, '#fff4e0', t);
  const dark = (colour: string, t = 0.25) => mix(colour, INK, t);
  const mid = BUST / 2;

  // Hair that falls behind the shoulders.
  if (look.hair === 'long') {
    oval(dark(l.H), mid, 34, 19, 24);
    shape(dark(l.H), () => c.rect(mid - 19, 32, 38, 24));
  }
  // Body.
  const torso = (colour: string, wide: number) =>
    shape(colour, () => {
      c.moveTo(mid - 8, 46);
      c.quadraticCurveTo(mid - wide, 48, mid - wide - 2, 62);
      c.lineTo(mid - wide - 3, BUST);
      c.lineTo(mid + wide + 3, BUST);
      c.lineTo(mid + wide + 2, 62);
      c.quadraticCurveTo(mid + wide, 48, mid + 8, 46);
    });
  torso(l.U, 24);
  c.save();
  c.beginPath();
  c.rect(mid + 9, 40, 40, 40);
  c.clip();
  torso(dark(l.U, 0.18), 24);
  c.restore();
  shape(dark(l.U, 0.35), () => {
    c.rect(mid - 17, 60, 1.6, 14);
    c.rect(mid + 16, 60, 1.6, 14);
  });
  if (look.outer !== 'none') {
    const open = look.outer === 'open' ? 11 : 7;
    shape(look.top, () => {
      c.moveTo(mid - 7, 46);
      c.lineTo(mid + 7, 46);
      c.lineTo(mid + open, BUST);
      c.lineTo(mid - open, BUST);
    });
    for (const s of [-1, 1]) {
      shape(light(l.U, 0.16), () => {
        c.moveTo(mid + s * 7, 46);
        c.lineTo(mid + s * 14, 50);
        c.lineTo(mid + s * (open - 2), 64);
      });
    }
  } else {
    oval(light(look.top, 0.14), mid - 14, 54, 5, 4);
  }
  // Neck, and whatever goes round it.
  shape(dark(look.skin, 0.2), () => c.rect(mid - 6, 38, 12, 12));
  if (look.neck === 'v') shape(look.skin, () => { c.moveTo(mid - 7, 46); c.lineTo(mid + 7, 46); c.lineTo(mid, 58); }); // prettier-ignore
  if (look.neck === 'crew') oval(dark(look.top, 0.15), mid, 48, 8, 3);
  if (look.neck === 'turtle') shape(light(look.top, 0.08), () => c.rect(mid - 8, 42, 16, 8));
  if (look.neck === 'collar') {
    for (const s of [-1, 1]) {
      shape(light(look.top, 0.45), () => { c.moveTo(mid + s * 6, 43); c.lineTo(mid + s * 11, 49); c.lineTo(mid + s * 3, 54); c.lineTo(mid, 48); }); // prettier-ignore
    }
  }
  if (look.neck === 'hood') {
    oval(dark(look.top, 0.2), mid, 47, 15, 6);
    oval(dark(look.skin, 0.2), mid, 45, 7, 5);
    shape('#f4f0e8', () => { c.rect(mid - 5, 52, 1.4, 9); c.rect(mid + 4, 52, 1.4, 9); }); // prettier-ignore
  }

  // Head.
  oval(dark(look.skin, 0.12), mid - 15, 30, 3, 4.5);
  oval(dark(look.skin, 0.2), mid + 15, 30, 3, 4.5);
  const face = (colour: string) => {
    oval(colour, mid, 25, 15, 15);
    oval(colour, mid, 31, 12.5, 12);
  };
  face(look.skin);
  c.save();
  c.beginPath();
  c.ellipse(mid - 5, 24, 16, 21, 0, 0, Math.PI * 2);
  c.rect(0, 0, BUST, BUST);
  c.clip('evenodd');
  c.beginPath();
  c.rect(mid + 6, 8, 12, 36);
  c.clip();
  face(dark(look.skin, 0.13));
  c.restore();
  oval(mix(look.skin, '#e85a50', 0.28), mid - 9, 34, 2.6, 1.6);
  oval(mix(look.skin, '#e85a50', 0.28), mid + 9, 34, 2.6, 1.6);

  // Beard, mouth and nose.
  if (look.faceHair !== 'none') {
    const beard = look.faceHair === 'stubble' ? mix(look.skin, l.H, 0.3) : l.H;
    c.save();
    c.beginPath();
    c.rect(0, 32, BUST, 40);
    c.clip();
    oval(beard, mid, 32, 14, look.faceHair === 'bigbeard' ? 19 : 12);
    c.restore();
    oval(look.skin, mid, 32, 8.5, 4);
    if (look.faceHair !== 'stubble') oval(beard, mid, 35.5, 7, 2);
  }
  shape(mix(look.skin, '#902838', 0.75), () => {
    c.moveTo(mid - 4, 37.4);
    c.quadraticCurveTo(mid, 41, mid + 4, 37.4);
  });
  shape(dark(look.skin, 0.22), () => c.rect(mid - 0.5, 31, 2, 2));

  // Eyes.
  for (const s of [-1, 1]) {
    const x = mid + s * 6;
    if (look.eyes !== 'shades') {
      oval('#ffffff', x, 28, 3, look.eyes === 'open' ? 2.8 : 3.4);
      oval('#30243c', x + 0.4, 28.2, 1.8, look.eyes === 'open' ? 2.2 : 2.7);
      shape('#ffffff', () => c.rect(x - 0.6, 26.6, 1, 1));
    }
    shape(dark(l.H, 0.3), () => c.rect(x - 3, 22.4, 6, 1.4));
    if (look.eyes === 'glasses') {
      c.strokeStyle = INK;
      c.lineWidth = 1.3;
      c.strokeRect(x - 4.5, 24.5, 9, 7.4);
    }
  }
  if (look.eyes === 'glasses') shape(INK, () => c.rect(mid - 1.6, 27, 3.2, 1.2));
  if (look.eyes === 'shades') {
    shape('#1c1828', () => {
      c.roundRect(mid - 12, 24.5, 11, 7.5, 2.5);
      c.roundRect(mid + 1, 24.5, 11, 7.5, 2.5);
      c.rect(mid - 14, 25, 28, 1.6);
    });
    shape('#7888b0', () => { c.rect(mid - 10, 26, 3, 1.3); c.rect(mid + 3, 26, 3, 1.3); }); // prettier-ignore
  }

  // Hair.
  const top = (low: number, grow = 0) => {
    c.save();
    c.beginPath();
    c.rect(0, 0, BUST, low);
    c.clip();
    oval(l.H, mid, 24 - grow / 2, 16.5 + grow, 17 + grow);
    oval(light(l.H, 0.2), mid - 6, 12 - grow, 6, 2.6, -0.45);
    c.restore();
  };
  const sides = (low: number) =>
    shape(l.H, () => {
      c.rect(mid - 16.5, 18, 3.4, low - 18);
      c.rect(mid + 13.1, 18, 3.4, low - 18);
    });
  if (look.hair === 'short') {
    top(18);
    sides(26);
  }
  if (look.hair === 'buzz') top(15);
  if (look.hair === 'slick') {
    top(16, 1);
    sides(24);
    shape(dark(l.H), () => { for (const k of [-6, 0, 6]) c.rect(mid + k, 8, 1, 7); }); // prettier-ignore
  }
  if (look.hair === 'swept') {
    top(17, 1);
    sides(25);
    oval(l.H, mid - 7, 16, 11, 5, -0.4);
    oval(light(l.H, 0.2), mid - 6, 13, 6, 1.6, -0.4);
  }
  if (look.hair === 'quiff') {
    top(17);
    sides(26);
    oval(l.H, mid + 2, 9, 13, 7, -0.25);
    oval(light(l.H, 0.25), mid - 1, 6.5, 7, 2, -0.3);
  }
  if (look.hair === 'curly') {
    top(16, 1);
    for (let i = 0; i < 13; i++) {
      const a = Math.PI * (0.94 + (i / 12) * 1.12);
      const x = mid + Math.cos(a) * 18;
      const y = 23 + Math.sin(a) * 17;
      oval(i > 7 ? dark(l.H, 0.14) : l.H, x, y, 5.6, 5.6);
      oval(light(l.H, 0.18), x - 1.6, y - 2, 1.7, 1.4);
    }
    for (const x of [-9, -3, 4, 10]) oval(l.H, mid + x, 15.5, 4.4, 4);
  }
  if (look.hair === 'long') {
    top(17, 1);
    shape(l.H, () => {
      c.roundRect(mid - 19, 18, 6.4, 34, 3);
      c.roundRect(mid + 12.6, 18, 6.4, 34, 3);
    });
    shape(light(l.H, 0.15), () => c.rect(mid - 17, 24, 1.4, 20));
  }
  if (look.hat !== 'none') {
    const hat = look.hatColour ?? look.top;
    c.clearRect(0, 0, BUST, look.hair === 'curly' || look.hair === 'quiff' ? 8 : 0);
    c.save();
    c.beginPath();
    c.rect(0, 0, BUST, 18);
    c.clip();
    oval(hat, mid, 20, 18, 17);
    oval(light(hat, 0.3), mid - 7, 9, 6, 2.4, -0.45);
    c.restore();
    if (look.hat === 'beanie') {
      shape(dark(hat, 0.22), () => c.roundRect(mid - 18.5, 14, 37, 6.5, 2));
      shape(dark(hat, 0.38), () => { for (let x = -15; x < 17; x += 5) c.rect(mid + x, 15, 1, 5); }); // prettier-ignore
      oval(light(hat, 0.3), mid, 4, 4, 3.4);
    }
    if (look.hat === 'cap') oval(dark(hat, 0.3), mid, 19, 17, 3.6);
    if (look.hat === 'trilby') {
      shape(dark(hat, 0.55), () => c.rect(mid - 17.6, 13, 35.2, 4));
      oval(dark(hat, 0.12), mid, 18.5, 26, 3.6);
    }
  }
  harden(c);
  busts.set(key, el);
  return el;
}

/** Makes every pixel all there or not there at all, with a dark one wherever the figure ends. */
function harden(c: Ctx): void {
  const image = c.getImageData(0, 0, BUST, BUST);
  const { data } = image;
  const solid = Array.from({ length: BUST * BUST }, (_, i) => data[i * 4 + 3] > 110);
  for (let i = 0; i < solid.length; i++) {
    const x = i % BUST;
    const near = (x > 0 && solid[i - 1]) || (x < BUST - 1 && solid[i + 1]) || solid[i - BUST] || solid[i + BUST]; // prettier-ignore
    if (solid[i]) {
      // Fewer shades of each colour, so soft edges read as pixels.
      for (let k = 0; k < 3; k++) data[i * 4 + k] = Math.min(255, Math.round(data[i * 4 + k] / 12) * 12); // prettier-ignore
      data[i * 4 + 3] = 255;
    } else if (near) data.set([42, 36, 56, 255], i * 4);
    else data[i * 4 + 3] = 0;
  }
  c.putImageData(image, 0, 0);
}
