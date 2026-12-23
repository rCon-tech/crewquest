import type { Look } from '@crewquest/pack-schema';
import { mix } from '../stage/pixels';
import { Hair } from './hair';
import { box, INK, oval, placed, Sheet, shades, type Mask } from './ink';
import { buildOf, coloursOf, eyesOf, type Build, type Colours } from './people';

/** Somebody from the chest up, for when they talk and just before a battle. */

/** The picture is drawn in units of a 128 square, with this many pixels to each. */
const FINE = 1.75;
const UNITS = 128;
export const BUST = UNITS * FINE;
const M = UNITS / 2;
/** How they hold their face: friendly, sure of themselves, or not having it. */
export type Mood = 'warm' | 'smug' | 'stern';

const hash = (text: string) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
const both = (draw: (side: -1 | 1) => void) => ([-1, 1] as const).forEach(draw);
/** A shape drawn round the middle of the picture. */
const at = (d: string, side: -1 | 1 = 1) => placed(d, M, side);

/** Half-widths, and how the features sit. */
type Shape = {
  neck: number;
  shoulder: number;
  /** How high the shoulders are where they meet the arms. */
  slope: number;
  jaw: number;
  chin: number;
  eye: { wide: number; tall: number };
  brow: number;
};
const SHAPES: Record<Build, Shape> = {
  soft: { neck: 7.8, shoulder: 39, slope: 109, jaw: 14.4, chin: 3.6, eye: { wide: 7.6, tall: 7.8 }, brow: 1.5 }, // prettier-ignore
  even: { neck: 9.4, shoulder: 44, slope: 107, jaw: 16.4, chin: 5.4, eye: { wide: 7.3, tall: 7 }, brow: 2.1 }, // prettier-ignore
  broad: { neck: 12.4, shoulder: 52, slope: 104, jaw: 19, chin: 8.4, eye: { wide: 6.9, tall: 6 }, brow: 3 }, // prettier-ignore
};

function clothes(s: Sheet, look: Look, k: Colours, b: Shape): void {
  const { outer, top, skin } = k;
  const { neck: n, shoulder: w, slope } = b;
  const torso = s.form(at(`M${-n - 3} 89 C${-n - 8} 95 ${-w + 12} 95 ${-w + 2} ${slope - 1} C${-w - 3} ${slope + 6} ${-w - 4} 121 ${-w - 5} 134 H${w + 5} C${w + 4} 121 ${w + 3} ${slope + 6} ${w - 2} ${slope - 1} C${w - 12} 95 ${n + 8} 95 ${n + 3} 89Z`), outer.ramp, 11); // prettier-ignore
  // Sleeve seams, and the creases where the arms hang.
  both((side) => {
    s.tint(at(`M${w - 13} 107 Q${w - 9} 118 ${w - 11} 134 H${w - 13} Q${w - 11} 118 ${w - 14.4} 108Z`, side), outer.deep, 0.75, torso); // prettier-ignore
    s.tint(at(`M${w - 14} 111 Q${w - 20} 115 ${w - 25} 114 Q${w - 20} 118 ${w - 13} 115Z`, side), outer.deep, 0.5, torso); // prettier-ignore
    s.tint(at(`M${w - 8} 113 Q${w - 4} 118 ${w} 118 Q${w - 5} 121 ${w - 9} 118Z`, side), outer.deep, 0.45, torso); // prettier-ignore
  });

  const deep = look.neck === 'v' ? 'L0 117 L' : look.neck === 'collar' || look.neck === 'hood' ? 'Q0 112' : 'Q0 101'; // prettier-ignore
  const neck = s.form(at(`M${-n} 70 V88 Q${-n - 1} 92 ${-n - 2.4} 93 ${deep} ${n + 2.4} 93 Q${n + 1} 92 ${n} 88 V70Z`), skin.ramp, 5); // prettier-ignore
  // The head's shadow, then the collarbones.
  s.tint(at(`M${-n - 1} 70 V84 Q0 97 ${n + 5} 90 V70Z`), skin.deep, 0.5, neck);
  s.tint(at('M-9 98.6 Q-4 99 -1.4 101.6 Q-5 100.6 -9 100Z'), skin.dark, 0.6, neck);
  s.tint(at('M9 98.6 Q4 99 1.4 101.6 Q5 100.6 9 100Z'), skin.dark, 0.6, neck);

  if (look.outer !== 'none') {
    const wide = look.outer === 'open' ? 21 : 13;
    const shirt = s.form(at(`M${-n - 3} 91 Q0 ${look.neck === 'v' ? 122 : 108} ${n + 3} 91 L${wide} 134 H${-wide}Z`), top.ramp, 7); // prettier-ignore
    s.tint(at(`M${n - 2} 92 L${wide - 5} 134 H${wide + 4} L${n + 6} 90Z`), top.deep, 0.42, shirt);
    s.tint(at('M-4 116 Q-2 124 -5 134 H-7 Q-4 124 -5.4 116Z'), top.deep, 0.4, shirt);
  }
  if (look.neck === 'crew' || look.neck === 'v') {
    const low = look.neck === 'v' ? 118 : 102;
    const curve = (d: number) => (look.neck === 'v' ? `L0 ${low + d}` : `Q0 ${low + d + 4}`);
    s.form(at(`M${-n - 1.4} 89 ${curve(-2)} ${look.neck === 'v' ? 'L' : ''}${n + 1.4} 89 L${n + 5} 91.6 ${curve(3)} ${look.neck === 'v' ? 'L' : ''}${-n - 5} 91.6Z`), top.ramp, 2); // prettier-ignore
  }
  if (look.neck === 'turtle') {
    const roll = s.form(at(`M${-n - 1.6} 82 Q0 90 ${n + 1.6} 82 L${n + 4} 97 Q0 107 ${-n - 4} 97Z`), top.ramp, 5); // prettier-ignore
    for (let x = -n; x <= n; x += 3) s.tint(box(M + x - 0.4, 84, 0.9, 22), top.deep, 0.35, roll);
    s.tint(at(`M${-n - 3} 87.6 Q0 95.6 ${n + 3} 87.6 V89.2 Q0 97.2 ${-n - 3} 89.2Z`), top.deep, 0.6, roll); // prettier-ignore
  }
  if (look.outer !== 'none') {
    if (look.outer === 'jacket' && look.neck === 'collar') {
      const tie = shades('#c03850');
      s.form(at('M-3 105 H3 L6.4 134 H-6.4Z'), tie.ramp, 3);
      s.form(at('M-4.4 99.6 H4.4 L3 106.6 H-3Z'), tie.ramp, 2.4);
    }
    both((side) => {
      const edge = look.outer === 'open' ? 19 : 9;
      if (look.outer === 'open') {
        // A shirt collar and a row of poppers.
        s.form(at(`M${n + 2} 87 Q${n + 9} 89 ${n + 14} 95 L${n + 12} 107 L${n + 1.4} 97Z`, side), outer.ramp, 3); // prettier-ignore
        s.tint(at(`M${edge + 2.4} 108 L${edge + 3.4} 134 H${edge + 2.4} L${edge + 1.2} 108Z`, side), outer.deep, 0.7, torso); // prettier-ignore
        for (const y of [111, 122]) s.fill(oval(M + side * (edge - 0.6), y, 1.3, 1.3), '#f0d890', torso); // prettier-ignore
      } else {
        const lapel = s.form(at(`M${n} 88 L${n + 13} 95 L${n + 11} 105 L${n + 15} 107.4 L${edge + 0.6} 134 H${edge - 4}Z`, side), outer.ramp, 3); // prettier-ignore
        if (side > 0) s.tint(at('M0 84 H60 V134 H0Z'), outer.deep, 0.22, lapel);
      }
    });
  }
  if (look.neck === 'collar') {
    const cloth = shades(look.outer === 'none' ? mix(look.top, '#ffffff', 0.16) : mix(look.top, '#ffffff', 0.72)); // prettier-ignore
    both((side) => s.form(at(`M0 101 L${n + 0.6} 85.6 Q${n + 7} 88 ${n + 9.4} 94 L${n + 1} 109Z`, side), cloth.ramp, 3)); // prettier-ignore
    if (look.outer === 'none') {
      s.tint(at('M-3.6 108 V134 H-4.4 V108Z M3.6 108 V134 H4.4 V108Z'), top.deep, 0.6, torso);
      for (const y of [111, 121]) s.form(oval(M, y, 1.6, 1.6), cloth.ramp, 1.4);
    }
  }
  if (look.neck === 'hood') {
    const hood = s.form(at(`M${-n - 1} 84 C${-n - 15} 85 ${-n - 19} 94 ${-n - 13} 101 C${-n - 6} 109 -5 113 0 113.6 C5 113 ${n + 6} 109 ${n + 13} 101 C${n + 19} 94 ${n + 15} 85 ${n + 1} 84 C${n + 3} 94 6 102.6 0 103 C-6 102.6 ${-n - 3} 94 ${-n - 1} 84Z`), top.ramp, 7); // prettier-ignore
    // The lining, then folds in the cloth.
    s.tint(at(`M${-n - 1} 84 C${-n - 3} 94 -6 102.6 0 103 C6 102.6 ${n + 3} 94 ${n + 1} 84 L${n + 4} 84.4 C${n + 6} 95 7 105 0 105.6 C-7 105 ${-n - 6} 95 ${-n - 4} 84.4Z`), top.deep, 0.62, hood); // prettier-ignore
    both((side) => {
      s.tint(at(`M${n + 11} 89 Q${n + 9} 99 ${n - 1} 105.6 Q${n + 7} 98 ${n + 8.6} 89Z`, side), top.deep, 0.4, hood); // prettier-ignore
      const cord = shades('#f0ece8');
      s.fill(oval(M + side * 7.4, 107.4, 1.6, 1.6), '#c8b070');
      s.form(box(M + side * 7.6 - 1.1, 108, 2.2, side < 0 ? 15 : 12, 1), cord.ramp, 1);
      s.form(box(M + side * 7.6 - 1.5, side < 0 ? 121 : 118, 3, 4.4, 1), shades('#a8a0b8').ramp, 1);
    });
  }
}

function eyes(s: Sheet, look: Look, k: Colours, b: Shape, mood: Mood, face: Mask): void {
  const { skin } = k;
  const { wide: w } = b.eye;
  const t = b.eye.tall + (look.eyes === 'round' ? 0.9 : 0);
  const soft = b === SHAPES.soft;
  const eye = eyesOf(look);
  const lid = mood === 'warm' ? 0 : t * 0.36;
  both((side) => {
    const x = M + side * 10.9;
    const y = 57.6;
    const put = (d: string) => (p: Path2D) => p.addPath(new Path2D(d), new DOMMatrix([side, 0, 0, 1, x, y])); // prettier-ignore
    // The socket's shade, so the eye sits in the face.
    s.tint(oval(x, y - 1, w + 1.6, t + 1.6), skin.dark, 0.11, face);
    const white = s.fill(put(`M${-w} 1.8 C${-w + 1.4} ${-t} ${w - 3} ${-t - 0.8} ${w} -0.4 C${w - 1.6} ${t * 0.86} ${-w + 3} ${t * 0.9} ${-w} 1.8Z`), '#fffaf6', face); // prettier-ignore
    const iris = s.fill(oval(x - side * 0.3, y - 0.3, 4.5, t * 0.86), eye.base, white);
    s.fill(oval(x - side * 0.3, y + t * 0.42, 3.4, t * 0.36), eye.light, iris);
    s.fill(oval(x - side * 0.3, y + t * 0.56, 2, t * 0.18), eye.bright, iris);
    s.fill(box(x - 6, y - t - 1, 12, t * 0.72), eye.deep, iris);
    s.fill(oval(x - side * 0.3, y - 0.2, 2, 2.7), '#140c20', iris);
    s.tint(box(x - 9, y - t - 2, 18, lid + 3.4), '#40306c', 0.3, white);
    if (lid) s.fill(box(x - 9, y - t - 2, 18, lid + 2), skin.mid, white);
    s.fill(oval(x - 1.7, y - t * 0.36 + lid * 0.7, 1.5, 1.7), '#ffffff', white);
    s.fill(oval(x + 1.9, y + t * 0.38, 0.8, 0.8), '#ffffff', white);
    // The top lid and lashes, and a light line below.
    const thick = soft ? 2.6 : 1.9;
    const flick = soft ? 2.6 : 0.8;
    s.fill(put(`M${-w - 0.7} 2.4 C${-w + 1} ${-t - 0.6 + lid} ${w - 3.4} ${-t - thick + 0.2 + lid} ${w + flick} ${-2.6 + lid * 0.5 - flick * 0.5} Q${w + 0.6} -1 ${w + 0.6} 1.4 C${w - 2.4} ${-t + 1.5 + lid} ${-w + 2.4} ${-t + 1.3 + lid} ${-w - 0.7} 2.4Z`), '#1c1428'); // prettier-ignore
    s.tint(put(`M${-w + 3} ${t * 0.72} Q1 ${t * 1.02} ${w - 0.4} ${t * 0.3} Q1 ${t * 0.84} ${-w + 3} ${t * 0.72}Z`), skin.deep, 0.8); // prettier-ignore
  });
}

function shades3(s: Sheet): void {
  both((side) => {
    const lens = s.form(at('M2.6 50 H20.4 Q22 63.4 12.4 64 Q4 63.6 2.6 50Z', side), shades('#28203c').ramp, 4); // prettier-ignore
    const x = M + side * 11.4;
    s.tint(placed('M-3 48 H2.4 L-3.6 66 H-9Z M4.6 48 H6.4 L0.4 66 H-1.4Z', x), '#90a8f0', 0.55, lens); // prettier-ignore
  });
  s.fill(at('M-24 49 H24 V52.4 H2.8 Q0 51 -2.8 52.4 H-24Z'), INK);
}

function face(s: Sheet, look: Look, k: Colours, b: Shape, mood: Mood): Mask {
  const { skin } = k;
  both((side) => {
    const ear = s.form(oval(M + side * 23.4, 58.6, 4.4, 7, side * -0.16), skin.ramp, 3);
    s.tint(oval(M + side * 23.8, 58.4, 2.2, 4.4, side * -0.16), skin.deep, 0.5, ear);
    s.fill(oval(M + side * 23, 60, 1.2, 1.8), side < 0 ? skin.base : skin.mid, ear);
  });
  const { jaw: j, chin: c } = b;
  const head = s.form(at(`M-22.4 46 C-24 12 24 12 22.4 46 L21.6 58 C21 66 ${j + 1.4} 71 ${j} 74.4 C${j - 2.6} 79.4 ${c + 5} 84.6 ${c} 85.6 Q0 86.8 ${-c} 85.6 C${-c - 5} 84.6 ${-j + 2.6} 79.4 ${-j} 74.4 C${-j - 1.4} 71 -21 66 -21.6 58Z`), skin.ramp, 9); // prettier-ignore
  // Cheeks.
  const blush = mix(look.skin, '#f04c50', 0.6);
  both((side) => {
    s.tint(oval(M + side * 14, 67.4, 5.4, 3), blush, b === SHAPES.broad ? 0.12 : 0.26, head);
    s.tint(oval(M + side * 14, 67.4, 3.6, 1.8), blush, 0.12, head);
  });
  if (look.faceHair !== 'none') beard(s, look, k, head);

  // Nose.
  const wide = b === SHAPES.broad ? 1.25 : 1;
  s.tint(at(`M${1.6 * wide} 58 Q${2 * wide} 64 ${3.8 * wide} 67 Q${2 * wide} 69.4 -1 68.8 Q${2 * wide} 66 ${1.6 * wide} 58Z`), skin.dark, 0.55, head); // prettier-ignore
  s.tint(at(`M${-2.8 * wide} 67.6 Q0 70.4 ${3.2 * wide} 67.6 Q0 69 ${-2.8 * wide} 67.6Z`), skin.deep, 0.95, head); // prettier-ignore
  s.fill(oval(M - 0.8, 65, 1.1, 1.3), mix(look.skin, '#fff4e4', 0.36), head);

  // Mouth.
  const lip = mix(look.skin, '#7c1838', 0.7);
  if (mood === 'warm') {
    const open = s.fill(at('M-7.4 73.6 Q0 75.8 7.4 73.6 Q5.4 80.6 0 80.8 Q-5.4 80.6 -7.4 73.6Z'), '#782038'); // prettier-ignore
    s.fill(at('M-8 73 H8 L6 76 Q0 77.8 -6 76Z'), '#fffaf4', open);
    s.fill(oval(M, 81, 3.6, 2), '#e0687c', open);
    s.fill(at('M-8.4 72.2 Q0 75 8.4 72.2 L8 73.6 Q0 76 -8 73.6Z'), lip); // prettier-ignore
  } else if (mood === 'smug') {
    s.fill(at('M-6 76.4 Q2 78.4 8 72.6 L9.2 72 Q8.4 76 3 78.2 Q-2 79.2 -6 76.4Z'), lip);
    s.tint(at('M9.4 70 Q11.4 72 10.4 74.6 Q10.6 72 9.4 70Z'), skin.deep, 0.8, head);
  } else s.fill(at('M-6.6 77.4 Q-3 75 0 75.8 Q3 75 6.6 77.4 Q3 76.8 0 77.2 Q-3 76.8 -6.6 77.4Z'), lip); // prettier-ignore
  if (b === SHAPES.soft && look.faceHair === 'none' && mood !== 'warm') s.tint(at('M-4 78 Q0 77.4 4 78 Q0 81 -4 78Z'), '#d84860', 0.4, head); // prettier-ignore
  s.tint(at('M-3 82.4 Q0 81.6 3 82.4 Q0 83.4 -3 82.4Z'), skin.dark, 0.45, head);

  if (look.eyes === 'shades') shades3(s);
  else eyes(s, look, k, b, mood, head);
  return head;
}

/** Eyebrows do most of the acting. They go over the fringe, as in a comic. */
function brows(s: Sheet, look: Look, k: Colours, b: Shape, mood: Mood): void {
  if (look.eyes === 'shades') return;
  const bare = look.hair === 'bald' && look.faceHair === 'none';
  const colour = bare ? k.skin.deep : mix(k.hair.deep, INK, 0.2);
  const h = b.brow;
  both((side) => {
    const [inner, peak, outer] = mood === 'stern' ? [47.6, 42.6, 44] : mood === 'smug' && side > 0 ? [43, 38.6, 42] : [45.8, 42, 45.4]; // prettier-ignore
    s.fill(at(`M4.6 ${inner - h / 2} Q12 ${peak - h * 0.7} 19.4 ${outer} Q12 ${peak + h * 0.75} 4.8 ${inner + h / 2}Z`, side), colour); // prettier-ignore
  });
}

function beard(s: Sheet, look: Look, k: Colours, head: Mask): void {
  const edge = 'M-27 50 L-20.8 53 Q-19.6 66 -11.4 70.4 Q-5 68.6 0 70.2 Q5 68.6 11.4 70.4 Q19.6 66 20.8 53 L27 50 V92 H-27Z'; // prettier-ignore
  if (look.faceHair === 'stubble') {
    s.tint(at(edge), look.hairColour, 0.2, head);
    return;
  }
  const { hair } = k;
  if (look.faceHair === 'bigbeard') {
    s.form(
      at(
        'M-21.8 55 Q-19.6 66 -11.4 70.4 Q0 67.6 11.4 70.4 Q19.6 66 21.8 55 C27 82 20 100 7 107 Q0 111 -7 107 C-20 100 -27 82 -21.8 55Z',
      ),
      hair.ramp,
      9,
    );
    for (const [x, tip] of [[-15, -12], [15, 12], [-8, -5], [8, 6], [0, 1]]) s.lock({ curve: [M + x, 80, M + x * 1.1, 90, M + x, 100, M + tip, 112 - Math.abs(tip) * 0.9], root: 7, wide: 9, shine: x < 0 ? 0.35 : undefined }, hair.ramp); // prettier-ignore
  }
  const mask = s.fill(at(edge), hair.base, head);
  s.tint(at('M16 48 Q18 74 -2 83 L-6 92 H28 V48Z'), hair.deep, 0.42, mask);
  s.tint(at('M-19.6 58 Q-18 72 -9 80 L-11 83 Q-20 76 -23 62Z'), hair.bright, 0.4, mask);
  // Strands.
  for (let i = -4; i <= 4; i++) s.tint(at(`M${i * 4.2} ${77 - Math.abs(i) * 1.6} Q${i * 4} 82 ${i * 3.4} 87 Q${i * 3.5} 82 ${i * 4.2 - 1} ${77 - Math.abs(i) * 1.6}Z`), hair.deep, 0.5, mask); // prettier-ignore
}

function hat(s: Sheet, look: Look, k: Colours): void {
  const h = k.hat;
  if (look.hat === 'none') return;
  if (look.hat === 'beanie') {
    s.form(oval(M, 6.4, 7.4, 6.8), shades(mix(look.hatColour ?? look.top, '#ffffff', 0.5)).ramp, 6);
    const crown = s.form(at('M-26 34 C-31 2 31 2 26 34Z'), h.ramp, 13);
    for (let i = -4; i <= 4; i++) s.tint(at(`M${i * 6} 34 Q${i * 6.6} 20 ${i * 3} 9 Q${i * 5.8} 20 ${i * 6 - 1.2} 34Z`), h.deep, 0.4, crown); // prettier-ignore
    const band = s.form(at('M-27.4 29 Q0 24 27.4 29 Q29.4 34 27.6 41 Q0 35.4 -27.6 41 Q-29.4 34 -27.4 29Z'), h.ramp, 4); // prettier-ignore
    for (let x = -26; x < 28; x += 4.4) s.tint(box(M + x, 22, 1.1, 22), h.deep, 0.5, band);
  }
  if (look.hat === 'cap') {
    const crown = s.form(at('M-26.4 38 C-31 0 31 0 26.4 38Z'), h.ramp, 13);
    both((side) => s.tint(at('M1 7 Q14 14 16 36 H14.8 Q12.6 16 0 8Z', side), h.deep, 0.5, crown));
    s.form(at('M-9 19 Q0 15 9 19 L8 29 Q0 26.4 -8 29Z'), shades('#f4f0e8').ramp, 3);
    s.form(oval(M, 8, 3, 1.8), h.ramp, 1.6);
    const peak = s.form(at('M-26 36 Q0 25 26 36 Q31 44 24.6 45.6 Q0 36.4 -24.6 45.6 Q-31 44 -26 36Z'), h.ramp, 5); // prettier-ignore
    s.tint(at('M-24 43 Q0 34 24 43 L24 46 Q0 37 -24 46Z'), h.deep, 0.6, peak);
  }
  if (look.hat === 'trilby') {
    const crown = s.form(at('M-24 32 C-26 6 -16 3 -8 6 Q0 10 8 6 C16 3 26 6 24 32Z'), h.ramp, 10);
    s.tint(at('M-7 6 Q0 16 7 6 Q3 22 0 24 Q-3 22 -7 6Z'), h.deep, 0.42, crown);
    s.form(at('M-25 24 Q0 30 25 24 L25.6 33 Q0 39 -25.6 33Z'), shades(mix(h.deep, INK, 0.3)).ramp, 3); // prettier-ignore
    s.form(at('M-42 33 Q-22 32 0 35 Q22 32 42 33 Q34 43 0 43 Q-34 43 -42 33Z'), h.ramp, 4);
  }
}

function glasses(s: Sheet): void {
  both((side) => {
    const x = M + side * 11.2;
    const rim = s.mask(box(x - 10, 48.4, 20, 18, 6.4));
    const hole = s.mask(box(x - 8.4, 50, 16.8, 14.8, 5));
    s.tint(placed('M-1 48 H3 L-4 68 H-8Z M5 48 H6.4 L-0.6 68 H-2Z', x), '#ffffff', 0.4, hole);
    s.paint(
      rim.map((v, i) => (v && !hole[i] ? 1 : 0)),
      '#2c2440',
    );
    s.tint(box(x - 8, 48, 9, 1.4), '#a8a0d8', 0.6, rim);
    s.fill(at('M20.6 54.6 L24.6 53.6 V55.6 L20.6 57Z', side), '#2c2440');
  });
  s.fill(at('M-1.8 56 Q0 53.4 1.8 56 V58 Q0 55.4 -1.8 58Z'), '#2c2440');
}

const busts = new Map<string, HTMLCanvasElement>();

/** `mood` is how they hold their face. Everyone met in a story has their own. */
export function bustOf(look: Look, mood?: Mood): HTMLCanvasElement {
  const id = JSON.stringify(look);
  const key = `${mood}${id}`;
  const made = busts.get(key);
  if (made) return made;
  const feeling = mood ?? (['warm', 'smug', 'warm', 'stern'] as const)[hash(id) % 4];
  const k = coloursOf(look);
  const b = SHAPES[buildOf(look)];
  const s = new Sheet(UNITS, UNITS, FINE);
  const hair = new Hair(
    s,
    { x: M, y: 0, across: 1, down: 1, behind: 1 },
    look,
    k.hair.ramp,
    look.hat !== 'none',
  );
  hair.back();
  clothes(s, look, k, b);
  const head = face(s, look, k, b, feeling);
  hair.front(head, k.skin.deep);
  brows(s, look, k, b, feeling);
  if (look.eyes === 'glasses') glasses(s);
  hat(s, look, k);
  const el = s.done();
  busts.set(key, el);
  return el;
}
