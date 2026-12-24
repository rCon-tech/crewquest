import { mix } from '../stage/pixels';
import type { Wearing } from './design';
import { INK, Pen, shadowOf } from './pen';

/** Hats, measured from between the eyes like the rest of the head. */

/** Hats that hair can't stick up through. */
export const covers = (d: Wearing) => !['none', 'headband', 'headphones'].includes(d.hat);
/** Where hair may still show under a hat. */
export const BELOW_HAT = 'M-200 -60 L-66 -50 Q0 -30 68 -50 L200 -60 V400 H-200Z';

/** Whatever goes behind the head. */
export function hatBehind(p: Pen, d: Wearing): void {
  const colour = d.hatColour;
  if (d.hat === 'headscarf') {
    p.cel('M-60 -60 C-88 -20 -86 50 -70 92 C-50 128 -30 134 0 136 C36 134 60 124 76 92 C92 50 92 -20 62 -60Z', shadowOf(colour)); // prettier-ignore
  }
  if (d.hat === 'headband') {
    // The tails of the knot.
    p.cel('M66 -46 Q96 -50 116 -28 L104 -26 L108 -14 Q88 -30 66 -34Z', colour, { lit: [0, -5] });
    p.cel('M66 -42 Q92 -26 100 4 L90 -2 L84 8 Q80 -18 64 -30Z', colour, { lit: [-4, -3] });
  }
}

export function hat(p: Pen, d: Wearing): void {
  const colour = d.hatColour;
  const dark = shadowOf(colour);
  const pale = mix(colour, '#ffffff', 0.78);
  const crown = 'M-72 -44 C-80 -92 -52 -126 0 -128 C54 -128 84 -92 76 -46 Q2 -70 -72 -44Z';
  switch (d.hat) {
    case 'cap': {
      p.cel(crown, colour, {
        shade: ['M34 -130 Q60 -90 54 -40 H100 V-130Z'],
        on: () => {
          p.stroke([-8, -130, -46, -106, -50, -46], 2);
          p.stroke([10, -130, 40, -104, 36, -46], 2);
          p.cel('M-8 -104 L10 -86 L-7 -68 L-24 -86Z', pale, { line: 2 });
        },
      });
      p.cel('M-14 -129 Q0 -136 14 -129 L12 -124 H-12Z', colour);
      p.cel('M-76 -46 C-60 -74 56 -76 78 -48 C74 -40 66 -38 58 -40 C20 -54 -26 -52 -62 -34 C-80 -28 -82 -36 -76 -46Z', colour, { shade: ['M-90 -36 Q-20 -64 84 -46 V-20 H-90Z'] }); // prettier-ignore
      break;
    }
    case 'backwards': {
      p.cel(crown, colour, { shade: ['M34 -130 Q60 -90 54 -40 H100 V-130Z'] });
      p.stroke([-8, -127, -40, -104, -44, -52], 2);
      p.stroke([12, -127, 40, -104, 42, -56], 2);
      p.cel('M-74 -46 Q2 -74 78 -48 L77 -36 Q2 -60 -72 -34Z', dark);
      // The gap at the back of it, now at the front.
      p.cel('M-26 -57 C-24 -86 28 -86 32 -57 Q4 -64 -26 -57Z', mix(d.hairColour, INK, 0.1));
      p.stroke([-28, -51, 2, -60, 34, -52], 4, colour, 1, 1);
      break;
    }
    case 'beanie': {
      p.cel('M-70 -54 C-80 -108 -46 -138 2 -138 C52 -138 84 -106 74 -54Z', colour, { shade: ['M28 -140 Q66 -100 50 -50 H100 V-140Z'] }); // prettier-ignore
      for (const [x, y] of [[-44, -118], [-16, -132], [16, -132], [44, -118]]) p.stroke([x, y, x * 1.24, -90, x * 1.26, -66], 1.8); // prettier-ignore
      p.cel('M-76 -68 Q2 -92 80 -70 Q86 -54 80 -38 Q2 -62 -74 -34 Q-82 -52 -76 -68Z', mix(colour, '#ffffff', 0.18), { shade: ['M44 -90 Q60 -60 56 -30 H100 V-90Z'] }); // prettier-ignore
      for (let x = -60; x < 76; x += 15) {
        const y = -66 - 11 * (1 - (x / 76) ** 2);
        p.stroke([x, y, x - 1, y + 10, x, y + 22], 1.8);
      }
      break;
    }
    case 'trilby': {
      p.cel('M-62 -56 C-66 -110 -44 -132 -20 -128 Q2 -116 26 -130 C54 -132 70 -108 66 -56Z', colour, { shade: ['M30 -134 Q56 -100 46 -50 H90 V-134Z'] }); // prettier-ignore
      p.stroke([-20, -127, -8, -112, -6, -98], 2.2);
      p.cel('M-64 -76 Q2 -96 67 -76 V-54 Q2 -74 -63 -54Z', mix(colour, INK, 0.62));
      p.cel('M-104 -50 C-60 -80 62 -82 108 -54 C114 -46 102 -40 86 -42 C30 -58 -26 -56 -82 -36 C-104 -32 -112 -42 -104 -50Z', colour, { shade: ['M-120 -40 Q0 -66 120 -46 V-20 H-120Z'] }); // prettier-ignore
      break;
    }
    case 'bucket': {
      p.cel('M-62 -60 L-54 -112 Q2 -132 58 -114 L68 -60Z', colour, { shade: ['M34 -130 L50 -50 H100 V-130Z'] }); // prettier-ignore
      p.stroke([-55, -110, 2, -98, 58, -112], 2);
      p.cel('M-64 -72 Q2 -92 69 -74 L92 -36 Q84 -28 66 -34 Q2 -56 -62 -30 Q-82 -22 -88 -32Z', colour, { shade: ['M-100 -36 Q0 -66 100 -42 V-10 H-100Z', 'M50 -90 L74 -20 H120 V-90Z'] }); // prettier-ignore
      p.stroke([-78, -42, 0, -70, 82, -46], 1.6);
      break;
    }
    case 'beret': {
      p.cel('M-74 -54 C-104 -70 -96 -104 -54 -118 C0 -138 76 -134 96 -100 C108 -76 96 -58 76 -52 Q2 -76 -74 -54Z', colour, { shade: ['M-100 -66 Q0 -92 60 -74 Q88 -80 90 -110 L120 -60 L80 -40 H-100Z'] }); // prettier-ignore
      p.stroke([10, -127, 12, -138, 20, -142], 6, INK, 0.9, 0.9);
      p.cel('M-74 -56 Q2 -78 78 -54 L77 -42 Q2 -64 -72 -42Z', dark);
      break;
    }
    case 'headband':
      p.cel('M-76 -56 Q2 -80 80 -58 L79 -38 Q2 -58 -74 -34Z', colour, { shade: ['M46 -90 Q58 -60 52 -20 H100 V-90Z'] }); // prettier-ignore
      break;
    case 'headphones':
      p.outline('M-76 0 C-94 -160 96 -160 80 -2', 13);
      p.outline('M-76 0 C-94 -160 96 -160 80 -2', 8, colour);
      p.cel('M62 -28 Q92 -34 96 0 Q94 32 64 28 Q56 0 62 -28Z', colour, { lit: [-6, -4] });
      p.cel('M74 -16 Q86 -16 87 0 Q86 16 75 15 Q70 0 74 -16Z', '#e8e8f0', { line: 2 });
      p.cel('M-64 -26 Q-84 -28 -84 0 Q-84 26 -66 24 Q-60 0 -64 -26Z', colour, { lit: [-4, -4] });
      break;
    case 'headscarf': {
      // Everything but the face.
      const cloth = new Path2D('M-4 -118 C-60 -118 -86 -70 -82 -10 C-80 40 -74 84 -46 108 Q-10 124 36 110 C74 88 86 40 88 -8 C90 -72 58 -118 -4 -118Z'); // prettier-ignore
      const gap = new Path2D('M-6 -66 C-42 -66 -60 -44 -61 -6 C-62 32 -44 62 -8 78 C32 66 60 36 60 -6 C60 -46 34 -66 -6 -66Z'); // prettier-ignore
      const both = new Path2D(cloth);
      both.addPath(gap);
      p.c.save();
      p.c.clip(both, 'evenodd');
      p.cel(cloth, colour, { line: 0, shade: ['M62 -90 C78 -20 66 50 20 90 L30 130 H110 V-90Z', 'M-70 66 Q-20 104 40 84 L30 96 Q-20 112 -66 82Z'] }); // prettier-ignore
      p.c.restore();
      p.outline(cloth);
      p.outline(gap);
      p.stroke([-52, -52, -8, -88, 50, -56], 2);
      p.stroke([-66, 40, -44, 82, 6, 96], 2.2);
      p.stroke([66, 36, 40, 80, -10, 104], 2.2);
      break;
    }
  }
}
