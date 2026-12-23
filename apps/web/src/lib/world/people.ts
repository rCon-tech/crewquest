import type { Look } from '@crewquest/pack-schema';
import { mix } from '../stage/pixels';
import { box, INK, oval, poly, shades, Sheet, skinShades, svg, type Mask } from './ink';
import type { Dir } from './maps';

/**
 * Draws anyone from their look as a small walking figure. They're drawn at twice the detail of the
 * ground they walk on, so there's room for a face.
 */

/** How many of a figure's pixels go into one of the map's. */
export const DETAIL = 2;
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

export function coloursOf(look: Look) {
  const hair = look.hair === 'buzz' ? mix(look.hairColour, look.skin, 0.3) : look.hairColour;
  const outer = look.outer === 'none' ? look.top : (look.outerColour ?? mix(look.top, INK, 0.4));
  return {
    skin: skinShades(look.skin),
    hair: shades(hair),
    top: shades(look.top),
    outer: shades(outer),
    // Lifted a little, or dark trousers and dark shoes run together.
    legs: shades(mix(look.trousers, '#a0a8d8', 0.2)),
    shoes: shades(mix(look.shoes, '#a89ca8', 0.14)),
    hat: shades(look.hatColour ?? look.top),
  };
}
export type Colours = ReturnType<typeof coloursOf>;

function legs(s: Sheet, k: Colours, view: View, step: Step): void {
  if (view === 'side') {
    const pose = [
      [[M - 1.5, M - 2], [M + 1.5, M + 2]], // prettier-ignore
      [[M - 1, M - 5.4], [M + 1, M + 6]], // prettier-ignore
      [[M + 1, M + 6], [M - 1, M - 5.4]], // prettier-ignore
    ][step];
    // The far leg first, in shadow.
    pose.reverse().forEach(([hip, foot], i) => {
      const lift = step > 0 && foot > M ? 2 : 0;
      const far = i === 0;
      s.part(limb(hip, 48, foot, 55 - lift, 6.4), far ? k.legs.dark : k.legs.base);
      const shoe = s.part(
        box(foot - 5.4, 56.4 - lift, 8.8, 5.2, 2.4),
        far ? k.shoes.dark : k.shoes.base,
      );
      s.fill(box(foot - 7, 60 - lift, 12, 3), k.shoes.deep, shoe);
      if (!far) s.fill(box(foot - 3.4, 57.2 - lift, 3, 1.2), k.shoes.light, shoe);
    });
    return;
  }
  const lead = view === 'front' ? 1 : -1;
  for (const side of [-1, 1]) {
    const forward = step === 0 ? 0 : (step === 1) === (side === -1) ? 1 : -1;
    // Nearer the camera is lower down, and lifted feet are further away.
    const drop = forward * lead > 0 ? 1 : forward ? -3 : 0;
    const x = M + side * 4.8;
    const leg = s.part(
      box(x - 4, 45, 8, 13 + drop, 1),
      forward * lead < 0 ? k.legs.dark : k.legs.base,
    );
    s.fill(box(x + (side < 0 ? 1.4 : 1.8), 45, 3, 20), k.legs.dark, leg);
    const shoe = s.part(box(x - 4.7, 55.4 + drop, 9.4, 6.2, 2.8), k.shoes.base);
    s.fill(box(x - 6, 59.8 + drop, 12, 3), k.shoes.deep, shoe);
    if (view === 'front') s.fill(box(x - 2.6, 56.4 + drop, 3, 1.2), k.shoes.light, shoe);
  }
}

function arm(s: Sheet, k: Colours, x0: number, y0: number, x1: number, y1: number, dim: boolean) {
  s.part(oval(x1, y1 + 1.4, 2.8, 2.8), dim ? k.skin.dark : k.skin.base);
  const sleeve = s.part(limb(x0, y0, x1, y1 - 2, 6.2), dim ? k.outer.dark : k.outer.base);
  if (!dim) s.fill(limb(x0 - 1.6, y0, x1 - 1.6, y1 - 3, 1.6), k.outer.light, sleeve);
  s.fill(oval(x1, y1 + 1, 5, 2), dim ? k.outer.deep : k.outer.dark, sleeve);
}

function body(s: Sheet, look: Look, k: Colours, view: View, step: Step): void {
  const swing = step === 0 ? 0 : step === 1 ? 1 : -1;
  if (view === 'side') {
    arm(s, k, M + 1, 37, M + 1 + swing * 7, 45.5, true);
    const torso = s.part(svg(`M${M - 5} 33 Q${M - 8.5} 36 ${M - 8} 49 H${M + 7.5} Q${M + 9} 38 ${M + 5} 33Z`), k.outer.base); // prettier-ignore
    if (look.outer !== 'none') s.fill(box(M - 9, 33, 4, 18), k.top.base, torso);
    s.fill(box(M + 3.4, 32, 8, 20), k.outer.dark, torso);
    s.fill(box(M - 12, 47, 24, 3), k.outer.dark, torso);
    if (look.neck === 'hood') s.part(oval(M + 5, 35, 5, 4), k.top.dark);
    arm(s, k, M + 1, 38, M + 1 - swing * 8, 46.5, false);
    return;
  }
  const front = view === 'front';
  for (const side of [-1, 1]) {
    const out = swing * side * (front ? 1 : -1);
    // The arm that's forward shows its hand higher up and nearer the middle.
    arm(
      s,
      k,
      M + side * 9.4,
      37.6,
      M + side * (12 - Math.abs(out) * 0.8),
      47 - out * 2.4,
      side > 0,
    );
  }
  const torso = s.part(svg(`M${M - 7} 32.5 Q${M - 11} 34 ${M - 10} 42 L${M - 9.6} 50 H${M + 9.6} L${M + 10} 42 Q${M + 11} 34 ${M + 7} 32.5Z`), k.outer.base); // prettier-ignore
  s.fill(svg(`M${M + 4.5} 30 Q${M + 7} 42 ${M + 4.5} 52 H${M + 14} V30Z`), k.outer.dark, torso);
  s.fill(box(M - 8.4, 35, 1.8, 9, 1), k.outer.light, torso);
  s.fill(box(M - 12, 47.4, 24, 4), k.outer.dark, torso);
  if (!front) {
    if (look.neck === 'hood') {
      const hood = s.part(
        svg(`M${M - 8} 32 Q${M - 8} 42 ${M} 42.5 Q${M + 8} 42 ${M + 8} 32Z`),
        k.top.base,
      );
      s.fill(box(M + 2, 30, 10, 14), k.top.dark, hood);
    }
    return;
  }
  if (look.outer !== 'none') {
    const wide = look.outer === 'open' ? 5 : 3;
    const shirt = s.part(
      poly([M - 5, 32], [M + 5, 32], [M + wide, 52], [M - wide, 52]),
      k.top.base,
    );
    s.fill(box(M + 1.5, 30, 8, 24), k.top.dark, shirt);
    if (look.outer === 'jacket') {
      if (look.neck === 'collar') {
        s.part(poly([M - 1.4, 35], [M + 1.4, 35], [M + 2, 44], [M, 46.5], [M - 2, 44]), '#b03048');
      }
      for (const side of [-1, 1]) {
        s.part(poly([M + side * 3, 32], [M + side * 8, 34.5], [M + side * 2.4, 43]), side < 0 ? k.outer.light : k.outer.base); // prettier-ignore
      }
    }
  }
  if (look.neck === 'collar') {
    for (const side of [-1, 1]) {
      s.part(
        poly([M, 34], [M + side * 6, 32], [M + side * 5.4, 37]),
        mix(look.top, '#ffffff', 0.55),
      );
    }
    if (look.outer === 'none') {
      for (const y of [39, 43, 47]) s.fill(box(M - 0.6, y, 1.2, 1.2), k.top.deep);
    }
  }
  if (look.neck === 'v') s.part(poly([M - 4.4, 32], [M + 4.4, 32], [M, 39]), k.skin.dark);
  if (look.neck === 'turtle') s.part(box(M - 5.4, 31, 10.8, 4.6, 2), k.top.light);
  if (look.neck === 'hood') {
    s.part(svg(`M${M - 9} 33 Q${M} 41 ${M + 9} 33 L${M + 6} 31 H${M - 6}Z`), k.top.light);
    for (const side of [-1, 1]) s.fill(box(M + side * 3 - 0.5, 38, 1, 5), '#f4f0e8');
    if (look.outer === 'none') {
      s.fill(svg(`M${M - 5} 50 L${M - 3.6} 44.6 H${M + 3.6} L${M + 5} 50Z`), k.top.dark);
    }
  }
}

function eyes(s: Sheet, look: Look, k: Colours, at: number[], side: boolean): void {
  if (look.eyes === 'shades') {
    for (const x of at) {
      s.fill(box(x - 3.4, 22.6, 6.8, 5, 1.6), '#14101f');
      s.fill(box(x - 2, 23.4, 2, 1), '#8494c4');
    }
    s.fill(box(side ? at[0] : at[0], 22.6, side ? 14 : at[1] - at[0], 1.2), '#14101f');
    return;
  }
  const tall = look.eyes === 'round' ? 6 : 5;
  for (const x of at) {
    s.fill(box(x - 1.5, 26.5 - tall / 2, 3, tall, 0.8), '#2a1c34');
    s.fill(box(x - 1.5, 27, 3, 2), mix('#2a1c34', '#8c6c60', 0.5));
    s.fill(box(x - 1.5, 26.5 - tall / 2, 1.2, 1.6), '#ffffff');
    s.fill(box(x - 2, 21, 4, 1.1), mix(k.hair.deep, INK, 0.3));
  }
  if (look.eyes !== 'glasses') return;
  for (const x of at) {
    const lens = s.mask(box(x - 4, 22.4, 8, 7.4, 2));
    const hole = s.mask(box(x - 3, 23.4, 6, 5.4, 1.4));
    s.paint(
      lens.map((v, i) => (v && !hole[i] ? 1 : 0)),
      INK,
    );
  }
  s.fill(side ? box(at[0] + 3, 25, 10, 1) : box(M - 1.4, 25, 2.8, 1), INK);
}

function hair(s: Sheet, look: Look, k: Colours, view: View, head: Mask): void {
  const h = k.hair;
  const shine = (d: string, mask: Mask) => s.fill(svg(d), h.light, mask);
  const shadow = (d: string, mask: Mask) => s.fill(svg(d), h.dark, mask);
  if (look.hair === 'bald') {
    if (view === 'back') {
      s.fill(svg(`M${M + 7} 3 Q${M + 11} 22 ${M + 2} 36 H${M + 16} V3Z`), k.skin.dark, head);
      s.fill(box(M - 5, 30, 8, 1), k.skin.dark, head);
    }
    s.fill(oval(M - 5, 13, 4, 2, -0.4), k.skin.light, head);
    return;
  }
  if (look.hair === 'curly') {
    const ring: [number, number, number][] =
      view === 'front'
        ? [[-14, 24, 4], [-15.5, 17, 5], [-11, 10.5, 5.4], [-4, 7, 5.6], [4, 7, 5.6], [11, 10.5, 5.4], [15.5, 17, 5], [14, 24, 4], [-7, 14.5, 4.4], [0, 13.6, 4.6], [7, 14.5, 4.4]] // prettier-ignore
        : view === 'back'
          ? [[-14, 25, 5], [-15.5, 17, 5.4], [-11, 10, 5.4], [-4, 7, 5.6], [4, 7, 5.6], [11, 10, 5.4], [15.5, 17, 5.4], [14, 25, 5], [-8, 30, 5], [0, 31, 5], [8, 30, 5], [-7, 14, 6], [2, 13, 6], [8, 18, 6], [-5, 22, 7], [5, 24, 7]] // prettier-ignore
          : [[-9, 13, 4.6], [-6, 8.6, 5], [1, 6.6, 5.6], [8, 9, 5.6], [13, 15, 5.4], [14, 22, 5], [11, 28, 5], [5, 13, 7], [-1, 14, 5], [7, 21, 6]]; // prettier-ignore
    const all = s.part((p) => {
      for (const [x, y, r] of ring) {
        p.moveTo(M + x + r, y);
        p.arc(M + x, y, r, 0, Math.PI * 2);
      }
    }, h.base);
    for (const [x, y, r] of ring) {
      s.fill(svg(`M${M + x - r} ${y + 1} Q${M + x} ${y + r + 2.5} ${M + x + r} ${y + 0.5} Q${M + x} ${y + r - 1} ${M + x - r} ${y + 1}Z`), h.dark, all); // prettier-ignore
      s.fill(oval(M + x - r * 0.3, y - r * 0.45, 1.5, 1), h.light, all);
    }
    return;
  }
  if (view === 'back') {
    const low = look.hair === 'buzz' ? 27 : 32;
    const mask = s.part(svg(`M${M - 15} 22 C${M - 17} 2 ${M + 17} 2 ${M + 15} 22 Q${M + 15} ${low} ${M + 7} ${low} L${M + 4} ${low + 1.6} L${M} ${low} L${M - 4} ${low + 1.6} L${M - 7} ${low} Q${M - 15} ${low} ${M - 15} 22Z`), h.base); // prettier-ignore
    shadow(`M${M + 7} 3 Q${M + 12} 20 ${M + 5} 36 H${M + 18} V3Z`, mask);
    shine(`M${M - 12} 15 Q${M - 5} 9.5 ${M + 4} 12 Q${M - 5} 12.5 ${M - 11} 18.5Z`, mask);
    if (look.hair !== 'buzz')
      for (const x of [-6, 0, 5]) s.fill(box(M + x, 23, 1, 8), h.dark, mask);
    if (look.hair === 'long') {
      const tail = s.part(svg(`M${M - 14} 20 Q${M - 16.5} 38 ${M - 12} 46 L${M - 7} 44.6 L${M - 3} 47.4 L${M + 2} 45 L${M + 7} 47.4 L${M + 12} 45 Q${M + 16.5} 36 ${M + 14} 20Z`), h.base); // prettier-ignore
      s.fill(box(M - 13.4, 18, 26.8, 4), h.base);
      shadow(`M${M + 6} 18 Q${M + 9} 34 ${M + 5} 50 H${M + 18} V18Z`, tail);
      for (const x of [-8, -2, 3]) s.fill(box(M + x, 28, 1, 15), h.dark, tail);
    }
    return;
  }
  if (view === 'side') {
    // Facing left.
    const cap: Record<string, string> = {
      short: `M${M - 13} 19 C${M - 15} 2 ${M + 16} 1 ${M + 15} 21 Q${M + 14} 31 ${M + 7} 33 L${M + 6} 27 L${M + 3} 22 L${M - 1} 23.5 L${M - 3} 18 Q${M - 8} 20.5 ${M - 13} 19Z`,
      swept: `M${M - 14} 22 C${M - 17} 1 ${M + 16} 0 ${M + 15} 21 Q${M + 15} 31 ${M + 7} 33 L${M + 6} 27 L${M + 3} 21 Q${M - 5} 17 ${M - 14} 22Z`,
      quiff: `M${M - 13} 17 Q${M - 18} 5 ${M - 6} 4 C${M + 6} 0 ${M + 16} 6 ${M + 15} 21 Q${M + 14} 31 ${M + 7} 33 L${M + 6} 27 L${M + 3} 21 L${M - 2} 21 Q${M - 6} 15 ${M - 13} 17Z`,
      slick: `M${M - 12} 15 C${M - 12} 3 ${M + 16} 2 ${M + 16} 21 Q${M + 17} 33 ${M + 8} 34 L${M + 6} 27 L${M + 3} 20 L${M - 2} 19 Q${M - 6} 14 ${M - 12} 15Z`,
      buzz: `M${M - 12} 16 C${M - 12} 4 ${M + 14} 4 ${M + 14} 20 Q${M + 13} 28 ${M + 7} 29 L${M + 5} 24 L${M + 2} 20 L${M - 3} 19.5 Q${M - 6} 15.5 ${M - 12} 16Z`,
    };
    if (look.hair === 'long') {
      const tail = s.part(svg(`M${M + 1} 20 Q${M} 36 ${M + 2} 45 L${M + 7} 47 L${M + 11} 45 L${M + 14} 46 Q${M + 18} 34 ${M + 15} 18Z`), h.base); // prettier-ignore
      shadow(`M${M + 9} 18 Q${M + 13} 34 ${M + 8} 50 H${M + 20} V18Z`, tail);
      s.fill(box(M + 5, 28, 1, 15), h.dark, tail);
    }
    const mask = s.part(svg(cap[look.hair] ?? cap.short), h.base);
    if (look.hair === 'long') s.fill(box(M + 4, 24, 10, 11), h.base);
    shadow(`M${M + 9} 2 Q${M + 13} 18 ${M + 6} 36 H${M + 20} V2Z`, mask);
    shine(`M${M - 9} 13 Q${M - 2} 7.5 ${M + 7} 10 Q${M - 2} 10.6 ${M - 8} 16Z`, mask);
    return;
  }
  const fringe: Record<string, string> = {
    short: `L${M + 12} 24 L${M + 11} 17 L${M + 6} 20.5 L${M + 5} 16 L${M} 20 L${M - 2} 15.6 L${M - 8} 20.5 L${M - 11} 18 L${M - 12} 24`,
    swept: `L${M + 12} 25 L${M + 11.4} 18 Q${M + 4} 18.6 ${M - 1} 13 Q${M - 4} 20 ${M - 11} 21 L${M - 12} 26`,
    long: `L${M + 12} 25 Q${M + 11} 17 ${M + 2} 12.6 Q${M - 3} 19 ${M - 11} 20.6 L${M - 12} 25`,
    quiff: `L${M + 12} 23 L${M + 11} 16 Q${M} 12.6 ${M - 11} 16 L${M - 12} 23`,
    slick: `L${M + 12} 23 L${M + 11.4} 15 Q${M} 9.4 ${M - 11.4} 15 L${M - 12} 23`,
    buzz: `L${M + 12.4} 21 L${M + 11.6} 15.6 Q${M} 11.4 ${M - 11.6} 15.6 L${M - 12.4} 21`,
  };
  const top = look.hair === 'buzz' ? 4 : 2;
  const mask = s.part(svg(`M${M - 15} 24 C${M - 17.5} ${top} ${M + 17.5} ${top} ${M + 15} 24 ${fringe[look.hair] ?? fringe.short}Z`), h.base); // prettier-ignore
  shadow(`M${M + 7} 3 Q${M + 13} 12 ${M + 10} 28 H${M + 18} V3Z`, mask);
  shine(`M${M - 12} 15 Q${M - 6} 9 ${M + 4} 10.4 Q${M - 5} 12 ${M - 10.6} 18Z`, mask);
  if (look.hair === 'slick') for (const x of [-5, 0, 5]) s.fill(box(M + x, 8, 1, 5), h.dark, mask);
  if (look.hair === 'quiff') {
    const wave = s.part(svg(`M${M - 11} 15 Q${M - 14} 4 ${M - 2} 3 Q${M + 14} 0 ${M + 13} 13 Q${M + 6} 9.4 ${M} 13 Q${M - 5} 16.6 ${M - 11} 15Z`), h.base); // prettier-ignore
    shadow(
      `M${M - 11} 15 Q${M - 2} 14 ${M + 3} 9.6 Q${M + 9} 8 ${M + 14} 13 V17 H${M - 12}Z`,
      wave,
    );
    shine(`M${M - 9} 9 Q${M - 4} 4.4 ${M + 5} 5 Q${M - 3} 6.6 ${M - 8} 11.6Z`, wave);
  }
  if (look.hair === 'long') {
    for (const side of [-1, 1]) {
      const lock = s.part(svg(`M${M + side * 15} 19 Q${M + side * 17} 34 ${M + side * 13.4} 43 L${M + side * 9.6} 40 Q${M + side * 12.4} 30 ${M + side * 11.6} 21Z`), side < 0 ? h.base : h.dark); // prettier-ignore
      if (side < 0) shine(`M${M - 14.6} 23 Q${M - 15} 31 ${M - 13.6} 36 L${M - 13} 23Z`, lock);
    }
  }
}

function hat(s: Sheet, look: Look, k: Colours, view: View): void {
  const h = k.hat;
  const crown = (low: number, top = 1) =>
    s.part(svg(`M${M - 15} ${low} C${M - 17} ${top} ${M + 17} ${top} ${M + 15} ${low}Z`), h.base);
  if (look.hat === 'none') return;
  const mask = crown(look.hat === 'trilby' ? 15 : 17, look.hat === 'trilby' ? 0 : 1);
  s.fill(svg(`M${M + 6} 0 Q${M + 11} 10 ${M + 8} 20 H${M + 18} V0Z`), h.dark, mask);
  s.fill(svg(`M${M - 11} 11 Q${M - 6} 5.6 ${M + 2} 6 Q${M - 5} 8 ${M - 9} 13Z`), h.light, mask);
  if (look.hat === 'beanie') {
    const band = s.part(box(M - 15.6, 13, 31.2, 6, 2.4), h.dark);
    for (let x = -13; x < 15; x += 4) s.fill(box(M + x, 13, 1, 6), h.deep, band);
    const bobble = s.part(oval(M, 4, 4, 3.4), h.light);
    s.fill(oval(M + 2, 5.4, 3, 2), h.base, bobble);
  }
  if (look.hat === 'cap') {
    if (view === 'front') s.part(svg(`M${M - 13} 16 Q${M} 11.6 ${M + 13} 16 Q${M + 13} 21 ${M} 21 Q${M - 13} 21 ${M - 13} 16Z`), h.dark); // prettier-ignore
    if (view === 'side') s.part(svg(`M${M - 6} 14 L${M - 21} 17 Q${M - 22} 20.4 ${M - 18} 20.4 L${M - 5} 19Z`), h.dark); // prettier-ignore
    if (view === 'back') s.fill(oval(M, 17, 5, 3), k.hair.base, mask);
  }
  if (look.hat === 'trilby') {
    s.part(box(M - 14.6, 10.4, 29.2, 4.4), h.deep);
    const brim = s.part(oval(M, 16, 20, 3.4), h.base);
    s.fill(oval(M, 17.6, 20, 2.4), h.dark, brim);
  }
}

function headOf(s: Sheet, look: Look, k: Colours, view: View): void {
  const { skin } = k;
  const behind = view === 'back';
  s.part(box(M - 3.6, 30, 7.2, 5), skin.dark);
  if (view === 'side') {
    const head = s.part(svg(`M${M - 12} 16 Q${M - 13} 23 ${M - 12.4} 25 L${M - 14} 28 L${M - 12} 29 Q${M - 11} 34.6 ${M - 3} 34.6 Q${M + 13} 34 ${M + 13.6} 20 Q${M + 13} 7 ${M} 7 Q${M - 11} 7 ${M - 12} 16Z`), skin.base); // prettier-ignore
    s.fill(svg(`M${M - 12} 32 Q${M} 33 ${M + 6} 24 H${M + 16} V37 H${M - 12}Z`), skin.dark, head);
    s.fill(oval(M - 5, 30, 2.4, 1.4), mix(look.skin, '#e8504c', 0.32), head);
    if (look.faceHair !== 'none') beard(s, look, k, head, true);
    else s.fill(box(M - 11, 31, 3.4, 1), skin.deep, head);
    eyes(s, look, k, [M - 7.6], true);
    hair(s, look, k, view, head);
    const ear = s.part(oval(M + 4.4, 26, 2.8, 3.6), skin.base);
    s.fill(oval(M + 5, 26.6, 1.4, 1.8), skin.dark, ear);
    hat(s, look, k, view);
    return;
  }
  for (const side of [-1, 1]) {
    s.part(oval(M + side * 13.4, 25.4, 2.8, 3.6), side < 0 ? skin.base : skin.dark);
  }
  const head = s.part(svg(`M${M - 13} 19 C${M - 13} 3 ${M + 13} 3 ${M + 13} 19 Q${M + 13.6} 29 ${M + 7} 33 Q${M} 36.4 ${M - 7} 33 Q${M - 13.6} 29 ${M - 13} 19Z`), skin.base); // prettier-ignore
  if (!behind) {
    s.fill(svg(`M${M + 9} 14 Q${M + 11} 28 ${M - 2} 34.6 L${M + 6} 37 L${M + 16} 28 V14Z`), skin.dark, head); // prettier-ignore
    // The fringe throws a shadow.
    if (!['bald', 'buzz', 'slick'].includes(look.hair)) s.fill(box(M - 13, 14, 26, 6.6), skin.dark, head); // prettier-ignore
    for (const side of [-1, 1]) {
      s.fill(oval(M + side * 8.6, 30, 2.3, 1.3), mix(look.skin, '#e8504c', 0.34), head);
    }
    if (look.faceHair !== 'none') beard(s, look, k, head, false);
    else s.fill(svg(`M${M - 2.6} 30.4 H${M + 2.6} L${M + 1.4} 32 H${M - 1.4}Z`), mix(look.skin, '#8c2038', 0.62), head); // prettier-ignore
    eyes(s, look, k, [M - 5.6, M + 5.6], false);
  }
  hair(s, look, k, view, head);
  hat(s, look, k, view);
}

function beard(s: Sheet, look: Look, k: Colours, head: Mask, side: boolean): void {
  const colour = look.faceHair === 'stubble' ? mix(look.skin, look.hairColour, 0.32) : k.hair.base;
  const dark = look.faceHair === 'stubble' ? mix(colour, INK, 0.2) : k.hair.dark;
  if (side) {
    const mask = s.fill(svg(`M${M - 13} 29.4 H${M - 5} Q${M + 1} 29 ${M + 3} 22 H${M + 7} Q${M + 7} 36 ${M - 4} 36 H${M - 13}Z`), colour, head); // prettier-ignore
    s.fill(box(M - 11.4, 31, 4, 1), INK, mask);
    if (look.faceHair === 'bigbeard') s.part(svg(`M${M - 12} 31 Q${M - 13} 41 ${M - 5} 41 Q${M + 2} 39 ${M + 3} 31Z`), colour); // prettier-ignore
    return;
  }
  const mask = s.fill(svg(`M${M - 14} 22 L${M - 11.6} 23 Q${M - 10} 29.4 ${M - 5} 28.8 Q${M} 27.4 ${M + 5} 28.8 Q${M + 10} 29.4 ${M + 11.6} 23 L${M + 14} 22 V38 H${M - 14}Z`), colour, head); // prettier-ignore
  s.fill(svg(`M${M + 5} 38 Q${M + 11} 32 ${M + 11} 22 H${M + 15} V38Z`), dark, mask);
  if (look.faceHair === 'bigbeard') {
    const big = s.part(svg(`M${M - 11} 30 Q${M - 11} 42 ${M} 43 Q${M + 11} 42 ${M + 11} 30 Q${M} 34 ${M - 11} 30Z`), colour); // prettier-ignore
    s.fill(svg(`M${M + 4} 30 Q${M + 6} 40 ${M} 44 H${M + 12} V30Z`), dark, big);
  }
  s.fill(box(M - 2.6, 31, 5.2, 1.4), mix(look.skin, '#701830', 0.7));
}

const figures = new Map<string, HTMLCanvasElement>();
const looks = new WeakMap<Look, string>();

/** Someone facing one way: standing (0), or part-way through a step with either foot. */
export function figureOf(look: Look, dir: Dir, step: Step, headless = false): HTMLCanvasElement {
  let id = looks.get(look);
  if (!id) looks.set(look, (id = JSON.stringify(look)));
  const key = `${dir}${step}${headless}${id}`;
  const made = figures.get(key);
  if (made) return made;
  let el: HTMLCanvasElement;
  if (dir === 'right') {
    el = document.createElement('canvas');
    el.width = PERSON_W;
    el.height = PERSON_H;
    const c = el.getContext('2d')!;
    c.scale(-1, 1);
    c.drawImage(figureOf(look, 'left', step, headless), -PERSON_W, 0);
  } else {
    const view = dir === 'down' ? 'front' : dir === 'up' ? 'back' : 'side';
    const k = coloursOf(look);
    const s = new Sheet(PERSON_W, PERSON_H);
    if (look.hair === 'long' && view === 'front' && !headless) {
      s.part(svg(`M${M - 14} 18 Q${M - 17} 36 ${M - 13} 44 H${M + 13} Q${M + 17} 36 ${M + 14} 18Z`), k.hair.deep); // prettier-ignore
    }
    legs(s, k, view, step);
    body(s, look, k, view, step);
    if (!headless) headOf(s, look, k, view);
    el = s.done();
  }
  figures.set(key, el);
  return el;
}
