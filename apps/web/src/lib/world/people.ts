import type { Look } from '@crewquest/pack-schema';
import { wearing, type Design, type Wearing } from '../art/design';
import { mix } from '../stage/pixels';
import { Hair } from './hair';
import { box, hairShades, INK, oval, poly, shades, Sheet, skinShades, svg, type Lock, type Mask, type Ramp } from './ink'; // prettier-ignore
import type { Dir } from './maps';

/**
 * Draws anyone from their look as a small walking figure. They're drawn at four times the detail of the
 * ground they walk on, so there's room for a face.
 */

/** How many units of a figure's size go into one of the map's pixels. */
export const DETAIL = 2;
/** How many of a figure's own pixels go into each unit. */
export const FIGURE_FINE = 2;
export const PERSON_W = 48;
export const PERSON_H = 66;
/** Where their feet are, down from the top. */
export const PERSON_FOOT = 62;

const M = PERSON_W / 2;
/** A rounded limb from one point to another. */
const limb = (x0: number, y0: number, x1: number, y1: number, wide: number) => (p: Path2D) => {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const [dx, dy] = [(Math.sin(a) * wide) / 2, (-Math.cos(a) * wide) / 2];
  p.moveTo(x0 + dx, y0 + dy);
  p.lineTo(x1 + dx, y1 + dy);
  p.arc(x1, y1, wide / 2, a - Math.PI / 2, a + Math.PI / 2);
  p.lineTo(x0 - dx, y0 - dy);
  p.arc(x0, y0, wide / 2, a + Math.PI / 2, a - Math.PI / 2 + Math.PI * 2);
};

type View = 'front' | 'back' | 'side';
/** 0 is standing, then one foot forward, then the other. */
type Step = 0 | 1 | 2;

type Build = Wearing['build'];

/** The nearest of the simpler styles, for the back and side of the head. `Hair` adds the rest. */
const NEAREST: Partial<Record<Design['hair'], Look['hair']>> = {
  spiky: 'short',
  messy: 'short',
  mullet: 'bob',
  curtains: 'short',
  spacebuns: 'bun',
  undercut: 'quiff',
  mohawk: 'buzz',
  pixie: 'swept',
  wavy: 'long',
  locs: 'long',
  braids: 'long',
  bunches: 'ponytail',
  afro: 'curly',
};
const simple = (hair: Design['hair']) => (NEAREST[hair] ?? hair) as Look['hair'];
/** Hats that sit over the whole of the crown. */
const covered = (d: Wearing) => !['none', 'headband', 'headphones'].includes(d.hat);

function coloursOf(d: Wearing) {
  const hair = ['buzz', 'mohawk'].includes(d.hair) ? mix(d.hairColour, d.skin, 0.3) : d.hairColour;
  const outer = d.outer === 'none' ? d.top : d.outerColour;
  const bare = d.outer === 'none' || d.outer === 'gilet';
  return {
    skin: skinShades(d.skin),
    hair: hairShades(hair),
    top: shades(d.top),
    outer: shades(outer),
    sleeve: shades(bare ? d.top : outer),
    /** How far down the arm the sleeve goes. */
    covers: !bare ? (d.outer === 'open' ? 0.7 : 1) : d.neck === 'vest' ? 0 : d.sleeves === 'long' ? 1 : 0.55, // prettier-ignore
    hand: d.wrists === 'gloves' ? shades(d.wristColour) : skinShades(d.skin),
    // Lifted a little, or dark trousers and dark shoes run together.
    legs: shades(mix(d.trousers, '#a0a8d8', 0.2)),
    shoes: shades(mix(d.shoes, '#a89ca8', 0.14)),
    hat: shades(d.hatColour),
  };
}
type Colours = ReturnType<typeof coloursOf>;

/** Whatever's further away is a tone darker. */
const far = (ramp: Ramp): Ramp => [ramp[0], ramp[0], ramp[1], ramp[1], ramp[2], ramp[3]];
/** Half the width of the body at the shoulders and the waist, and how far out the arms hang. */
const BODIES: Record<Build, { shoulder: number; waist: number }> = {
  soft: { shoulder: 9, waist: 8 },
  even: { shoulder: 10, waist: 9.2 },
  broad: { shoulder: 11.6, waist: 10 },
};

function legs(s: Sheet, d: Wearing, k: Colours, view: View, step: Step): void {
  const bare = d.legwear === 'shorts' || d.legwear === 'skirt';
  const leg = (x0: number, x1: number, y: number, back: boolean) => {
    const ramp = back ? far(k.legs.ramp) : k.legs.ramp;
    if (!bare) {
      s.form(limb(x0, 47, x1, y, d.legwear === 'slim' ? 6 : 6.8), ramp, 3);
      return;
    }
    s.form(limb(x0, 47, x1, y, 5.4), back ? far(k.skin.ramp) : k.skin.ramp, 2.4);
    if (d.legwear === 'shorts') s.form(limb(x0, 47, x0 + (x1 - x0) * 0.4, 50, 7.4), ramp, 3);
  };
  const skirt = () => {
    if (d.legwear !== 'skirt') return;
    const w = view === 'side' ? 9 : 12;
    s.form(poly([M - 7, 46], [M + 7, 46], [M + w, 54], [M - w, 54]), k.legs.ramp, 3);
  };
  const shoe = (x: number, y: number, w: number, back: boolean) => {
    const ramp = back ? far(k.shoes.ramp) : k.shoes.ramp;
    const mask = s.form(box(x, y, w, 5.6, 2.6), ramp, 2.4);
    s.fill(box(x - 1, y + 4.3, w + 2, 2), mix(k.shoes.base, '#ffffff', back ? 0.2 : 0.55), mask);
  };
  if (view === 'side') {
    const pose = [
      [[M - 1.5, M - 2], [M + 1.5, M + 2]], // prettier-ignore
      [[M - 1, M - 5.4], [M + 1, M + 6]], // prettier-ignore
      [[M + 1, M + 6], [M - 1, M - 5.4]], // prettier-ignore
    ][step];
    // The far leg first, in shadow.
    pose.reverse().forEach(([hip, foot], i) => {
      const lift = step > 0 && foot > M ? 2 : 0;
      leg(hip, foot, 55 - lift, i === 0);
      shoe(foot - 5.6, 56 - lift, 9.2, i === 0);
    });
    skirt();
    return;
  }
  const lead = view === 'front' ? 1 : -1;
  for (const side of [-1, 1]) {
    const forward = step === 0 ? 0 : (step === 1) === (side === -1) ? 1 : -1;
    // Nearer the camera is lower down, and lifted feet are further away.
    const drop = forward * lead > 0 ? 1 : forward ? -3 : 0;
    const x = M + side * 4.6;
    leg(x, x, 55 + drop, forward * lead < 0);
    shoe(x - 4.6, 55.6 + drop, 9.2, forward * lead < 0);
    if (view === 'front') {
      for (const y of [56.6, 58]) s.fill(box(x - 1.4, y + drop, 2.8, 0.6), k.shoes.bright);
    }
  }
  skirt();
}

function arm(s: Sheet, k: Colours, x0: number, y0: number, x1: number, y1: number, dim: boolean) {
  const tone = (ramp: Ramp) => (dim ? far(ramp) : ramp);
  s.form(oval(x1, y1 + 1.6, 2.7, 2.7), tone(k.hand.ramp), 2);
  const to = k.covers;
  if (to < 1) s.form(limb(x0, y0, x1, y1 - 1, 5), tone(k.skin.ramp), 2.4);
  if (to === 0) return;
  const [x, y] = [x0 + (x1 - x0) * to, y0 + (y1 - 2 - y0) * to];
  const sleeve = s.form(limb(x0, y0, x, y, 6.2), tone(k.sleeve.ramp), 3);
  if (to === 1) s.tint(oval(x1, y1 + 0.6, 5, 1.3), k.sleeve.deep, 0.5, sleeve);
}

/** Whatever's printed on a top, as near as it can be drawn this small. */
function print(s: Sheet, d: Wearing, on: Mask): void {
  const c = d.printColour;
  if (d.print === 'band') s.fill(box(M - 14, 38, 28, 4), c, on);
  if (d.print === 'stripes') for (const y of [36, 40.4, 44.8]) s.fill(box(M - 14, y, 28, 2), c, on);
  if (d.print === 'halves') s.fill(box(M, 30, 14, 22), c, on);
  if (d.print === 'sash') s.fill(poly([M - 11, 34], [M - 7, 32], [M + 9, 50], [M + 4, 51]), c, on);
  if (d.print === 'check') s.tint(poly([M - 14, 38], [M + 14, 38], [M + 14, 40], [M + 1, 40], [M + 1, 52], [M - 1, 52], [M - 1, 40], [M - 14, 40]), c, 0.7, on); // prettier-ignore
  if (['star', 'bolt', 'heart'].includes(d.print)) s.fill(oval(M, 41, 2.4, 2.4), c, on);
}

function body(s: Sheet, d: Wearing, k: Colours, view: View, step: Step): void {
  const swing = step === 0 ? 0 : step === 1 ? 1 : -1;
  if (view === 'side') {
    arm(s, k, M + 1, 37, M + 1 + swing * 7, 45.5, true);
    if (d.bag === 'backpack') s.form(box(M + 3, 33.5, 9, 14, 3), shades(d.bagColour).ramp, 3);
    const torso = s.form(svg(`M${M - 5} 33 Q${M - 8.5} 36 ${M - 8} 50 H${M + 7.5} Q${M + 9} 38 ${M + 5} 33Z`), k.outer.ramp, 5); // prettier-ignore
    if (d.outer === 'none') print(s, d, torso);
    else s.fill(box(M - 9, 33, 4, 18), k.top.base, torso);
    s.tint(box(M - 12, 47.6, 24, 3), k.outer.deep, 0.5, torso);
    if (d.neck === 'hood') s.form(oval(M + 5, 35.4, 5.4, 4.4), k.top.ramp, 3);
    arm(s, k, M + 1, 38, M + 1 - swing * 8, 46.5, false);
    return;
  }
  const front = view === 'front';
  const { shoulder: w, waist } = BODIES[d.build];
  for (const side of [-1, 1]) {
    const out = swing * side * (front ? 1 : -1);
    // The arm that's forward shows its hand higher up and nearer the middle.
    arm(s, k, M + side * (w - 0.8), 37.6, M + side * (w + 1.8 - Math.abs(out) * 0.8), 47 - out * 2.4, out < 0); // prettier-ignore
  }
  const torso = s.form(svg(`M${M - w + 3.4} 32.5 Q${M - w - 0.8} 34 ${M - w + 0.2} 42 L${M - waist} 50.4 H${M + waist} L${M + w - 0.2} 42 Q${M + w + 0.8} 34 ${M + w - 3.4} 32.5Z`), k.outer.ramp, 5); // prettier-ignore
  if (d.outer === 'none') print(s, d, torso);
  s.tint(box(M - 14, 47.8, 28, 1), k.outer.deep, 0.6, torso);
  if (d.outer === 'bomber') s.fill(box(M - 14, 48, 28, 3), d.trim, torso);
  if (d.outer === 'coat') s.form(poly([M - waist, 47], [M + waist, 47], [M + waist + 1.4, 56], [M - waist - 1.4, 56]), k.outer.ramp, 3); // prettier-ignore
  if (!front) {
    if (d.bag === 'backpack') s.form(box(M - 8, 33, 16, 15, 4), shades(d.bagColour).ramp, 4);
    if (d.neck === 'hood') {
      s.form(svg(`M${M - 8.4} 32 Q${M - 8.6} 42 ${M} 43.4 Q${M + 8.6} 42 ${M + 8.4} 32Z`), k.top.ramp, 4); // prettier-ignore
    }
    return;
  }
  if (d.outer !== 'none') {
    const wide = d.outer === 'open' ? 5 : 3;
    const shirt = s.form(poly([M - 5, 32], [M + 5, 32], [M + wide, 50], [M - wide, 50]), k.top.ramp, 3); // prettier-ignore
    print(s, d, shirt);
    for (const side of [-1, 1]) {
      const [low, edge] = ['jacket', 'coat'].includes(d.outer) ? [43.4, 2.6] : [38, 5.6];
      s.form(poly([M + side * 3.4, 31.6], [M + side * 8.4, 34], [M + side * edge, low]), d.outer === 'bomber' ? shades(d.trim).ramp : k.outer.ramp, 1.6); // prettier-ignore
    }
  } else s.tint(oval(M, 34, 8, 2.4), k.top.deep, 0.35, torso);
  if (d.neck === 'collar' || d.neck === 'polo') {
    const cloth = shades(d.neck === 'polo' ? d.printColour : mix(d.top, '#ffffff', 0.3));
    for (const side of [-1, 1]) {
      s.form(poly([M, 34.6], [M + side * 5.6, 31.6], [M + side * 5.8, 37.6]), cloth.ramp, 1.4);
    }
    if (d.outer === 'none') {
      s.tint(box(M - 0.5, 37, 1, 14), k.top.deep, 0.5, torso);
      for (const y of [39.6, 43, 46.4]) s.fill(box(M - 0.75, y, 1.5, 1.5, 0.7), cloth.bright);
    }
  }
  if (d.neck === 'v' || d.neck === 'vest') s.form(poly([M - 4.4, 32], [M + 4.4, 32], [M, 39.6]), far(k.skin.ramp), 1.5); // prettier-ignore
  if (d.neck === 'turtle') s.form(box(M - 5.6, 31, 11.2, 5, 2.2), k.top.ramp, 2);
  if (d.neck === 'hood') {
    s.form(svg(`M${M - 9.6} 32.6 Q${M - 8} 40 ${M} 40.6 Q${M + 8} 40 ${M + 9.6} 32.6 L${M + 6} 31 H${M - 6}Z`), k.top.ramp, 2.6); // prettier-ignore
    for (const side of [-1, 1]) s.fill(box(M + side * 2.8 - 0.5, 39.4, 1, 4.6), '#f4f0e8');
    if (d.outer === 'none') {
      s.tint(svg(`M${M - 6} 50 L${M - 4.4} 44.6 H${M + 4.4} L${M + 6} 50 H${M + 5.2} L${M + 3.8} 45.4 H${M - 3.8} L${M - 5.2} 50Z`), k.top.deep, 0.6, torso); // prettier-ignore
    }
  }
  if (d.neckwear === 'tie') s.form(poly([M - 1.4, 35], [M + 1.4, 35], [M + 2, 44], [M, 46.5], [M - 2, 44]), shades(d.neckwearColour).ramp, 1); // prettier-ignore
  if (d.neckwear === 'bandana') s.form(poly([M - 6, 32.4], [M + 6, 32.4], [M, 41]), shades(d.neckwearColour).ramp, 1.6); // prettier-ignore
  if (d.neckwear === 'scarf') {
    const wool = shades(d.neckwearColour).ramp;
    s.form(box(M + 1.4, 35, 4.6, 11, 1), wool, 1.6);
    s.form(box(M - 7.4, 32, 14.8, 5.4, 2.6), wool, 2);
  }
  if (d.neckwear === 'chain') s.fill(oval(M, 38, 1.3, 1.3), '#f4c440');
  if (d.bag === 'backpack') for (const side of [-1, 1]) s.form(box(M + side * 7 - 1.4, 32.6, 2.8, 14), shades(d.bagColour).ramp, 1); // prettier-ignore
  if (d.bag === 'crossbody') {
    const strap = shades(d.bagColour);
    s.fill(poly([M + 6, 32], [M + 8, 33], [M - 8, 48], [M - 9.6, 46.6]), strap.dark);
    s.form(box(M - 14, 44.6, 8, 6.6, 1.6), strap.ramp, 2);
  }
}

function eyes(s: Sheet, d: Wearing, k: Colours, at: number[], side: boolean): void {
  if (d.glasses === 'shades') {
    const lens = shades('#28203c');
    for (const x of at) {
      const mask = s.form(box(x - 3.8, 22.8, 7.6, 5.8, 2.2), lens.ramp, 2);
      s.tint(poly([x - 1, 22], [x + 1, 22], [x - 1.6, 29], [x - 3.6, 29]), '#90a8f0', 0.6, mask);
    }
    s.fill(box(at[0], 22.6, side ? 14 : at[1] - at[0], 1.2), INK);
    return;
  }
  const soft = d.lashes !== 'none';
  const tall = ['wide', 'gentle'].includes(d.eyeShape) ? 7.2 : 6.4;
  const iris = shades(d.eyeColour);
  const top = 27 - tall / 2;
  for (const x of at) {
    const out = side || x < M ? -1 : 1;
    const white = s.fill(box(x - 2.4, top, 4.8, tall, 1.8), '#fffaf6');
    const mask = s.fill(oval(x - out * 0.3, 27, 1.9, tall / 2), iris.dark, white);
    s.fill(oval(x - out * 0.3, 28.6, 1.4, 1.2), iris.light, mask);
    s.fill(box(x - out * 0.3 - 0.9, 25.6, 1.8, 2.4), '#140c20', mask);
    s.fill(box(x - 1.7, top + 0.8, 1.5, 1.6), '#ffffff', white);
    s.fill(box(x - 2.4, top - 0.5, 4.8, 1, 0.5), '#1c1428');
    if (soft) s.fill(box(out < 0 ? x - 3.7 : x + 2.2, top, 1.5, 1.5), '#1c1428');
  }
  if (d.glasses === 'none') return;
  for (const x of at) {
    const lens = s.mask(box(x - 4.4, 22.4, 8.8, 8.6, 3));
    const hole = s.mask(box(x - 3.5, 23.3, 7, 6.8, 2.2));
    s.tint(poly([x - 0.4, 22], [x + 1.4, 22], [x - 1.8, 31], [x - 3.6, 31]), '#ffffff', 0.4, hole);
    s.paint(
      lens.map((v, i) => (v && !hole[i] ? 1 : 0)),
      '#2c2440',
    );
  }
  s.fill(side ? box(at[0] + 3.6, 25.6, 9, 1) : box(M - 1.4, 25.6, 2.8, 1), '#2c2440');
}

function brows(s: Sheet, d: Wearing, k: Colours, at: number[]): void {
  if (d.glasses === 'shades') return;
  const bare = d.hair === 'bald' && d.faceHair === 'none';
  const colour = bare ? k.skin.deep : mix(k.hair.deep, INK, 0.2);
  const thick = { soft: 0.6, even: 1, broad: 1.4 }[d.build];
  for (const x of at) s.fill(box(x - 2.4, 20.6 - thick / 2, 4.8, thick, 0.4), colour);
}

type Tuft = [curve: Lock['curve'], wide: number, more?: Partial<Lock>];

/** The back of the head, or the side of it when facing left. The front is in `hair.ts`. */
function hairBehind(s: Sheet, d: Wearing, k: Colours, view: 'back' | 'side'): void {
  const { ramp } = k.hair;
  const hidden = covered(d);
  const style = simple(d.hair);
  const below = hidden
    ? s.mask(
        svg(
          `M${M - 14} 15 Q${M - 19} 20 ${M - 20} 34 V60 H${M + 20} V34 Q${M + 19} 20 ${M + 14} 15Z`,
        ),
      )
    : undefined;
  const grow = (...tufts: Tuft[]) =>
    tufts.forEach(
      ([curve, wide, more]) =>
      s.lock({ curve: curve.map((v, i) => (i % 2 ? v : v + M)) as Lock['curve'], root: wide * 0.6, wide, ...more }, ramp, below), // prettier-ignore
    );
  const after: (() => void)[] = [];
  const up = style === 'ponytail' || style === 'bun';
  if (style === 'bald') return;
  if (d.hair === 'mohawk' && !hidden) {
    const at: [number, number, number][] = view === 'back' ? [[0, 5, 3.6], [0, 11, 3.6], [0, 17, 3.4], [0, 23, 3]] : [[-9, 9, 4], [-2, 5.6, 4.4], [6, 6.6, 4.4], [12, 12, 4]]; // prettier-ignore
    const tall = hairShades(d.hairColour).ramp;
    after.push(() => at.forEach(([x, y, r]) => s.form(oval(M + x, y, r, r), tall, 3)));
  }
  if (style === 'curly') {
    const big = d.hair === 'afro' ? 1.2 : 1;
    const ring: [number, number, number][] =
      view === 'back'
        ? [[-14, 25, 5], [14, 25, 5], [-15.5, 17, 5.4], [15.5, 17, 5.4], [-11, 10, 5.4], [11, 10, 5.4], [-4, 7, 5.6], [4, 7, 5.6], [-8, 30, 5], [8, 30, 5], [0, 31, 5], [-7, 14, 6], [7, 16, 6], [0, 13, 6], [-6, 22, 6], [6, 23, 6], [0, 21, 5]] // prettier-ignore
        : [[-9, 13, 4.6], [-6, 8.6, 5], [1, 6.6, 5.6], [8, 9, 5.6], [13, 15, 5.4], [14, 22, 5], [11, 28, 5], [-2, 14, 5], [5, 13, 6], [8, 21, 6]]; // prettier-ignore
    for (const [x, y, r] of ring) {
      if (hidden && y < 17) continue;
      s.form(oval(M + x * big, y, r * big, r * big), ramp, r * 0.9);
      grow([[x - r * 0.5, y + r * 0.35, x - r * 0.7, y - r * 0.7, x + r * 0.7, y - r * 0.7, x + r * 0.45, y + r * 0.3], r * 0.3, { tone: -1, line: false }]); // prettier-ignore
    }
    return;
  }
  if (view === 'back') {
    if (d.hair === 'spacebuns' && !hidden)
      for (const x of [-11, 11]) s.form(oval(M + x, 5, 6, 5), ramp, 4); // prettier-ignore
    else if (style === 'bun' && !hidden) s.form(oval(M, 5, 7, 5.4), ramp, 4);
    const low = style === 'buzz' ? 27 : 31;
    s.form(svg(`M${M - 15} 22 C${M - 17} 1 ${M + 17} 1 ${M + 15} 22 Q${M + 14.4} ${low} ${M + 7} ${low} H${M - 7} Q${M - 14.4} ${low} ${M - 15} 22Z`), ramp, 9); // prettier-ignore
    if (style === 'buzz') {
      after.forEach((draw) => draw());
      return;
    }
    if (up) {
      // Gathered up to the crown.
      grow(
        [[-12, 28, -15, 20, -9, 12, 0, 10], 7, { root: 2, shine: 0.55 }],
        [[12, 28, 15, 20, 9, 12, 0, 10], 7, { root: 2, tone: -1 }],
        [[-5, 31, -6, 22, -3, 15, 0, 10], 7, { root: 2, shine: 0.55 }],
        [[5, 31, 6, 22, 3, 15, 0, 10], 7, { root: 2 }],
      );
      if (d.hair === 'bunches') grow([[-13, 16, -23, 12, -22, 30, -18, 40], 7, { shine: 0.4 }], [[13, 16, 23, 12, 22, 30, 18, 40], 7]); // prettier-ignore
      else if (style === 'ponytail') grow([[0, 9, 9, 12, 7, 30, 3, 46], 9, { shine: 0.35 }], [[0, 9, -4, 18, 2, 30, -1, 43], 6, { shine: 0.4 }]); // prettier-ignore
      return;
    }
    const end = style === 'long' ? 47 : style === 'bob' ? 37 : 33;
    const spread = style === 'bob' ? 1.2 : 1;
    const bulge = end > 34 ? 1.3 : 1.12;
    for (const x of [-12.6, 12.6, -8.6, 8.6, -4, 4, 0]) {
      grow([[x * 0.35, 6, x * bulge, 12, x * bulge * spread, 24, x * spread, end - Math.abs(x) * 0.12], 8.4, { tip: style === 'bob' ? 4 : 1, tone: x > 10 ? -1 : 0, shine: x < 9 ? 0.32 : undefined }]); // prettier-ignore
    }
    return;
  }
  const cap: Partial<Record<Look['hair'], string>> = {
    buzz: `M${M - 12} 16 C${M - 12} 4 ${M + 14} 4 ${M + 14} 20 Q${M + 13} 28 ${M + 7} 29 L${M + 5} 24 L${M + 2} 20 L${M - 3} 19.5 Q${M - 6} 15.5 ${M - 12} 16Z`,
    slick: `M${M - 12} 15 C${M - 12} 3 ${M + 16} 2 ${M + 16} 21 Q${M + 16} 31 ${M + 8} 32 L${M + 6} 27 L${M + 3} 20 L${M - 2} 19 Q${M - 6} 14 ${M - 12} 15Z`,
  };
  const plain = `M${M - 13} 17 C${M - 15} 2 ${M + 16} 1 ${M + 15} 21 Q${M + 14} 30 ${M + 8} 32 L${M + 6} 27 L${M + 3} 21 L${M - 3} 18 Q${M - 8} 17 ${M - 13} 17Z`;
  if (style === 'bun' && !hidden) s.form(oval(M + 9, 5, 6.6, 5.6), ramp, 4);
  if (style === 'ponytail') grow([[8, 9, 22, 3, 21, 26, 17, 45], 8, { shine: 0.35 }], [[9, 10, 19, 8, 19, 26, 19, 40], 5, { tone: -1 }]); // prettier-ignore
  if (!hidden) s.form(svg(cap[style] ?? plain), ramp, 8);
  if (style === 'buzz') {
    after.forEach((draw) => draw());
    return;
  }
  if (up) {
    grow(
      [[-12, 17, -10, 8, 0, 5, 10, 9], 8, { shine: 0.45 }],
      [[8, 31, 15, 26, 15, 16, 10, 9], 7, { tone: -1 }],
      [[-5, 20, 0, 13, 5, 10, 10, 9], 7, { shine: 0.45 }],
      [[4, 26, 7, 20, 9, 15, 10, 9], 7],
    );
    return;
  }
  if (style === 'slick') {
    grow(
      [[-12, 14, -8, 5, 6, 3, 15, 14], 7, { shine: 0.35 }],
      [[-9, 16, -2, 9, 10, 9, 15, 24], 7, { shine: 0.35 }],
      [[-2, 19, 6, 14, 12, 18, 11, 32], 7, { shine: 0.35 }],
    );
    return;
  }
  const end = { long: 47, bob: 37 }[style as string] ?? 31;
  const wide = end > 34 ? 9.5 : 7.4;
  const back = end > 34 ? 0 : 2.4;
  grow(
    [[4, 5, 18 - back, 6, 19 - back, 20, 14 - back, end], wide, { tone: -1 }],
    [[3, 5, 13 - back, 8, 15 - back, 22, 10 - back, end + 0.6], wide, { shine: 0.36 }],
    [[2, 5, 7, 10, 9, 20, end > 34 ? 5.6 : 7, end > 34 ? end - 1 : 29], wide, { shine: 0.4 }],
  );
  if (style === 'quiff') {
    grow(
      [[8, 9, -2, 2, -12, 4, -17, 10], 9, { shine: 0.5 }],
      [[4, 14, -4, 9, -10, 10, -15, 15], 8, { shine: 0.5 }],
    );
    return;
  }
  // The fringe.
  grow(
    [[4, 5, -4, 7, 0, 16, 1, 24], 7, { shine: 0.45 }],
    [[4, 5, -8, 5, -6, 15, -4, 22], 7.4, { shine: 0.42 }],
    [[4, 5, -12, 4, -15, 12, -12, 21], 7.4, { shine: 0.42 }],
  );
}

function hat(s: Sheet, d: Wearing, k: Colours, view: View): void {
  const h = k.hat;
  const front = view === 'front';
  const dark = shades(mix(h.deep, INK, 0.3)).ramp;
  if (d.hat === 'none') return;
  if (d.hat === 'headband') {
    s.form(box(M - 14.6, 12.6, 29.2, 4.6, 1.6), h.ramp, 2);
    return;
  }
  if (d.hat === 'headphones') {
    if (view === 'side') {
      s.form(box(M + 1.6, 2, 3.4, 22), h.ramp, 1.6);
      s.form(oval(M + 3.4, 25, 4.6, 5.4), h.ramp, 3);
      return;
    }
    s.form(svg(`M${M - 16} 24 C${M - 19} -3 ${M + 19} -3 ${M + 16} 24 L${M + 13.4} 24 C${M + 15} 1.6 ${M - 15} 1.6 ${M - 13.4} 24Z`), h.ramp, 1.6); // prettier-ignore
    for (const side of [-1, 1]) s.form(oval(M + side * 15, 25.4, 3.6, 5), h.ramp, 2.4);
    return;
  }
  if (d.hat === 'headscarf') {
    const all = `M${M - 16} 18 C${M - 17} -1 ${M + 17} -1 ${M + 16} 18 C${M + 17} 30 ${M + 13} 38 ${M} 38 C${M - 13} 38 ${M - 17} 30 ${M - 16} 18Z`;
    // The gap for a face goes the other way round, which cuts it out of the cloth.
    const face = `M${M - 11.4} 21 C${M - 11.4} 31 ${M - 6} 34.6 ${M} 34.6 C${M + 6} 34.6 ${M + 11.4} 31 ${M + 11.4} 21 C${M + 11.4} 11 ${M - 11.4} 11 ${M - 11.4} 21Z`;
    const beside = `M${M - 12.6} 13 C${M - 10} -1 ${M + 17} -2 ${M + 16} 18 C${M + 17} 32 ${M + 10} 38 ${M - 4} 38 L${M - 8} 34.4 Q${M - 2} 30 ${M - 2.6} 21 Q${M - 4} 13 ${M - 12.6} 13Z`;
    s.form(svg({ front: `${all} ${face}`, side: beside, back: all }[view]), h.ramp, 7);
    return;
  }
  const tall = d.hat === 'trilby' || d.hat === 'bucket';
  const [low, top] = tall ? [15, 0] : [17, 1];
  const crown = d.hat === 'beret'
    ? s.form(oval(M - 1, 8, 18.6, 7.6, 0.06), h.ramp, 6)
    : s.form(svg(`M${M - 15} ${low} C${M - 17} ${top} ${M + 17} ${top} ${M + 15} ${low}Z`), h.ramp, 8); // prettier-ignore
  if (d.hat === 'beret') s.form(box(M - 14, 12.6, 28, 3.6, 1.4), dark, 1.6);
  if (d.hat === 'beanie') {
    const band = s.form(box(M - 15.6, 12.6, 31.2, 6.8, 2.6), h.ramp, 2.4);
    for (let x = -13; x < 15; x += 3.2) s.tint(box(M + x, 12, 0.9, 8), h.deep, 0.5, band);
  }
  if (d.hat === 'cap' || d.hat === 'backwards') {
    // Which way the peak points, next to which way they're facing.
    const back = d.hat === 'backwards';
    for (const side of [-1, 1]) s.tint(svg(`M${M} 4 Q${M + side * 8} 8 ${M + side * 9} 17 H${M + side * 8} Q${M + side * 7} 9 ${M} 5Z`), h.deep, 0.5, crown); // prettier-ignore
    if (view === 'side') {
      const x = back ? 1 : -1;
      s.form(svg(`M${M + x * 6} 14 L${M + x * 20} 17 Q${M + x * 21} 20.4 ${M + x * 17} 20.4 L${M + x * 5} 19Z`), h.ramp, 2.4); // prettier-ignore
    } else if (front !== back) {
      if (front) s.form(poly([M, 6], [M + 3.4, 9.6], [M, 13.2], [M - 3.4, 9.6]), shades('#f4f0e8').ramp, 1); // prettier-ignore
      const peak = s.form(svg(`M${M - 14} 16 Q${M} 11 ${M + 14} 16 Q${M + 15} 21.4 ${M} 20.4 Q${M - 15} 21.4 ${M - 14} 16Z`), h.ramp, 3); // prettier-ignore
      s.tint(svg(`M${M - 15} 19.4 Q${M} 18 ${M + 15} 19.4 V22 H${M - 15}Z`), h.deep, 0.5, peak);
    } else s.fill(svg(`M${M - 5} 17 Q${M} 10 ${M + 5} 17Z`), k.hair.dark, crown);
  }
  if (tall) {
    if (d.hat === 'trilby') s.form(box(M - 14.6, 10.4, 29.2, 4.6), dark, 2);
    s.form(oval(M, 16, d.hat === 'trilby' ? 20 : 17.6, 3.4), h.ramp, 2.4);
  }
}

function headOf(s: Sheet, d: Wearing, k: Colours, view: View, hair: Hair): void {
  const { skin } = k;
  const blush = (x: number) => s.tint(oval(x, 31, 2.6, 1.4), '#f04c50', 0.24);
  s.form(box(M - 3.6, 30, 7.2, 5), far(skin.ramp), 2);
  if (view === 'side') {
    const head = s.form(svg(`M${M - 12} 16 Q${M - 13} 23 ${M - 12.4} 25 L${M - 14} 28.4 L${M - 12} 29.4 Q${M - 11} 34.6 ${M - 3} 34.6 Q${M + 13} 34 ${M + 13.6} 20 Q${M + 13} 7 ${M} 7 Q${M - 11} 7 ${M - 12} 16Z`), skin.ramp, 6); // prettier-ignore
    blush(M - 5);
    if (d.faceHair !== 'none') beard(s, d, k, head, true);
    else s.fill(box(M - 10.6, 31.6, 3.4, 0.9), mix(d.skin, '#7c1838', 0.6), head);
    eyes(s, d, k, [M - 7.4], true);
    hairBehind(s, d, k, 'side');
    if (d.hat !== 'cap') brows(s, d, k, [M - 7.6]);
    if (!['long', 'bob'].includes(simple(d.hair)) && d.hat !== 'headscarf') {
      const ear = s.form(oval(M + 4.4, 26, 2.8, 3.6), skin.ramp, 2);
      s.tint(oval(M + 4.9, 26.4, 1.3, 1.9), skin.deep, 0.5, ear);
    }
    hat(s, d, k, view);
    return;
  }
  if (d.hat !== 'headscarf') for (const side of [-1, 1]) s.form(oval(M + side * 13.4, 26, 2.8, 3.8), skin.ramp, 2); // prettier-ignore
  const jaw = { soft: 5, even: 6.6, broad: 8.6 }[d.build];
  const head = s.form(svg(`M${M - 13} 19 C${M - 13} 3 ${M + 13} 3 ${M + 13} 19 Q${M + 13.6} 29 ${M + jaw} 33.4 Q${M} 36.4 ${M - jaw} 33.4 Q${M - 13.6} 29 ${M - 13} 19Z`), skin.ramp, 6); // prettier-ignore
  if (view === 'back') {
    hairBehind(s, d, k, 'back');
    hat(s, d, k, view);
    return;
  }
  for (const side of [-1, 1]) blush(M + side * 9);
  s.tint(oval(M + 0.4, 30, 1.2, 0.7), skin.deep, 0.7, head);
  if (d.faceHair !== 'none') beard(s, d, k, head, false);
  else s.fill(svg(`M${M - 2.8} 31.4 Q${M} 32.2 ${M + 2.8} 31.4 Q${M + 1.8} 33.4 ${M} 33.4 Q${M - 1.8} 33.4 ${M - 2.8} 31.4Z`), mix(d.skin, '#7c1838', 0.75), head); // prettier-ignore
  const at = [M - 5.7, M + 5.7];
  eyes(s, d, k, at, false);
  hair.front(head, skin.deep);
  if (d.hat !== 'cap') brows(s, d, k, at);
  hat(s, d, k, view);
}

function beard(s: Sheet, d: Wearing, k: Colours, head: Mask, side: boolean): void {
  const stubble = d.faceHair === 'stubble';
  const { ramp, base, deep } = k.hair;
  const lip = mix(d.skin, '#701830', 0.75);
  const edge = side
    ? `M${M - 13} 30 H${M - 6} Q${M + 1} 29.6 ${M + 3} 22 H${M + 7} Q${M + 7} 36 ${M - 4} 36 H${M - 13}Z`
    : `M${M - 14} 23 L${M - 12} 24 Q${M - 10.6} 30.4 ${M - 6} 30.4 Q${M} 29.4 ${M + 6} 30.4 Q${M + 10.6} 30.4 ${M + 12} 24 L${M + 14} 23 V38 H${M - 14}Z`;
  if (stubble) s.tint(svg(edge), d.hairColour, 0.24, head);
  else {
    if (d.faceHair === 'bigbeard') {
      s.form(svg(side ? `M${M - 12} 31 Q${M - 13} 42 ${M - 5} 42 Q${M + 2} 40 ${M + 3} 31Z` : `M${M - 12} 29 Q${M - 12} 42 ${M} 44 Q${M + 12} 42 ${M + 12} 29 Q${M} 31 ${M - 12} 29Z`), ramp, 4); // prettier-ignore
    }
    const mask = s.fill(svg(edge), base, head);
    if (!side) s.tint(svg(`M${M + 9} 22 Q${M + 9} 33 ${M} 38 H${M + 15} V22Z`), deep, 0.45, mask);
  }
  s.fill(side ? box(M - 11, 32, 3.8, 1) : box(M - 2.6, 31.8, 5.2, 1.3, 0.6), lip);
}

const figures = new Map<string, HTMLCanvasElement>();
const looks = new WeakMap<Design, string>();

/** Someone facing one way: standing (0), or part-way through a step with either foot. */
export function figureOf(look: Design, dir: Dir, step: Step, headless = false): HTMLCanvasElement {
  let id = looks.get(look);
  if (!id) looks.set(look, (id = JSON.stringify(look)));
  const key = `${dir}${step}${headless}${id}`;
  const made = figures.get(key);
  if (made) return made;
  let el: HTMLCanvasElement;
  if (dir === 'right') {
    const from = figureOf(look, 'left', step, headless);
    el = document.createElement('canvas');
    el.width = from.width;
    el.height = from.height;
    const c = el.getContext('2d')!;
    c.scale(-1, 1);
    c.drawImage(from, -from.width, 0);
  } else {
    const view = dir === 'down' ? 'front' : dir === 'up' ? 'back' : 'side';
    const d = wearing(look);
    const k = coloursOf(d);
    const s = new Sheet(PERSON_W, PERSON_H, FIGURE_FINE);
    const hair = new Hair(s, { x: M, y: 1.4, across: 0.58, down: 0.42, behind: 0.78 }, d.hair, k.hair.ramp, covered(d)); // prettier-ignore
    if (view === 'front' && !headless && d.hat !== 'headscarf') hair.back();
    legs(s, d, k, view, step);
    body(s, d, k, view, step);
    if (!headless) headOf(s, d, k, view, hair);
    el = s.done();
  }
  figures.set(key, el);
  return el;
}
