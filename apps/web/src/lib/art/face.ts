import { mix } from '../stage/pixels';
import type { Wearing } from './design';
import { bent, INK, LINE, Pen, shadowOf, skinShadow, type Bent } from './pen';

/**
 * Faces, turned a little to the left of the picture. Places are measured from between the eyes, on a
 * head that reaches from 95 above that to 76 below.
 */

type FaceShape = { jaw: number; low: number; chin: number; cheek: number; drop: number };
const FACES: Record<Wearing['face'], FaceShape> = {
  oval: { jaw: 53, low: 43, chin: 15, cheek: 66, drop: 73 },
  round: { jaw: 58, low: 45, chin: 25, cheek: 69, drop: 69 },
  sharp: { jaw: 49, low: 42, chin: 14, cheek: 65, drop: 76 },
  square: { jaw: 58, low: 49, chin: 27, cheek: 67, drop: 74 },
};

/** The outline of the face. Its middle is a little left of the head's, because it's turned. */
export function faceOf(d: Wearing): string {
  const { jaw, low, chin, cheek, drop } = FACES[d.face];
  const m = -7;
  return (
    `M-64 -44 C-66 -24 -61 -10 -62 0 C-${cheek + 1} 8 -${cheek + 1} 18 -${cheek - 3} 26 ` +
    `C-${cheek - 6} 34 ${m - jaw + 2} ${low - 4} ${m - jaw + 6} ${low + 4} ` +
    `C${m - jaw + 14} ${low + 14} ${m - chin - 16} ${drop - 3} ${m - chin} ${drop - 1} ` +
    `Q${m} ${drop + 2.5} ${m + chin} ${drop - 1.5} ` +
    `C${m + chin + 22} ${drop - 6} ${jaw - 7} ${low + 16} ${jaw + 2} ${low} ` +
    `C${jaw + 8} ${low - 15} 64 8 65 -12 C70 -60 46 -95 2 -95 C-40 -95 -62 -76 -64 -44Z`
  );
}

type EyeShape = {
  wide: number;
  tall: number;
  /** How much higher the outside corner is than the inside one. */
  tilt: number;
  /** How much of the top the lid cuts off. */
  lid: number;
  iris: number;
};
const EYES: Record<Wearing['eyeShape'], EyeShape> = {
  keen: { wide: 28, tall: 33, tilt: 1.5, lid: 0.1, iris: 0.62 },
  wide: { wide: 31, tall: 37, tilt: 0, lid: 0, iris: 0.62 },
  almond: { wide: 31, tall: 28, tilt: 3.5, lid: 0.1, iris: 0.55 },
  sharp: { wide: 31, tall: 29, tilt: 5.5, lid: 0.3, iris: 0.5 },
  sleepy: { wide: 30, tall: 30, tilt: -2, lid: 0.4, iris: 0.56 },
  gentle: { wide: 30, tall: 34, tilt: 1, lid: 0.04, iris: 0.66 },
};
/** Where the eyes go: the far one's a little narrower. */
export const EYE_AT = [
  { x: -38, side: -1, wide: 0.92 },
  { x: 28, side: 1, wide: 1 },
] as const;

function eye(p: Pen, d: Wearing): void {
  // Drawn as the one on the right of the picture, so its outside corner is on the right.
  const { wide: w, tall: h, tilt, lid, iris } = EYES[d.eyeShape];
  const top = -h / 2 + h * lid * 0.55;
  const inner = [-w * 0.48, top + h * 0.2 + tilt * 0.5] as const;
  const outer = [w * 0.5, top + h * 0.17 - tilt * 0.6] as const;
  const arch = `C${-w * 0.34} ${top - h * 0.1} ${w * 0.3} ${top - h * 0.13} ${outer[0]} ${outer[1]}`;
  const white = `M${inner[0]} ${inner[1]} ${arch} C${w * 0.52} ${h * 0.12} ${w * 0.42} ${h * 0.36} ${w * 0.3} ${h * 0.47} Q0 ${h * 0.54} ${-w * 0.24} ${h * 0.47} C${-w * 0.4} ${h * 0.3} ${-w * 0.47} ${h * 0.05} ${inner[0]} ${inner[1]}Z`;
  p.fill(white, '#ffffff');
  p.inside(white, () => {
    // Under the lid.
    p.fill(`M${-w} ${-h} H${w} V${top + h * 0.2} Q0 ${top + h * 0.1} ${-w} ${top + h * 0.24}Z`, '#cfd0e2'); // prettier-ignore
    const [rx, ry] = [w * iris * 0.56, h * 0.47];
    const x = -w * 0.03;
    const oval = (cx: number, cy: number, a: number, b: number) => `M${cx - a} ${cy} a${a} ${b} 0 1 0 ${a * 2} 0 a${a} ${b} 0 1 0 ${-a * 2} 0Z`; // prettier-ignore
    p.cel(oval(x, -h * 0.01, rx, ry), d.eyeColour, {
      line: 2.2,
      on: () => {
        p.fill(`M${-w} ${-h} H${w} V${-h * 0.06} Q0 ${h * 0.06} ${-w} ${-h * 0.06}Z`, mix(d.eyeColour, INK, 0.34)); // prettier-ignore
        p.fill(oval(x, h * 0.3, rx * 0.62, h * 0.09), mix(d.eyeColour, '#ffffff', 0.42));
        p.fill(oval(x, h * 0.0, rx * 0.5, rx * 0.56), '#120e18');
      },
    });
    p.fill(oval(x - rx * 0.36, -h * 0.17, w * 0.1, h * 0.12), '#ffffff');
    p.fill(oval(x + rx * 0.44, h * 0.2, w * 0.05, h * 0.05), '#ffffff');
  });
  // The top lid is the one heavy line on the face.
  p.stroke([inner[0] - 1, inner[1] + 3, -w * 0.34, top - h * 0.11, w * 0.3, top - h * 0.14, outer[0] + 1, outer[1] + 2], d.lashes === 'none' ? 4.2 : 5.2, INK, 0.45, 0.6); // prettier-ignore
  p.stroke([outer[0], outer[1], w * 0.54, h * 0.1, w * 0.43, h * 0.32], 2.4, INK, 0.9, 0.2);
  p.stroke([w * 0.32, h * 0.46, w * 0.04, h * 0.56, -w * 0.24, h * 0.47], 2.2, INK, 0.3, 0.3);
  p.stroke([inner[0] - 0.5, inner[1], -w * 0.47, h * 0.02, -w * 0.4, h * 0.2], 1.6, INK, 0.7, 0.1);
  if (lid > 0.2) p.stroke([-w * 0.4, top - 3, 0, top - 9, w * 0.5, top - 3], 1.8);
  if (d.lashes !== 'none') {
    const bold = d.lashes === 'bold';
    const [ox, oy] = outer;
    p.fill(bent([[ox - 6, oy - 4], [ox + (bold ? 11 : 8), oy - (bold ? 7 : 5), -0.12], [ox + 1, oy + 5, 0.16]]), INK); // prettier-ignore
    p.fill(
      bent([
        [ox - 1, oy],
        [ox + (bold ? 9 : 6), oy + 4, -0.1],
        [ox, oy + 8, 0.2],
      ]),
      INK,
    );
    if (bold) p.stroke([w * 0.16, top - 2, w * 0.3, top - 6, w * 0.36, top - 9], 2.6, INK, 1, 0.2);
  }
}

function brows(p: Pen, d: Wearing, colour: string): void {
  const { tall, lid } = EYES[d.eyeShape];
  const y = -tall / 2 + tall * lid * 0.4 - 11;
  // From the inside end to the outside one, for the eye on the right.
  const shape: Record<Wearing['brows'], [curve: number[], wide: number]> = {
    straight: [[-16, 3, 0, -4, 18, -3], 5],
    arched: [[-15, 2, 3, -10, 19, 0], 4],
    thick: [[-17, 4, 0, -5, 19, -2], 8],
    thin: [[-14, 1, 2, -7, 18, -1], 2.6],
    fierce: [[-17, 7, -1, -4, 18, -6], 6],
    worried: [[-14, -6, 2, -6, 18, 3], 4.4],
  };
  const [curve, wide] = shape[d.brows];
  for (const { x, side, wide: size } of EYE_AT) {
    p.at(x, y, () => p.stroke(curve, wide, colour, 0.75, 0.4), { flip: side < 0, wide: size });
  }
}

function nose(p: Pen, d: Wearing, dark: string): void {
  const x = -10;
  const line = mix(dark, INK, 0.72);
  if (d.nose === 'small') p.stroke([x + 1, 24, x - 4, 29, x + 2, 30], 2.4, line, 0.3, 0.4);
  if (d.nose === 'pointed') {
    p.fill(`M${x + 2} 14 Q${x + 11} 24 ${x + 8} 30 Q${x + 3} 33 ${x - 3} 30Z`, dark);
    p.stroke([x + 1, 13, x - 5, 28, x - 4, 30, x + 3, 31], 2.4, line, 0.1, 0.4);
  }
  if (d.nose === 'button') {
    p.stroke([x - 5, 27, x - 3, 32, x + 4, 32, x + 6, 27], 2.4, line, 0.2, 0.2);
  }
  if (d.nose === 'broad') {
    p.fill(`M${x - 6} 31 Q${x} 35 ${x + 9} 31 L${x + 5} 35 H${x - 3}Z`, dark);
    p.stroke([x - 9, 30, x - 9, 25, x - 5, 26], 2.2, line, 0.4, 0.1);
    p.stroke([x - 5, 31, x, 34, x + 6, 31], 2.6, line, 0.2, 0.2);
    p.stroke([x + 11, 30, x + 12, 25, x + 7, 26], 2.2, line, 0.4, 0.1);
  }
}

function mouth(p: Pen, d: Wearing, dark: string): void {
  const x = -9;
  const y = 48;
  const open = (path: string, tongue: string) =>
    p.cel(path, '#7c2434', {
      line: LINE,
      on: () => {
        p.fill(tongue, '#e07880');
        p.fill(`M${x - 40} ${y - 14} H${x + 40} V${y + 1.5} Q${x} ${y + 6} ${x - 40} ${y + 1.5}Z`, '#ffffff'); // prettier-ignore
      },
    });
  const under = () => p.stroke([x - 6, y + 13, x, y + 15, x + 7, y + 13], 2, mix(dark, INK, 0.25));
  switch (d.mouth) {
    case 'smile':
      p.stroke([x - 19, y - 3, x - 8, y + 6, x + 8, y + 6, x + 21, y - 4], 2.8, INK, 0.5, 0.5);
      p.stroke([x + 19, y - 7, x + 23, y - 4, x + 22, y], 2, INK);
      under();
      break;
    case 'smirk':
      p.stroke([x - 15, y + 3, x + 2, y + 6, x + 14, y + 2, x + 23, y - 7], 2.8, INK, 0.3, 0.7);
      p.stroke([x + 20, y - 11, x + 25, y - 8, x + 25, y - 3], 2, INK);
      under();
      break;
    case 'calm':
      p.stroke([x - 15, y + 1, x, y + 2.5, x + 16, y + 1], 2.8, INK, 0.3, 0.3);
      under();
      break;
    case 'cheeky':
      p.cel(`M${x + 2} ${y + 3} C${x + 1} ${y + 16} ${x + 16} ${y + 17} ${x + 16} ${y + 1}Z`, '#e8808c', { line: 2.2 }); // prettier-ignore
      p.stroke([x - 19, y - 3, x - 8, y + 6, x + 8, y + 6, x + 21, y - 4], 2.8, INK, 0.5, 0.5);
      p.stroke([x + 19, y - 7, x + 23, y - 4, x + 22, y], 2, INK);
      break;
    case 'grin':
      open(`M${x - 21} ${y - 5} Q${x} ${y + 3} ${x + 23} ${y - 6} C${x + 20} ${y + 9} ${x + 8} ${y + 13} ${x - 1} ${y + 13} C${x - 11} ${y + 13} ${x - 19} ${y + 7} ${x - 21} ${y - 5}Z`, ''); // prettier-ignore
      p.fill(`M${x - 19} ${y + 1} Q${x} ${y + 8} ${x + 21} ${y} C${x + 17} ${y + 8} ${x + 8} ${y + 11.5} ${x - 1} ${y + 11.5} C${x - 10} ${y + 11.5} ${x - 16} ${y + 7} ${x - 19} ${y + 1}Z`, '#ffffff'); // prettier-ignore
      p.stroke([x - 19, y + 2.5, x, y + 9, x + 20, y + 1.5], 1.4, '#a8a4b8');
      break;
    case 'laugh':
      open(`M${x - 21} ${y - 7} Q${x} ${y - 1} ${x + 23} ${y - 8} C${x + 22} ${y + 9} ${x + 10} ${y + 20} ${x} ${y + 20} C${x - 11} ${y + 20} ${x - 20} ${y + 8} ${x - 21} ${y - 7}Z`, `M${x - 14} ${y + 16} Q${x} ${y + 5} ${x + 16} ${y + 15} V${y + 30} H${x - 14}Z`); // prettier-ignore
  }
}

function marks(p: Pen, d: Wearing, dark: string): void {
  const tan = mix(dark, '#8c3c20', 0.4);
  if (d.marks === 'freckles') {
    for (const [x, y] of [
      [-52, 25],
      [-45, 30],
      [-40, 24],
      [-33, 29],
      [-26, 25],
      [12, 26],
      [19, 30],
      [26, 25],
      [33, 30],
      [40, 25],
    ]) {
      // prettier-ignore
      p.fill(`M${x - 1.9} ${y} a1.9 1.7 0 1 0 3.8 0 a1.9 1.7 0 1 0 -3.8 0Z`, tan);
    }
  }
  if (d.marks === 'spot') p.fill('M19 40 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0Z', INK);
  if (d.marks === 'blush') {
    const rose = mix(d.skin, '#f04858', 0.36);
    p.fill('M-57 27 a13 6.5 0 1 0 26 0 a13 6.5 0 1 0 -26 0Z', rose);
    p.fill('M20 28 a14 6.5 0 1 0 28 0 a14 6.5 0 1 0 -28 0Z', rose);
  }
  if (d.marks === 'scar') {
    p.stroke([36, -36, 41, -4, 36, 34], 3.6, mix(d.skin, '#b03848', 0.5));
  }
  if (d.marks === 'plaster') {
    p.at(32, 34, () => {
      p.cel('M-14 -5 Q-18 0 -14 5 H14 Q18 0 14 -5Z', '#f0d4a4', { line: 2, shade: ['M-5 -6 H5 V6 H-5Z'] }); // prettier-ignore
    }, { turn: -0.35 }); // prettier-ignore
  }
  if (d.marks === 'paint') {
    for (const y of [20, 29]) {
      p.fill(
        bent([
          [-60, y],
          [-36, y + 1, 0.05],
          [-36, y + 6],
          [-59, y + 5],
        ]),
        d.top,
      );
      p.fill(
        bent([
          [18, y + 1],
          [46, y],
          [44, y + 5],
          [18, y + 6],
        ]),
        d.top,
      );
    }
  }
}

function beard(p: Pen, d: Wearing, face: string, hair: string): void {
  const { drop } = FACES[d.face];
  const line = shadowOf(hair);
  const tash = bent([[-9, 35], [16, 41, 0.18], [22, 50, 0.1], [2, 46, -0.12], [-9, 43], [-20, 46], [-37, 50, -0.12], [-32, 40, 0.1]]); // prettier-ignore
  // Up both sides of the face and round the mouth.
  const full = `M-70 -14 L-58 2 C-58 24 -50 34 -34 36 Q-10 30 14 36 C36 36 50 26 56 0 L72 -14 V100 H-70Z`; // prettier-ignore
  const gap = `M-27 45 Q-9 41 10 45 Q12 58 -8 59 Q-27 58 -27 45Z`;
  if (d.faceHair === 'stubble') {
    p.inside(face, () => p.fill(`${full} ${gap}`, mix(d.skin, mix(hair, '#404060', 0.3), 0.3)));
    return;
  }
  if (d.faceHair === 'moustache') p.cel(tash, hair, { line: 2.2, lit: [-2, -3] });
  if (d.faceHair === 'goatee') {
    p.cel(bent([[-24, 60], [-9, 57, -0.1], [9, 60, -0.1], [10, 76, 0.1], [-8, drop + 13, 0.12], [-25, 76, 0.12]]), hair, { line: 2.2, lit: [-4, -3] }); // prettier-ignore
    p.cel(tash, hair, { line: 2.2, lit: [-2, -3] });
  }
  if (d.faceHair === 'beard' || d.faceHair === 'bigbeard') {
    const big = d.faceHair === 'bigbeard';
    const low = big ? drop + 40 : drop + 6;
    const wide = big ? 66 : 61;
    const edge = big
      ? bent([[-64, -6], [-57, 6], [-46, 30, -0.1], [-34, 36, -0.05], [-9, 33, 0.02], [16, 36, 0.02], [40, 30, -0.05], [55, 4, -0.1], [66, -12], [wide, 40, 0.06], [48, low - 14, 0.1], [36, low - 22], [22, low - 2, 0.08], [10, low - 12], [-8, low + 6, 0.08], [-22, low - 12], [-38, low - 6, 0.08], [-wide, 40, 0.14]]) // prettier-ignore
      : bent([[-63, -6], [-57, 6], [-48, 30, -0.1], [-34, 37, -0.05], [-9, 34, 0.02], [16, 37, 0.02], [40, 31, -0.05], [55, 4, -0.1], [65, -12], [58, 36, 0.05], [26, low - 8, 0.12], [-8, low, 0.08], [-40, low - 14, 0.12], [-62, 28, 0.1]]); // prettier-ignore
    const holed = new Path2D(edge);
    holed.addPath(new Path2D(gap));
    p.c.save();
    p.c.clip(holed, 'evenodd');
    p.cel(edge, hair, { line: 0, lit: [-9, -8] });
    p.c.restore();
    p.outline(edge);
    p.outline(gap, 1.8, line);
    for (const curve of big
      ? [
          [-40, 60, -36, 84, -24, 96],
          [28, 58, 26, 80, 14, 94],
          [-10, 72, -8, 90, -8, 102],
        ]
      : [
          [-44, 44, -38, 56, -28, 62],
          [34, 44, 26, 56, 16, 62],
        ]) {
      // prettier-ignore
      p.stroke(curve, 2.2, mix(line, INK, 0.5));
    }
    p.stroke([-34, 41, -9, 34, 17, 41], 2, mix(line, INK, 0.5));
  }
}

function glasses(p: Pen, d: Wearing): void {
  if (d.glasses === 'none') return;
  const frame = '#2a2436';
  const lens: Record<Exclude<Wearing['glasses'], 'none'>, (w: number) => string> = {
    round: (w) => `M${-24 * w} 2 a${24 * w} 25 0 1 0 ${48 * w} 0 a${24 * w} 25 0 1 0 ${-48 * w} 0Z`,
    square: (w) => `M${-23 * w} -19 Q0 -23 ${25 * w} -20 Q${29 * w} -19 ${28 * w} -10 L${25 * w} 15 Q${24 * w} 21 ${17 * w} 21 H${-15 * w} Q${-22 * w} 21 ${-23 * w} 14 L${-26 * w} -12 Q${-27 * w} -18 ${-23 * w} -19Z`, // prettier-ignore
    half: (w) => `M${-23 * w} 2 H${25 * w} Q${26 * w} 22 ${8 * w} 23 H${-6 * w} Q${-23 * w} 22 ${-23 * w} 2Z`, // prettier-ignore
    shades: (w) => `M${-26 * w} -18 Q0 -22 ${29 * w} -18 L${26 * w} 6 Q${22 * w} 21 ${6 * w} 21 H${-6 * w} Q${-20 * w} 20 ${-23 * w} 4Z`, // prettier-ignore
  };
  const dark = d.glasses === 'shades';
  for (const { x, side, wide } of EYE_AT) {
    p.at(x, d.glasses === 'half' ? 8 : 0, () => {
      const path = lens[d.glasses as 'round'](wide);
      if (dark) p.cel(path, '#383050', { line: 4, light: ['M-20 -30 H-4 L-20 30 H-36Z', 'M2 -30 H6 L-10 30 H-14Z'], glow: '#6c64a0' }); // prettier-ignore
      else {
        p.c.globalAlpha = 0.25;
        p.fill(path, '#e8f4ff');
        p.c.globalAlpha = 1;
        p.outline(path, 4, frame);
      }
    }, { flip: side < 0 }); // prettier-ignore
  }
  const y = d.glasses === 'half' ? 11 : -6;
  p.stroke([-17, y, -7, y - 5, 5, y], 4, frame, 0.9, 0.9);
  p.stroke([55, y - 2, 62, y - 3, 70, y - 1], 4, frame, 0.9, 0.9);
}

/** The ear nearest us. The far one is only a sliver. */
export function ears(p: Pen, d: Wearing): void {
  const dark = skinShadow(d.skin);
  p.cel('M-60 -8 C-70 -16 -75 -6 -72 6 C-70 16 -65 20 -60 18Z', d.skin, { dark, lit: [0, 0] });
  p.cel('M58 -12 C68 -28 84 -20 81 0 C79 16 70 28 60 24Z', d.skin, { dark, shade: ['M64 -4 Q76 -18 74 0 Q72 12 64 16Z'] }); // prettier-ignore
  p.stroke([64, -7, 74, -17, 76, -1], 2, INK, 0.2, 0.3);
  p.stroke([66, 4, 72, 2, 69, 12], 1.8, INK, 0.2, 0.2);
}

export function earrings(p: Pen, d: Wearing): void {
  const gold = '#f4c440';
  if (d.earrings === 'studs') {
    p.cel('M66 20 a4.6 4.6 0 1 0 9.2 0 a4.6 4.6 0 1 0 -9.2 0Z', gold, { line: 2 });
  }
  if (d.earrings === 'hoops') {
    p.outline('M58 34 a12 13 0 1 0 24 0 a12 13 0 1 0 -24 0Z', 6.4);
    p.outline('M58 34 a12 13 0 1 0 24 0 a12 13 0 1 0 -24 0Z', 3, gold);
  }
  if (d.earrings === 'drops') {
    p.cel('M70 20 L77 38 Q78 46 70 46 Q62 46 63 38Z', '#58c8d8', { line: 2, light: ['M68 30 L70 40 H66Z'] }); // prettier-ignore
  }
}

/** The face itself, with everything on it but the hair that falls over it. */
export function face(p: Pen, d: Wearing, hair: string, under: (() => void) | undefined): void {
  const dark = skinShadow(d.skin);
  const path = faceOf(d);
  p.cel(path, d.skin, {
    dark,
    shade: ['M70 -30 C66 6 60 30 40 50 Q22 68 -4 80 H80 V-30Z M57 -30 C58 4 54 24 40 40 Q24 60 -6 76 L60 84 V-30Z'], // prettier-ignore
    on: () => {
      under?.();
      marks(p, d, dark);
    },
  });
  const beardColour = d.hair === 'bald' ? d.hairColour : hair;
  if (d.faceHair !== 'none') beard(p, d, path, beardColour);
  nose(p, d, dark);
  mouth(p, d, dark);
  for (const { x, side, wide } of EYE_AT) p.at(x, 0, () => eye(p, d), { flip: side < 0, wide });
}

/** Brows and glasses go over the hair, so you can always read a face. */
export function overFace(p: Pen, d: Wearing, hair: string): void {
  brows(p, d, mix(shadowOf(hair), INK, 0.55));
  glasses(p, d);
}

export type { Bent };
