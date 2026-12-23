import type { Look } from '@crewquest/pack-schema';
import { mix } from '../stage/pixels';
import { box, INK, oval, poly, Sheet, svg, type Mask } from './ink';
import { coloursOf, type Colours } from './people';

/** Somebody from the chest up, for when they talk and just before a battle. */

export const BUST = 128;
const M = BUST / 2;
const EYES = ['#6c4428', '#4c3420', '#3c6c9c', '#4c7c58', '#6c4428', '#5c5470'];
/** How they hold their face: friendly, sure of themselves, or not having it. */
type Mood = 'warm' | 'smug' | 'stern';

const hash = (text: string) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
const both = (draw: (side: -1 | 1) => void) => ([-1, 1] as const).forEach(draw);

function clothes(s: Sheet, look: Look, k: Colours): void {
  const { outer, top, skin } = k;
  const torso = s.part(svg(`M${M - 13} 91 Q${M - 40} 95 ${M - 47} 108 Q${M - 51} 118 ${M - 52} 130 H${M + 52} Q${M + 51} 118 ${M + 47} 108 Q${M + 40} 95 ${M + 13} 91Z`), outer.base); // prettier-ignore
  s.fill(svg(`M${M + 20} 90 Q${M + 32} 108 ${M + 26} 130 H${M + 56} V90Z`), outer.dark, torso);
  s.fill(
    svg(`M${M - 43} 106 Q${M - 34} 98 ${M - 20} 96 Q${M - 34} 102 ${M - 41} 112Z`),
    outer.light,
    torso,
  );
  // Where the sleeves start.
  s.fill(svg(`M${M - 34} 112 Q${M - 31} 120 ${M - 33} 130 H${M - 35} Q${M - 33.4} 120 ${M - 36} 112Z`), outer.deep, torso); // prettier-ignore
  s.fill(svg(`M${M + 34} 112 Q${M + 31} 120 ${M + 33} 130 H${M + 35} Q${M + 33.4} 120 ${M + 36} 112Z`), outer.deep, torso); // prettier-ignore

  const neck = s.part(svg(`M${M - 10} 72 H${M + 10} V93 Q${M} 101 ${M - 10} 93Z`), skin.base);
  s.fill(svg(`M${M - 12} 76 Q${M} 96 ${M + 12} 82 V104 H${M + 3} Q${M - 4} 92 ${M - 12} 86Z`), skin.dark, neck); // prettier-ignore

  if (look.outer !== 'none') {
    const wide = look.outer === 'open' ? 21 : 13;
    const shirt = s.part(
      svg(`M${M - 12} 92 Q${M} 104 ${M + 12} 92 L${M + wide} 130 H${M - wide}Z`),
      top.base,
    );
    s.fill(svg(`M${M + 5} 94 L${M + 9} 130 H${M + 26} V92Z`), top.dark, shirt);
  }
  if (look.neck === 'v') {
    const skinV = s.part(poly([M - 11, 91], [M + 11, 91], [M, 114]), skin.base);
    s.fill(poly([M + 1, 88], [M + 14, 88], [M, 116]), skin.dark, skinV);
  }
  if (look.neck === 'crew') {
    s.part(
      svg(`M${M - 13} 89 Q${M} 103 ${M + 13} 89 L${M + 15} 93 Q${M} 109 ${M - 15} 93Z`),
      top.dark,
    );
  }
  if (look.neck === 'turtle') {
    const roll = s.part(svg(`M${M - 13} 84 Q${M} 91 ${M + 13} 84 L${M + 15} 97 Q${M} 105 ${M - 15} 97Z`), top.base); // prettier-ignore
    s.fill(box(M + 4, 82, 14, 24), top.dark, roll);
    s.fill(
      svg(`M${M - 12} 88 Q${M} 95 ${M + 13} 88 V89.4 Q${M} 96.4 ${M - 12} 89.4Z`),
      top.deep,
      roll,
    );
  }
  if (look.outer !== 'none') {
    if (look.outer === 'jacket' && look.neck === 'collar') {
      const tie = s.part(poly([M - 4, 100], [M + 4, 100], [M + 3, 106], [M + 7, 130], [M - 7, 130], [M - 3, 106]), '#b83048'); // prettier-ignore
      s.fill(poly([M + 1, 98], [M + 8, 98], [M + 9, 130], [M + 2, 130]), '#84203c', tie);
      s.fill(box(M - 5, 105.4, 10, 1.2), '#641830', tie);
    }
    both((side) => {
      const at = look.outer === 'open' ? 19 : 9;
      const lapel = s.part(svg(`M${M + side * 12} 90 L${M + side * 27} 97 L${M + side * 23} 107 L${M + side * 27} 109 L${M + side * at} 130 H${M + side * (at - 4)} Z`), side < 0 ? outer.light : outer.base); // prettier-ignore
      if (side > 0) s.fill(svg(`M${M + 20} 88 H${M + 40} V130 H${M + 14}Z`), outer.dark, lapel);
    });
  }
  if (look.neck === 'collar') {
    const cloth = look.outer === 'none' ? top.light : mix(look.top, '#ffffff', 0.6);
    both((side) => s.part(poly([M, 100], [M + side * 11, 87], [M + side * 19, 95], [M + side * 11, 107]), side < 0 ? cloth : mix(cloth, '#2c2058', 0.16))); // prettier-ignore
    if (look.outer === 'none') {
      s.fill(box(M - 0.5, 104, 1, 26), top.deep);
      for (const y of [109, 120]) s.fill(oval(M + 3, y, 1.4, 1.4), top.light);
    }
  }
  if (look.neck === 'hood') {
    const hood = s.part(svg(`M${M - 13} 86 Q${M - 27} 88 ${M - 25} 97 Q${M - 14} 109 ${M} 110 Q${M + 14} 109 ${M + 25} 97 Q${M + 27} 88 ${M + 13} 86 Q${M + 10} 101 ${M} 101 Q${M - 10} 101 ${M - 13} 86Z`), top.base); // prettier-ignore
    s.fill(svg(`M${M + 4} 86 H${M + 30} V112 H${M + 4}Z`), top.dark, hood);
    s.fill(
      svg(`M${M - 24} 94 Q${M - 22} 89 ${M - 15} 89 Q${M - 20} 92 ${M - 21} 97Z`),
      top.light,
      hood,
    );
    both((side) => {
      s.fill(box(M + side * 8 - 1, 107, 2, 14, 1), '#f4f0e8');
      s.fill(box(M + side * 8 - 1.4, 119, 2.8, 4, 1), '#c8c0d0');
    });
  }
}

function face(s: Sheet, look: Look, k: Colours, mood: Mood, eye: string): Mask {
  const { skin } = k;
  both((side) => {
    const ear = s.part(
      oval(M + side * 23, 57, 4.6, 7.4, side * -0.15),
      side < 0 ? skin.base : skin.dark,
    );
    s.fill(oval(M + side * 23, 57.6, 2.2, 4.4), side < 0 ? skin.dark : skin.deep, ear);
  });
  const head = s.part(svg(`M${M - 23} 44 C${M - 24} 12 ${M + 24} 12 ${M + 23} 44 L${M + 22} 60 Q${M + 20} 73 ${M + 9} 81.6 Q${M} 87 ${M - 9} 81.6 Q${M - 20} 73 ${M - 22} 60Z`), skin.base); // prettier-ignore
  s.fill(svg(`M${M + 15} 24 Q${M + 21} 52 ${M + 13} 68 Q${M + 7} 79 ${M - 4} 84 V92 H${M + 30} V24Z`), skin.dark, head); // prettier-ignore
  s.fill(oval(M - 13, 65, 5, 2.6), mix(look.skin, '#f05848', 0.26), head);
  s.fill(oval(M + 13, 65, 4.4, 2.4), mix(look.skin, '#d84050', 0.34), head);

  if (look.faceHair !== 'none') beard(s, look, k, head);

  // Nose and mouth.
  s.fill(
    svg(`M${M + 1} 57 L${M + 4} 65.6 Q${M + 1} 67.6 ${M - 2} 66 Q${M + 1.4} 65 ${M + 1} 57Z`),
    skin.dark,
    head,
  );
  s.fill(
    svg(`M${M - 2} 65.6 Q${M + 1} 68 ${M + 4} 65.6 V66.8 Q${M + 1} 69 ${M - 2} 66.8Z`),
    skin.deep,
    head,
  );
  const lip = mix(look.skin, '#641430', 0.72);
  if (mood === 'warm') {
    const smile = s.part(svg(`M${M - 8} 72 Q${M} 74 ${M + 8} 72 Q${M + 6} 79.4 ${M} 79.6 Q${M - 6} 79.4 ${M - 8} 72Z`), '#842840', lip); // prettier-ignore
    s.fill(box(M - 9, 71, 18, 3.8), '#ffffff', smile);
  } else if (mood === 'smug') {
    s.fill(
      svg(`M${M - 6} 75 Q${M + 2} 77 ${M + 8} 71.6 L${M + 9.6} 72.4 Q${M + 3} 79.4 ${M - 6} 76.8Z`),
      lip,
    );
  } else
    s.fill(
      svg(`M${M - 6} 75.6 Q${M} 73.6 ${M + 6} 75.6 L${M + 6} 77.2 Q${M} 75.4 ${M - 6} 77.2Z`),
      lip,
    );

  if (look.eyes === 'shades') {
    both((side) => {
      const lens = s.part(svg(`M${M + side * 2.6} 50 H${M + side * 20} Q${M + side * 21} 62 ${M + side * 12} 62.4 Q${M + side * 4} 62 ${M + side * 2.6} 50Z`), '#1a1428', INK); // prettier-ignore
      s.fill(poly([M + side * 11 - 6, 50], [M + side * 11 - 1, 50], [M + side * 11 - 6, 62], [M + side * 11 - 11, 62]), '#4c5890', lens); // prettier-ignore
      s.fill(poly([M + side * 11 + 2, 50], [M + side * 11 + 4, 50], [M + side * 11 - 1, 62], [M + side * 11 - 3, 62]), '#4c5890', lens); // prettier-ignore
    });
    s.fill(box(M - 24, 49, 48, 2.6), INK);
  } else {
    const lid = mood === 'smug' ? 2.4 : 0;
    const tall = look.eyes === 'round' ? 7 : 5.8;
    both((side) => {
      const x = M + side * 10.6;
      const white = s.fill(svg(`M${x - 6.4} 57 Q${x - 4} ${56 - tall} ${x} ${56 - tall} Q${x + 4} ${56 - tall} ${x + 6.4} 57 Q${x + 3} ${57 + tall * 0.72} ${x} ${57 + tall * 0.72} Q${x - 3} ${57 + tall * 0.72} ${x - 6.4} 57Z`), '#ffffff', head); // prettier-ignore
      s.fill(box(x - 8, 48, 16, 5), '#c4c4e0', white);
      s.fill(oval(x + 0.4, 56.6, 3.8, 4.8), mix(eye, INK, 0.35), white);
      s.fill(oval(x + 0.4, 58.4, 3, 2.6), mix(eye, '#ffffff', 0.18), white);
      s.fill(oval(x + 0.4, 56.4, 1.8, 2.4), '#120c1c', white);
      s.fill(box(x - 2.6, 53, 2.6, 2.6), '#ffffff', white);
      if (lid) s.fill(box(x - 8, 46, 16, 8), skin.dark, white);
      // The top lid, thicker at the outside.
      const y = 56 - tall + lid;
      s.fill(svg(`M${x - 7} 57.4 Q${x - 5} ${y - 0.6} ${x} ${y - 1} Q${x + 5} ${y - 0.6} ${x + 7} 57.4 Q${x + 4} ${y + 1.6} ${x} ${y + 1.2} Q${x - 4} ${y + 1.6} ${x - 7} 57.4Z`), INK); // prettier-ignore
      s.fill(poly([x + side * 5, 53.6], [x + side * 8.4, 53], [x + side * 6.6, 57.4]), INK);
    });
  }
  // Eyebrows do most of the acting.
  const brow =
    look.hair === 'bald' && look.faceHair === 'none' ? skin.deep : mix(k.hair.deep, INK, 0.25);
  both((side) => {
    const x = M + side * 10.6;
    const [inner, outer] = mood === 'stern' ? [47, 43.6] : mood === 'smug' && side > 0 ? [43.4, 40.6] : [44.6, 44.4]; // prettier-ignore
    s.fill(svg(`M${x - side * 7} ${inner - 1.6} Q${x} ${Math.min(inner, outer) - 3.4} ${x + side * 8} ${outer + 1} Q${x} ${Math.min(inner, outer) - 0.4} ${x - side * 7} ${inner + 1.6}Z`), brow); // prettier-ignore
  });
  return head;
}

function beard(s: Sheet, look: Look, k: Colours, head: Mask): void {
  const stubble = look.faceHair === 'stubble';
  const base = stubble ? mix(look.skin, look.hairColour, 0.26) : k.hair.base;
  const dark = stubble ? mix(base, '#5c2040', 0.22) : k.hair.dark;
  if (look.faceHair === 'bigbeard') {
    const big = s.part(svg(`M${M - 22} 60 Q${M - 26} 86 ${M - 14} 98 Q${M - 6} 107 ${M} 104 Q${M + 6} 107 ${M + 14} 98 Q${M + 26} 86 ${M + 22} 60Z`), base); // prettier-ignore
    s.fill(svg(`M${M + 12} 60 Q${M + 14} 90 ${M + 2} 108 H${M + 30} V60Z`), dark, big);
    for (const x of [-12, -5, 3]) s.fill(svg(`M${M + x} 86 Q${M + x - 1} 94 ${M + x + 2} 100 Q${M + x + 1} 93 ${M + x + 1.6} 86Z`), dark, big); // prettier-ignore
  }
  const mask = s.fill(svg(`M${M - 26} 48 L${M - 20.6} 50 Q${M - 19} 64 ${M - 10} 69 Q${M} 65.6 ${M + 10} 69 Q${M + 19} 64 ${M + 20.6} 50 L${M + 26} 48 V90 H${M - 26}Z`), base, head); // prettier-ignore
  s.fill(svg(`M${M + 17} 48 Q${M + 17} 72 ${M} 86 V94 H${M + 28} V48Z`), dark, mask);
  if (!stubble)
    s.fill(
      svg(`M${M - 17} 66 Q${M - 13} 75 ${M - 8} 79 Q${M - 14} 77 ${M - 18} 69Z`),
      k.hair.light,
      mask,
    );
}

type Style = { fringe: string; lines?: string[] };
const FRINGE: Partial<Record<Look['hair'], Style>> = {
  short: {
    fringe: `L${M + 21} 48 L${M + 19} 36 L${M + 13} 42 L${M + 11} 33 L${M + 3} 42 L${M - 1} 32 L${M - 8} 42 L${M - 12} 34 L${M - 19} 42 L${M - 21} 48`,
    lines: [`M${M + 3} 24 Q${M + 8} 28 ${M + 10} 34`, `M${M - 6} 22 Q${M - 4} 28 ${M - 1} 32`, `M${M - 16} 26 Q${M - 14} 30 ${M - 12} 34`], // prettier-ignore
  },
  swept: {
    fringe: `L${M + 21} 50 L${M + 20} 36 Q${M + 8} 36 ${M - 2} 25 Q${M - 6} 38 ${M - 19} 41 L${M - 21} 52`,
    lines: [`M${M - 2} 25 Q${M + 8} 24 ${M + 18} 32`, `M${M - 3} 21 Q${M + 8} 17 ${M + 19} 27`, `M${M - 5} 22 Q${M - 12} 28 ${M - 19} 32`], // prettier-ignore
  },
  long: {
    fringe: `L${M + 21} 50 Q${M + 20} 34 ${M + 3} 24 Q${M - 5} 38 ${M - 19} 41 L${M - 21} 51`,
    lines: [`M${M + 3} 24 Q${M + 16} 26 ${M + 22} 40`, `M${M + 1} 20 Q${M - 10} 24 ${M - 20} 34`, `M${M + 2} 24 Q${M - 6} 30 ${M - 16} 36`], // prettier-ignore
  },
  quiff: { fringe: `L${M + 21.6} 46 L${M + 20} 32 Q${M} 25 ${M - 20} 32 L${M - 21.6} 46` },
  slick: {
    fringe: `L${M + 21.6} 46 L${M + 20} 31 Q${M} 18 ${M - 20} 31 L${M - 21.6} 46`,
    lines: [`M${M - 12} 25 Q${M - 10} 17 ${M - 6} 13`, `M${M - 3} 22 Q${M - 2} 16 ${M} 11`, `M${M + 6} 22 Q${M + 6} 16 ${M + 6} 12`, `M${M + 14} 26 Q${M + 14} 20 ${M + 12} 15`], // prettier-ignore
  },
  buzz: { fringe: `L${M + 22.4} 42 L${M + 20.6} 31 Q${M} 23 ${M - 20.6} 31 L${M - 22.4} 42` },
};

/** A thin tapering strand along a curve. */
const strand = (d: string) => {
  const [, x0, y0, cx, cy, x1, y1] = d.match(/M(\S+) (\S+) Q(\S+) (\S+) (\S+) (\S+)/)!.map(Number);
  return svg(`M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1} Q${cx + 0.4} ${cy + 1.6} ${x0} ${y0 + 1.4}Z`);
};

function hair(s: Sheet, look: Look, k: Colours, head: Mask): void {
  const h = k.hair;
  if (look.hair === 'bald') {
    s.fill(
      svg(`M${M - 16} 32 Q${M - 13} 22 ${M - 3} 20 Q${M - 10} 25 ${M - 12} 34Z`),
      k.skin.light,
      head,
    );
    return;
  }
  if (look.hair === 'curly') {
    const curls: [x: number, y: number, r: number][] = [
      [-25, 56, 7],
      [25, 56, 7],
      [-28, 44, 8.6],
      [28, 44, 8.6],
      [-26, 31, 9.4],
      [26, 31, 9.4],
      [-18, 20, 9.8],
      [18, 20, 9.8],
      [-7, 13.6, 10],
      [7, 13.6, 10],
      [-15, 32, 7.4],
      [-5, 29, 8],
      [6, 29, 8],
      [16, 32, 7.4],
      [0, 20, 9], // prettier-ignore
    ];
    const all = s.part((p) => {
      for (const [x, y, r] of curls) {
        p.moveTo(M + x + r, y);
        p.arc(M + x, y, r, 0, Math.PI * 2);
      }
    }, h.base);
    s.fill(svg(`M${M + 16} 0 Q${M + 24} 30 ${M + 16} 64 H${M + 44} V0Z`), h.dark, all);
    for (const [x, y, r] of curls) {
      s.fill(svg(`M${M + x - r} ${y + 1} Q${M + x} ${y + r + 4} ${M + x + r} ${y} Q${M + x} ${y + r + 0.6} ${M + x - r} ${y + 1}Z`), h.deep, all); // prettier-ignore
      if (x < 16) s.fill(svg(`M${M + x - r * 0.65} ${y - r * 0.1} Q${M + x - r * 0.4} ${y - r * 0.8} ${M + x + r * 0.3} ${y - r * 0.7} Q${M + x - r * 0.2} ${y - r * 0.5} ${M + x - r * 0.65} ${y - r * 0.1}Z`), h.light, all); // prettier-ignore
    }
    return;
  }
  const { fringe, lines = [] } = FRINGE[look.hair]!;
  const [wide, top] = look.hair === 'buzz' ? [24, 9] : look.hair === 'slick' ? [25, 5] : [26, 4];
  // The fringe throws a shadow on the face.
  if (['short', 'swept', 'long'].includes(look.hair)) {
    s.fill(svg(`M${M - 25} 47 V30 H${M + 25} V47 ${fringe.replace(/(\d+(?:\.\d+)?)(?= [LQ]|$)/g, (y) => String(+y + 4))}Z`), k.skin.dark, head); // prettier-ignore
  }
  const cap = s.part(svg(`M${M - wide} 50 C${M - wide - 5} ${top} ${M + wide + 5} ${top} ${M + wide} 50 ${fringe}Z`), h.base); // prettier-ignore
  s.fill(svg(`M${M + 11} 8 Q${M + 23} 24 ${M + 18} 52 H${M + 34} V8Z`), h.dark, cap);
  if (look.hair !== 'buzz') {
    s.fill(svg(`M${M - 21} 30 Q${M - 12} 17 ${M + 6} 18 L${M + 4} 20 L${M + 7} 22 Q${M - 4} 21 ${M - 10} 26 L${M - 13} 25 L${M - 19} 33Z`), h.light, cap); // prettier-ignore
  } else
    s.fill(svg(`M${M - 18} 26 Q${M - 11} 17 ${M} 17 Q${M - 10} 21 ${M - 15} 29Z`), h.light, cap);
  for (const line of lines) s.fill(strand(line), h.deep, cap);
  if (look.hair === 'quiff') {
    const wave = s.part(svg(`M${M - 21} 32 Q${M - 28} 9 ${M - 6} 6 Q${M + 26} 0 ${M + 24} 28 Q${M + 14} 19 ${M + 1} 27 Q${M - 10} 34 ${M - 21} 32Z`), h.base); // prettier-ignore
    s.fill(
      svg(`M${M - 22} 33 Q${M - 6} 30 ${M + 4} 21 Q${M + 14} 14 ${M + 25} 28 V36 H${M - 22}Z`),
      h.dark,
      wave,
    );
    s.fill(svg(`M${M - 18} 20 Q${M - 12} 10 ${M + 7} 9 L${M + 5} 11 L${M + 9} 13 Q${M - 6} 13 ${M - 15} 25Z`), h.light, wave); // prettier-ignore
    for (const l of [`M${M - 16} 28 Q${M - 4} 24 ${M + 6} 16`, `M${M - 2} 24 Q${M + 8} 16 ${M + 18} 17`]) s.fill(strand(l), h.deep, wave); // prettier-ignore
  }
  if (look.hair === 'long') {
    both((side) => {
      const lock = s.part(svg(`M${M + side * 25.6} 40 Q${M + side * 31} 70 ${M + side * 29} 92 Q${M + side * 28} 104 ${M + side * 21} 109 Q${M + side * 23} 100 ${M + side * 20} 96 Q${M + side * 24} 72 ${M + side * 21} 44Z`), side < 0 ? h.base : h.dark); // prettier-ignore
      s.fill(
        strand(`M${M + side * 24} 52 Q${M + side * 27.4} 78 ${M + side * 24.4} 100`),
        h.deep,
        lock,
      );
      if (side < 0) s.fill(svg(`M${M - 27} 56 Q${M - 29.4} 70 ${M - 28} 82 L${M - 26.6} 74 L${M - 25.6} 80 Q${M - 26.6} 66 ${M - 25.4} 56Z`), h.light, lock); // prettier-ignore
    });
  }
}

function hat(s: Sheet, look: Look, k: Colours): void {
  const h = k.hat;
  if (look.hat === 'none') return;
  const low = look.hat === 'trilby' ? 32 : 37;
  const crown = s.part(svg(`M${M - 26.6} ${low} C${M - 31} ${look.hat === 'trilby' ? -6 : 2} ${M + 31} ${look.hat === 'trilby' ? -6 : 2} ${M + 26.6} ${low}Z`), h.base); // prettier-ignore
  s.fill(svg(`M${M + 11} 0 Q${M + 21} 20 ${M + 15} 44 H${M + 34} V0Z`), h.dark, crown);
  s.fill(svg(`M${M - 20} 24 Q${M - 11} 12 ${M + 3} 13 Q${M - 9} 17 ${M - 16} 28Z`), h.light, crown);
  if (look.hat === 'beanie') {
    const band = s.part(box(M - 28, 28, 56, 12, 4), h.dark);
    for (let x = -24; x < 28; x += 6) s.fill(box(M + x, 28, 1.4, 12), h.deep, band);
    s.fill(box(M - 25, 29.6, 20, 1.6, 1), h.base, band);
    const bobble = s.part(oval(M, 9, 7.6, 7), h.light);
    s.fill(svg(`M${M + 2} 2 Q${M + 5} 11 ${M - 5} 15 H${M + 12} V2Z`), h.base, bobble);
  }
  if (look.hat === 'cap') {
    s.fill(strand(`M${M - 1} 10 Q${M - 3} 22 ${M - 2} 32`), h.deep, crown);
    const peak = s.part(svg(`M${M - 26} 35 Q${M} 24 ${M + 26} 35 Q${M + 28} 43 ${M + 20} 43 Q${M} 36 ${M - 20} 43 Q${M - 28} 43 ${M - 26} 35Z`), h.dark); // prettier-ignore
    s.fill(
      svg(`M${M - 22} 35 Q${M - 6} 29 ${M + 8} 30 Q${M - 8} 32 ${M - 21} 37.4Z`),
      h.base,
      peak,
    );
    s.fill(oval(M, 9.6, 2.6, 1.6), h.light);
  }
  if (look.hat === 'trilby') {
    s.fill(svg(`M${M - 8} 5 Q${M} 14 ${M + 10} 5 Q${M + 2} 18 ${M - 8} 5Z`), h.deep, crown);
    s.part(
      svg(`M${M - 27.4} 24 Q${M} 30 ${M + 27.4} 24 L${M + 27.4} 33 Q${M} 38 ${M - 27.4} 33Z`),
      h.deep,
    );
    const brim = s.part(svg(`M${M - 42} 34 Q${M - 20} 31 ${M} 33 Q${M + 20} 31 ${M + 42} 34 Q${M + 28} 43 ${M} 42 Q${M - 28} 43 ${M - 42} 34Z`), h.base); // prettier-ignore
    s.fill(svg(`M${M - 42} 36 Q${M} 42 ${M + 42} 35 V46 H${M - 42}Z`), h.dark, brim);
  }
}

function glasses(s: Sheet): void {
  both((side) => {
    const x = M + side * 11;
    const rim = s.mask(box(x - 9.4, 48, 18.8, 16, 5));
    const hole = s.mask(box(x - 7.4, 50, 14.8, 12, 3.6));
    s.paint(
      rim.map((v, i) => (v && !hole[i] ? 1 : 0)),
      INK,
    );
    s.fill(poly([x - 6, 50], [x - 4, 50], [x - 7.4, 55], [x - 7.4, 52]), '#ffffff', hole);
  });
  s.fill(svg(`M${M - 2} 54 Q${M} 51 ${M + 2} 54 V56 Q${M} 53 ${M - 2} 56Z`), INK);
}

const busts = new Map<string, HTMLCanvasElement>();

export function bustOf(look: Look): HTMLCanvasElement {
  const key = JSON.stringify(look);
  const made = busts.get(key);
  if (made) return made;
  const n = hash(key);
  const mood: Mood = (['warm', 'smug', 'warm', 'stern'] as const)[n % 4];
  const k = coloursOf(look);
  const s = new Sheet(BUST, BUST);
  if (look.hair === 'long') {
    const back = s.part(svg(`M${M - 25} 36 Q${M - 33} 80 ${M - 27} 112 H${M + 27} Q${M + 33} 80 ${M + 25} 36Z`), k.hair.deep); // prettier-ignore
    s.fill(box(M - 28, 60, 12, 50), k.hair.dark, back);
  }
  clothes(s, look, k);
  const head = face(s, look, k, mood, EYES[(n >>> 3) % EYES.length]);
  hair(s, look, k, head);
  if (look.eyes === 'glasses') glasses(s);
  hat(s, look, k);
  const el = s.done();
  busts.set(key, el);
  return el;
}
