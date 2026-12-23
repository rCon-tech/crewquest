import type { Look } from '@crewquest/pack-schema';
import { mix, type Ctx } from '../stage/pixels';
import { buildOf, eyesOf, type Build } from '../world/people';
import { HAIR } from './hair';
import { bent, INK, Pen, tube, type Fill } from './pen';

/**
 * Draws anyone in a story from head to foot, from their look. Everything is placed on a sheet 480 wide
 * and 1000 tall, and can be drawn at any size.
 */

export const SHEET = { w: 480, h: 1000 };
/** How much of them to show. */
export const CROPS = {
  full: { x: 0, y: 0, w: 480, h: 1000 },
  half: { x: 30, y: 0, w: 420, h: 520 },
  bust: { x: 50, y: 0, w: 380, h: 380 },
};
export type Crop = keyof typeof CROPS;

/** How they hold their face: friendly, sure of themselves, or not having it. */
export type Mood = 'warm' | 'glad' | 'smug' | 'stern';
/** What they do with their arms. */
type Pose = 'hip' | 'fist' | 'pockets';

const M = 240;
/** Where the point between the eyes goes. */
const HEAD = { x: M, y: 150 };

type Shape = {
  neck: number;
  shoulder: number;
  waist: number;
  hip: number;
  arm: number;
  leg: number;
};
const SHAPES: Record<Build, Shape> = {
  soft: { neck: 17, shoulder: 70, waist: 52, hip: 66, arm: 38, leg: 76 },
  even: { neck: 20, shoulder: 80, waist: 62, hip: 68, arm: 42, leg: 82 },
  broad: { neck: 26, shoulder: 96, waist: 74, hip: 76, arm: 50, leg: 90 },
};

const hash = (text: string) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
const sides = [-1, 1] as const;

class Person {
  private readonly p: Pen;
  private readonly s: Shape;
  private readonly build: Build;
  private readonly outer: string;
  private readonly hair: string;

  constructor(
    c: Ctx,
    private readonly look: Look,
    private readonly mood: Mood,
    private readonly pose: Pose,
  ) {
    this.p = new Pen(c);
    this.build = buildOf(look);
    this.s = SHAPES[this.build];
    this.outer = look.outer === 'none' ? look.top : (look.outerColour ?? mix(look.top, INK, 0.4));
    // Black hair still needs to show its lines.
    this.hair = mix(look.hairColour, '#8080a8', 0.12);
  }

  draw(): void {
    const { p, look } = this;
    const hair = HAIR[look.hair];
    const head = (draw: () => void) => p.at(HEAD.x, HEAD.y, draw);
    head(() => {
      if (hair.up && look.hat === 'none') this.locks(hair.up);
      if (!hair.back) return;
      p.shape(hair.back, { colour: mix(this.hair, '#201830', 0.36) });
      if (look.hair !== 'long') return;
      for (const side of sides) p.stroke([side * 72, 60, side * 82, 110, side * 72, 176], 3.2);
    });
    this.legs();
    this.arm(1);
    const hand = this.arm(-1);
    this.neck();
    this.torso();
    hand?.();
    head(() => this.head());
  }

  private skin(shade: Fill['shade'] = [], line = 3.4): Fill {
    return { colour: this.look.skin, shade, depth: 0.34, soft: 5, line };
  }

  // Legs and feet -----------------------------------------------------------------------------------

  private legs(): void {
    const { p, s, look } = this;
    const cloth = mix(look.trousers, '#a0a8d8', 0.14);
    for (const side of [1, -1] as const) {
      const foot = M + side * (side > 0 ? 94 : 80);
      const base = side > 0 ? 948 : 934;
      this.shoe(foot, base, side);
      const hip = M + side * s.hip * 0.5;
      const knee = M + side * (s.hip * 0.62 + 16);
      const w = s.leg;
      const leg = tube([[hip, 490, w], [hip + side * 5, 580, w], [knee, 700, w * 0.84], [foot - side * 10, 820, w * 0.86], [foot - side * 4, base - 22, w * 0.98]]); // prettier-ignore
      p.shape(leg, {
        colour: cloth,
        shade: [
          tube([[hip + side * w * 0.1 + 32, 520, w * 0.4], [knee + 38, 700, w * 0.36], [foot + 38, 830, w * 0.36], [foot + 40, base, w * 0.36]]), // prettier-ignore
          `M${foot - 50} ${base - 84} Q${foot} ${base - 56} ${foot + 60} ${base - 96} V${base} H${foot - 50}Z`,
          `M${M - 70} 480 H${M + 70} V510 Q${M} 560 ${M - 70} 510Z`,
        ],
      });
      p.inside(leg, () => {
        // Folds behind the knee and over the shoe.
        p.stroke([knee - side * 30, 690, knee - side * 14, 706, knee + side * 8, 704], 4);
        p.stroke([knee + side * 32, 730, knee + side * 14, 740, knee, 762], 3.4);
        p.stroke([foot - side * 38, base - 70, foot - side * 18, base - 54, foot + side * 4, base - 58], 4); // prettier-ignore
        p.stroke([foot + side * 34, base - 96, foot + side * 20, base - 76, foot + side * 16, base - 52], 3.4); // prettier-ignore
      });
      // Pocket and side seam.
      p.stroke([M + side * s.hip * 0.62, 482, M + side * s.hip * 0.66, 520, M + side * (s.hip + 10), 546], 3.6); // prettier-ignore
    }
    p.stroke([M + 14, 484, M + 18, 520, M + 4, 544], 3);
  }

  private shoe(x: number, y: number, side: -1 | 1): void {
    const { p, look } = this;
    const colour = mix(look.shoes, '#ffffff', 0.08);
    const accent = this.outer;
    p.at(x, y, () => {
      p.shape('M-38 -30 C-44 -8 -44 8 -40 20 H52 C58 6 50 -6 34 -12 C24 -16 18 -24 16 -34Z', {
        colour,
        shade: ['M-46 6 H60 V22 H-46Z', 'M-46 -36 H20 V-22 H-46Z'],
      });
      p.shape('M8 -22 L24 -15 L6 10 H-12Z', { colour: accent, line: 3 });
      p.shape('M-43 12 H55 Q58 26 46 28 H-34 Q-44 28 -43 12Z', { colour: '#f4f2f0', shade: ['M-44 21 H60 V30 H-44Z'] }); // prettier-ignore
      p.stroke([30, -12, 34, -2, 32, 10], 3);
    }, { flip: side < 0 }); // prettier-ignore
  }

  // Arms --------------------------------------------------------------------------------------------

  /** Gives back anything that has to go on top of the body. */
  private arm(side: -1 | 1): (() => void) | undefined {
    const { p, s, look, pose } = this;
    const a = s.arm;
    const sx = M + side * (s.shoulder - a * 0.36);
    const does = side < 0 ? pose : pose === 'pockets' || pose === 'fist' ? 'pockets' : 'hang';
    const [elbow, wrist] = {
      hip: [[sx + side * 66, 400], [M + side * (s.waist + 22), 474]],
      fist: [[sx + side * 32, 414], [sx + side * 52, 318]],
      pockets: [[sx + side * 42, 410], [M + side * (s.hip + 6), 512]],
      hang: [[sx + side * 30, 412], [M + side * (s.hip + 40), 520]],
    }[does]; // prettier-ignore
    const short = look.outer === 'none' && (look.neck === 'crew' || look.neck === 'v');
    const rolled = look.outer === 'open';
    const top = [sx, 292, a * 1.08] as const;
    const mid = (from: readonly number[], to: readonly number[], t: number) => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t] as const; // prettier-ignore
    const slim = this.build === 'broad' ? 0.74 : 0.7;

    const shadeOf = (w: number) => [
      tube([[sx + w * 0.42, 296, w * 0.5], [elbow[0] + w * 0.42, elbow[1] + w * 0.2, w * 0.5], [wrist[0] + w * 0.36, wrist[1] + w * 0.3, w * 0.4]]), // prettier-ignore
    ];
    if (does === 'hang') this.hand('hang', wrist, side);
    if (short || rolled) {
      const joints = [[elbow[0], elbow[1], a * slim], [...mid(elbow, wrist, 0.5), a * 0.66], [wrist[0], wrist[1], a * 0.46]] as const; // prettier-ignore
      // Bent tightly, the arm above the elbow is all sleeve anyway.
      const forearm = does === 'fist' ? tube(joints, true) : tube([[sx, 300, a * 0.72], ...joints]);
      p.shape(forearm, this.skin(shadeOf(a * 0.8)));
      p.stroke([elbow[0] - side * a * 0.1, elbow[1] - a * 0.32, elbow[0] - side * a * 0.24, elbow[1] - a * 0.2, elbow[0] - side * a * 0.36, elbow[1] - a * 0.26], 3); // prettier-ignore
      const cuff = short ? mid([sx, 292], elbow, 0.62) : mid([sx, 292], elbow, 0.96);
      p.shape(tube([[...top], [...mid([sx, 292], cuff, 0.5), a * 1.1], [cuff[0], cuff[1], a * 1.16]], true), {
        colour: this.outer,
        shade: shadeOf(a),
      }); // prettier-ignore
      if (rolled) {
        const near = mid([sx, 292], elbow, 0.82);
        p.shape(tube([[near[0], near[1], a * 1.2], [cuff[0], cuff[1], a * 1.24]]), { colour: mix(this.outer, '#ffffff', 0.22) }); // prettier-ignore
      }
      if (side < 0) {
        const [band, end] = [mid(elbow, wrist, 0.74), mid(elbow, wrist, 0.9)];
        p.shape(
          tube([
            [...band, a * 0.66],
            [...end, a * 0.6],
          ]),
          { colour: '#ecc048', line: 3.4 },
        );
      }
    } else {
      const lower = [...mid(elbow, wrist, 0.6), a * 0.9] as const;
      const end = [wrist[0], wrist[1], a * 0.72] as const;
      const bend = [elbow[0], elbow[1], a * 0.98] as const;
      const upper = [top, [...mid([sx, 292], elbow, 0.55), a * 1.06], bend] as const;
      // A tightly bent arm is drawn as two pieces, or its inside would fold over itself.
      const sleeve = tube(does === 'fist' ? upper : [...upper, lower, end], true);
      p.shape(sleeve, { colour: this.outer, shade: shadeOf(a) });
      if (does === 'fist') p.shape(tube([bend, lower, end], true), { colour: this.outer, shade: shadeOf(a) }); // prettier-ignore
      const inner = [elbow[0] - side * a * 0.2, elbow[1] - a * 0.3] as const;
      p.stroke([inner[0], inner[1], inner[0] + side * a * 0.2, inner[1] + a * 0.12, inner[0] + side * a * 0.46, inner[1] + a * 0.1], 3.6); // prettier-ignore
      p.stroke([inner[0] - side * 2, inner[1] + 12, inner[0] + side * a * 0.16, inner[1] + a * 0.4, inner[0] + side * a * 0.4, inner[1] + a * 0.46], 3); // prettier-ignore
      const near = mid(elbow, wrist, 0.84);
      p.shape(tube([[near[0], near[1], a * 0.84], [wrist[0], wrist[1], a * 0.74]]), { colour: look.neck === 'collar' ? mix(this.outer, '#ffffff', 0.3) : mix(this.outer, INK, 0.18) }); // prettier-ignore
    }
    if (does === 'fist') this.hand('fist', wrist, side);
    return does === 'hip' ? () => this.hand('hip', wrist, side) : undefined;
  }

  private hand(kind: 'hip' | 'fist' | 'hang', [x, y]: readonly number[], side: -1 | 1): void {
    const { p } = this;
    const size = { soft: 0.86, even: 0.95, broad: 1.1 }[this.build];
    // Drawn for the left of the picture, and turned over for the right.
    const flip = side > 0;
    if (kind === 'fist') {
      p.at(x, y, () => {
        p.shape('M-13 12 L-24 -12 C-28 -34 -18 -44 0 -44 C18 -44 28 -34 25 -14 L14 12Z', this.skin(['M8 -50 L16 14 H40 V-50Z'])); // prettier-ignore
        for (const [i, high] of [-41, -46, -45, -40].entries()) {
          const at = -25 + i * 12.6;
          p.shape(`M${at} ${high + 7} Q${at + 6} ${high - 5} ${at + 12.6} ${high + 7} V-18 Q${at + 6} -10 ${at} -18Z`, this.skin([`M${at - 1} -24 H${at + 14} V-8 H${at - 1}Z`], 3)); // prettier-ignore
        }
        p.shape('M27 -12 C22 -26 6 -27 -10 -24 C-19 -21 -18 -11 -9 -11 C0 -11 6 -10 10 -4 C16 2 24 -2 27 -12Z', this.skin([], 3)); // prettier-ignore
      }, { size, flip, turn: flip ? -0.12 : 0.12 }); // prettier-ignore
    } else if (kind === 'hip') {
      p.at(x, y, () => {
        p.shape('M-14 -14 C2 -20 20 -14 34 -2 C42 6 44 20 36 26 C22 32 -2 24 -16 14Z', this.skin(['M-16 8 Q14 14 46 14 V34 H-16Z'])); // prettier-ignore
        p.stroke([40, 8, 28, 6, 18, 0], 3);
        p.stroke([40, 18, 28, 16, 16, 9], 3);
      }, { size, flip }); // prettier-ignore
    } else {
      p.at(x, y, () => {
        p.shape('M-13 -10 C-20 10 -20 28 -12 44 C-6 54 8 54 12 44 C18 30 16 8 12 -10Z', this.skin(['M2 -10 Q6 20 -4 54 H20 V-10Z'])); // prettier-ignore
        p.stroke([-4, 48, -6, 38, -5, 26], 3);
        p.stroke([5, 48, 4, 38, 4, 28], 3);
        p.shape('M10 -4 C22 4 24 20 18 30 C12 34 10 24 8 16Z', this.skin([], 3.4));
      }, { size, flip, turn: flip ? -0.1 : 0.1 }); // prettier-ignore
    }
  }

  // Body --------------------------------------------------------------------------------------------

  private neck(): void {
    const { p, s } = this;
    const n = s.neck;
    p.shape(`M${M - n} 200 V250 Q${M - n - 6} 262 ${M - n - 22} 268 L${M} 350 L${M + n + 22} 268 Q${M + n + 6} 262 ${M + n} 250 V200Z`, this.skin([`M${M - 60} 190 H${M + 60} V240 Q${M + 20} 262 ${M - 60} 232Z`])); // prettier-ignore
    if (this.look.neck !== 'collar' && this.look.neck !== 'v') return;
    p.stroke([M - 26, 276, M - 14, 278, M - 4, 288], 3);
    p.stroke([M + 26, 276, M + 14, 278, M + 6, 288], 3);
  }

  private torso(): void {
    const { p, s, look, outer } = this;
    const { neck: n, shoulder: w, waist, hip } = s;
    const low =
      look.neck === 'v' ? 334 : look.neck === 'collar' ? 318 : look.neck === 'turtle' ? 270 : 292;
    const hem = 498;
    /** The body, open at the neck. */
    const trunk = (half: number, dip: number) =>
      `M${M - n - 12} 260 Q${M - half * 0.76} 268 ${M - half + 6} 282 Q${M - half - 4} 296 ${M - half + 4} 330 Q${M - waist - 3} 400 ${M - waist - 2} 430 Q${M - hip - 4} 466 ${M - hip - 5} ${hem} Q${M} ${hem + 16} ${M + hip + 5} ${hem} Q${M + hip + 4} 466 ${M + waist + 2} 430 Q${M + waist + 3} 400 ${M + half - 4} 330 Q${M + half + 4} 296 ${M + half - 6} 282 Q${M + half * 0.76} 268 ${M + n + 12} 260 Q${M + (look.neck === 'v' ? 6 : n + 4)} ${dip - 6} ${M} ${dip} Q${M - (look.neck === 'v' ? 6 : n + 4)} ${dip - 6} ${M - n - 12} 260Z`;
    const shadow = [
      `M${M + w * 0.5} 262 Q${M + w * 0.42} 380 ${M + waist * 0.6} 430 Q${M + hip * 0.5} 470 ${M + hip * 0.6} 520 H${M + 140} V262Z`,
      `M${M - 60} 240 H${M + 70} V280 Q${M + 10} 320 ${M - 60} 276Z`,
    ];
    const smart = look.outer === 'jacket' && look.neck === 'collar';
    p.shape(trunk(w, low), {
      colour: smart ? mix(look.top, '#ffffff', 0.7) : look.top,
      shade: shadow,
    });
    const seam = mix(look.top, INK, 0.2);

    if (look.outer === 'none') {
      // Creases from the arms and at the waist.
      p.stroke([M - w + 8, 334, M - w + 24, 344, M - w + 40, 342], 3.6);
      p.stroke([M + w - 8, 336, M + w - 26, 350, M + w - 44, 350], 3.6);
      p.stroke([M - waist, 430, M - waist + 20, 440, M - waist + 34, 436], 3.4);
      p.stroke([M + waist, 424, M + waist - 16, 442, M + waist - 38, 446], 3.4);
      if (look.neck === 'hood' || look.neck === 'turtle') {
        p.shape(`M${M - hip - 6} ${hem - 14} Q${M} ${hem + 2} ${M + hip + 6} ${hem - 14} V${hem + 6} Q${M} ${hem + 22} ${M - hip - 6} ${hem + 6}Z`, { colour: seam }); // prettier-ignore
      }
      if (look.neck === 'hood') {
        const [t, u] = [waist * 0.5, waist * 0.84];
        p.shape(`M${M - t} 408 H${M + t} L${M + u} 462 V486 Q${M} 496 ${M - u} 486 V462Z`, { colour: look.top, shade: [`M${M + t * 0.4} 400 V500 H${M + 100} V400Z`], line: 3.6 }); // prettier-ignore
      }
      if (look.neck === 'crew') {
        // A stripe across the chest.
        p.inside(trunk(w, low), () => {
          p.shape(`M${M - 120} 352 Q${M} 372 ${M + 120} 352 V384 Q${M} 404 ${M - 120} 384Z`, { colour: mix(look.top, '#ffffff', 0.72), shade: shadow, line: 3.4 }); // prettier-ignore
        });
        this.p.c.stroke(new Path2D(trunk(w, low)));
      }
    }
    this.collar(low, seam);
    if (look.outer !== 'none') this.jacket(outer, shadow);
    if (look.neck === 'hood') this.hood();
    if (look.neck === 'collar') this.points();
  }

  private collar(low: number, seam: string): void {
    const { p, s, look } = this;
    const n = s.neck;
    if (look.neck === 'crew') {
      p.shape(`M${M - n - 14} 258 Q${M - n - 2} ${low - 2} ${M} ${low + 2} Q${M + n + 2} ${low - 2} ${M + n + 14} 258 L${M + n + 4} 254 Q${M + n - 4} ${low - 14} ${M} ${low - 10} Q${M - n + 4} ${low - 14} ${M - n - 4} 254Z`, { colour: seam, line: 3.4 }); // prettier-ignore
    }
    if (look.neck === 'v') {
      p.shape(`M${M - n - 15} 258 Q${M - 14} 300 ${M} ${low + 6} Q${M + 14} 300 ${M + n + 15} 258 L${M + n + 5} 256 Q${M + 8} 296 ${M} ${low - 10} Q${M - 8} 296 ${M - n - 5} 256Z`, { colour: seam, line: 3.4 }); // prettier-ignore
    }
    if (look.neck === 'turtle') {
      p.shape(`M${M - n - 6} 232 Q${M} 246 ${M + n + 6} 232 Q${M + n + 9} 252 ${M + n + 16} 264 Q${M} 296 ${M - n - 16} 264 Q${M - n - 9} 252 ${M - n - 6} 232Z`, { colour: look.top, shade: [`M${M - 60} 226 H${M + 60} V246 Q${M} 262 ${M - 60} 240Z`, `M${M + 14} 230 H${M + 60} V300 H${M + 8}Z`] }); // prettier-ignore
      p.stroke([M - n - 8, 250, M, 266, M + n + 8, 250], 3);
    }
    if (look.neck === 'collar' && look.outer === 'none') {
      p.stroke([M, low, M + 2, 420, M, 506], 3.6, INK, 1, 1);
      for (const y of [346, 388, 430, 472]) {
        p.shape(`M${M + 5} ${y} a4.4 4.4 0 1 0 8.8 0 a4.4 4.4 0 1 0 -8.8 0Z`, { colour: '#fbf8f2', line: 2.4 }); // prettier-ignore
      }
    }
  }

  private jacket(colour: string, shadow: string[]): void {
    const { p, s, look } = this;
    const { neck: n, shoulder: w, waist, hip } = s;
    const smart = look.outer === 'jacket' && look.neck === 'collar';
    const hem = 512;
    const gap = look.outer === 'open' ? 34 : 24;
    if (smart) {
      p.shape(`M${M - 8} 312 H${M + 8} L${M + 12} 440 L${M} 460 L${M - 12} 440Z`, { colour: '#c43c50', shade: [`M${M + 2} 300 H${M + 20} V470 H${M + 2}Z`], line: 3.4 }); // prettier-ignore
      p.shape(`M${M - 10} 296 H${M + 10} L${M + 7} 316 H${M - 7}Z`, { colour: '#c43c50', line: 3.4 }); // prettier-ignore
    }
    for (const side of sides) {
      const x = (v: number) => M + side * v;
      const front = `M${x(n + 8)} 256 Q${x(w * 0.76)} 266 ${x(w - 4)} 280 Q${x(w + 6)} 296 ${x(w - 1)} 334 Q${x(waist + 8)} 400 ${x(waist + 7)} 430 Q${x(hip + 9)} 466 ${x(hip + 11)} ${hem} L${x(gap + 6)} ${hem + 8} Q${x(gap - 4)} 420 ${x(gap - 4)} 350 Q${x(gap - 2)} 300 ${x(n + 8)} 256Z`;
      p.shape(front, {
        colour,
        shade: side > 0 ? shadow : [`M${x(w * 0.84)} 300 Q${x(waist * 0.8)} 400 ${x(waist * 0.7)} 440 L${x(hip * 0.7)} 530 H${x(150)} V300Z`], // prettier-ignore
      });
      p.stroke([x(w - 6), 338, x(w - 22), 350, x(w - 38), 348], 3.6);
      p.stroke([x(waist + 5), 430, x(waist - 10), 444, x(waist - 24), 442], 3.4);
      p.stroke([x(waist + 2), 462, x(waist - 8), 470, x(waist - 22), 488], 3.6, INK, 0.8, 0.8);
      if (look.outer === 'jacket') {
        p.shape(`M${x(n + 6)} 252 Q${x(n + 26)} 258 ${x(n + 32)} 274 L${x(n + 24)} 312 L${x(n + 34)} 318 L${x(gap - 2)} 392 Q${x(gap - 6)} 330 ${x(n + 6)} 252Z`, { colour: mix(colour, '#ffffff', 0.1), shade: side > 0 ? [`M${x(gap)} 300 L${x(n + 40)} 250 V400 H${x(gap - 8)}Z`] : [], line: 3.8 }); // prettier-ignore
      } else {
        p.shape(`M${x(n + 2)} 244 Q${x(n + 24)} 250 ${x(n + 34)} 272 L${x(n + 20)} 304 Q${x(n + 8)} 280 ${x(n + 2)} 244Z`, { colour: mix(colour, '#ffffff', 0.14), line: 3.8 }); // prettier-ignore
        p.shape(`M${x(gap + 14)} 344 L${x(w - 20)} 340 L${x(w - 23)} 374 L${x(gap + 12)} 378Z`, { colour, shade: [`M${M - 200} 338 H${M + 200} V352 H${M - 200}Z`], line: 3.2 }); // prettier-ignore
        for (const y of [330, 392, 454]) p.shape(`M${x(gap + 4) - 3} ${y} a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0Z`, { colour: '#f0d890', line: 2 }); // prettier-ignore
      }
    }
  }

  private hood(): void {
    const { p, s, look } = this;
    const n = s.neck;
    p.shape(`M${M - n - 2} 238 C${M - n - 36} 240 ${M - n - 50} 268 ${M - n - 32} 286 C${M - n - 14} 306 ${M - 14} 322 ${M} 322 C${M + 14} 322 ${M + n + 14} 306 ${M + n + 32} 286 C${M + n + 50} 268 ${M + n + 36} 240 ${M + n + 2} 238 C${M + n + 6} 268 ${M + 12} 294 ${M} 296 C${M - 12} 294 ${M - n - 6} 268 ${M - n - 2} 238Z`, { colour: look.top, shade: [`M${M + 6} 290 Q${M + n + 14} 270 ${M + n + 14} 236 H${M + 100} V340 H${M + 6}Z`] }); // prettier-ignore
    p.stroke([M - n - 30, 256, M - n - 28, 280, M - n - 8, 296], 3.2);
    p.stroke([M + n + 30, 256, M + n + 28, 280, M + n + 8, 296], 3.2);
    for (const side of sides) {
      const x = M + side * 15;
      p.shape(tube([[x, 314, 5], [x + side * 3, 340, 5], [x + side, side < 0 ? 372 : 362, 6]]), { colour: '#f6f2ea', line: 2.8 }); // prettier-ignore
    }
  }

  /** The points of a shirt collar. */
  private points(): void {
    const { p, s, look } = this;
    const n = s.neck;
    const colour = look.outer === 'none' ? mix(look.top, '#ffffff', 0.18) : mix(look.top, '#ffffff', 0.7); // prettier-ignore
    for (const side of sides) {
      const x = (v: number) => M + side * v;
      p.shape(`M${x(n - 1)} 234 Q${x(n + 16)} 244 ${x(n + 24)} 262 L${x(n + 6)} 306 L${x(0)} 296 Q${x(n - 4)} 270 ${x(n - 1)} 234Z`, { colour, shade: side > 0 ? [`M${x(n + 2)} 230 L${x(n + 40)} 260 V310 H${x(6)}Z`] : [], line: 3.8 }); // prettier-ignore
    }
  }

  // Head --------------------------------------------------------------------------------------------

  private locks(d: string): void {
    this.p.shape(d, {
      colour: this.hair,
      shade: ['M34 -160 Q92 -60 70 120 H140 V-160Z'],
      light: [],
    });
  }

  private head(): void {
    const { p, look, build } = this;
    const hair = HAIR[look.hair];
    // Turned a little to the left of the picture, so more of the far ear shows.
    p.shape('M-56 -10 C-66 -20 -74 -12 -72 4 C-70 18 -62 26 -54 22Z', this.skin());
    p.shape('M54 -12 C66 -26 82 -18 79 4 C77 20 66 30 54 26Z', this.skin(['M50 -10 L68 -8 L62 20 L50 30Z'])); // prettier-ignore
    p.stroke([72, -8, 62, -8, 64, 10], 3);
    const jaw = { soft: [42, 12, 71], even: [46, 17, 73], broad: [51, 25, 76] }[build];
    const [j, c, low] = jaw;
    const face = `M-60 -36 C-62 -4 -59 18 ${-j - 5} 36 C${-j + 8} 54 ${-c - 12} ${low - 4} ${-c - 4} ${low - 1} Q-5 ${low + 4} ${c - 6} ${low - 1} C${c + 6} ${low - 4} ${j - 6} 56 ${j + 4} 38 C58 20 62 -4 60 -36 C60 -82 36 -98 0 -98 C-36 -98 -60 -82 -60 -36Z`;
    const under = ['short', 'swept', 'long', 'bob', 'curly', 'ponytail'].includes(look.hair) || look.hat !== 'none'; // prettier-ignore
    p.shape(face, this.skin([
      'M40 -60 Q52 0 30 44 Q14 66 -10 78 H70 V-60Z',
      ...(under ? ['M-70 -110 H70 V-22 Q40 -14 10 -24 Q-20 -12 -70 -26Z'] : []),
    ])); // prettier-ignore
    this.p.inside(face, () => {
      this.p.c.fillStyle = mix(look.skin, '#f0504c', 0.55);
      this.p.c.globalAlpha = build === 'broad' ? 0.16 : 0.3;
      for (const x of [-42, 33]) this.p.c.fill(new Path2D(`M${x - 12} 30 a12 6.5 0 1 0 24 0 a12 6.5 0 1 0 -24 0Z`)); // prettier-ignore
    });
    if (look.faceHair !== 'none') this.beard(face);
    this.features();
    if (hair.front) this.top();
    this.brows();
    if (look.eyes === 'glasses') this.glasses();
    this.hat();
  }

  private top(): void {
    const { p, look } = this;
    const { front, strands, shine = [] } = HAIR[look.hair];
    const draw = () => {
      if (look.hair === 'buzz') {
        p.shape(front!, { colour: mix(this.hair, look.skin, 0.22), shade: ['M30 -120 Q58 -60 50 20 H90 V-120Z'], light: shine, glow: mix(this.hair, '#ffe4c0', 0.36), line: 3.4 }); // prettier-ignore
        return;
      }
      p.shape(front!, {
        colour: this.hair,
        shade: ['M34 -130 Q66 -70 48 90 H110 V-130Z'],
        light: shine,
        glow: mix(this.hair, '#ffe4c0', 0.42),
      });
      for (const s of strands) p.stroke(s, 3.2);
    };
    if (look.hat === 'none') return draw();
    // Only what shows below the hat.
    const below = look.hat === 'trilby' ? -46 : -42;
    p.inside(`M-64 ${below} Q0 ${below - 16} 66 ${below} L130 -10 V220 H-130 V-10Z`, draw);
  }

  private features(): void {
    const { p, look, mood, build } = this;
    p.stroke([-11, 24, -17, 34, -9, 37], 3.2);
    const lip = mix(look.skin, '#5c1430', 0.8);
    if (mood === 'warm') {
      p.stroke([-26, 47, -14, 58, 4, 60, 17, 45], 3.8, INK, 0.3, 0.4);
      p.stroke([15, 42, 19, 43, 20, 47], 2.8);
    } else if (mood === 'glad') {
      p.shape('M-27 47 Q-6 54 17 45 Q12 66 -5 67 Q-22 66 -27 47Z', {
        colour: '#a83848',
        line: 3.4,
      });
      p.inside('M-27 47 Q-6 54 17 45 Q12 66 -5 67 Q-22 66 -27 47Z', () => {
        p.shape('M-30 44 H20 V52 Q-6 58 -30 53Z', { colour: '#fffdf8', line: 0 });
      });
      p.stroke([-30, 46, -6, 55, 20, 43], 4);
    } else if (mood === 'smug') {
      p.stroke([-24, 53, -4, 62, 20, 45], 4, INK, 0.2, 0.5);
      p.stroke([-8, 65, -3, 66, 2, 64], 2.6, lip);
    } else {
      p.stroke([-22, 55, -5, 50, 13, 55], 4, INK, 0.3, 0.3);
      p.stroke([-9, 63, -4, 64, 1, 62], 2.6, lip);
    }
    if (look.eyes === 'shades') return this.shades();
    const iris = eyesOf(look);
    const tall = { soft: 0.98, even: 0.92, broad: 0.84 }[build] * (look.eyes === 'round' ? 1.1 : 1);
    const wide = build === 'soft' ? 1 : 0.94;
    const lid = { warm: 2, glad: 0, smug: 5, stern: 5 }[mood];
    for (const [x, side] of [
      [-33, -1],
      [23, 1],
    ] as const) {
      // Drawn for the right eye and turned over for the left, apart from the light in it.
      p.at(x, 0, () => {
        const { c } = p;
        const eye = 'M-15 6 C-15 -12 -8 -21 3 -21 C13 -20 17 -9 15 5 C13 17 6 21 -1 21 C-9 21 -14 15 -15 6Z';
        c.save();
        c.scale(side * wide, tall);
        p.shape(eye, { colour: '#fffefb', line: 0 });
        p.inside(eye, () => {
          p.shape('M-11.6 0 a11.6 21 0 1 0 23.2 0 a11.6 21 0 1 0 -23.2 0Z', { colour: iris.base, line: 2.6 });
          p.inside('M-11.6 0 a11.6 21 0 1 0 23.2 0 a11.6 21 0 1 0 -23.2 0Z', () => {
            p.shape('M-12 -20 H12 V-2 Q0 4 -12 -2Z', { colour: mix(iris.base, INK, 0.62), line: 0 });
            p.shape('M-7 14 a7 5 0 1 0 14 0 a7 5 0 1 0 -14 0Z', { colour: mix(iris.base, '#ffffff', 0.42), line: 0 }); // prettier-ignore
            p.shape('M-5 1 a5 9 0 1 0 10 0 a5 9 0 1 0 -10 0Z', { colour: INK, line: 0 });
          });
          if (lid) p.shape(`M-20 -26 H20 V${-19 + lid} Q0 ${-24 + lid} -20 ${-12 + lid}Z`, { colour: look.skin, line: 0 }); // prettier-ignore
        });
        p.stroke([-17, 1 + lid, -16, -17 + lid, -4, -25 + lid, 5, -23 + lid], 5, INK, 0.2, 1);
        p.stroke([3, -23.4 + lid, 13, -22 + lid, 18, -13 + lid, build === 'soft' ? 21 : 17, build === 'soft' ? -8 : 0], build === 'soft' ? 7 : 5.4, INK, 0.9, 0.3); // prettier-ignore
        if (build === 'soft') p.stroke([13, -17 + lid, 19, -19 + lid, 24, -22 + lid], 4, INK, 1, 0);
        p.stroke([-6, 21, 2, 23.5, 10, 18], 3);
        c.restore();
        p.shape(`M-7 ${-7 + lid * 0.6} a3.9 6.4 0 1 0 7.8 0 a3.9 6.4 0 1 0 -7.8 0Z`, { colour: '#ffffff', line: 0 }); // prettier-ignore
        p.shape('M2.4 11 a2.2 2.8 0 1 0 4.4 0 a2.2 2.8 0 1 0 -4.4 0Z', { colour: '#ffffff', line: 0 });
      }); // prettier-ignore
    }
  }

  private brows(): void {
    const { p, look, mood, build } = this;
    if (look.eyes === 'shades') return;
    const colour = look.hair === 'bald' && look.faceHair === 'none' ? mix(look.skin, INK, 0.6) : mix(this.hair, INK, 0.75); // prettier-ignore
    const thick = { soft: 4.4, even: 5.4, broad: 7.6 }[build];
    const [inner, outer] = {
      warm: [-35, -36],
      glad: [-34, -36],
      smug: [-28, -38],
      stern: [-26, -37],
    }[mood];
    const raise = mood === 'smug' ? 6 : 0;
    p.stroke([-18, inner, -34, outer - 6, -52, outer + 6], thick, colour, 0.8, 0.1);
    p.stroke([9, inner - raise, 26, outer - 7 - raise, 44, outer + 5 - raise], thick, colour, 0.8, 0.1); // prettier-ignore
  }

  private shades(): void {
    const { p } = this;
    for (const x of [-34, 24]) {
      p.shape(`M${x - 25} -18 H${x + 25} Q${x + 26} 18 ${x + 4} 20 H${x - 6} Q${x - 26} 18 ${x - 25} -18Z`, { colour: '#34304c', light: [`M${x - 14} -20 H${x + 2} L${x - 10} 24 H${x - 26}Z`, `M${x + 8} -20 H${x + 13} L${x + 1} 24 H${x - 4}Z`] }); // prettier-ignore
    }
    p.stroke([-11, -12, -5, -17, 1, -12], 6, INK, 1, 1);
    p.stroke([48, -12, 56, -12, 62, -10], 6, INK, 1, 1);
  }

  private glasses(): void {
    const { p } = this;
    const { c } = p;
    for (const x of [-34, 24]) {
      const lens = new Path2D();
      lens.roundRect(x - 25, -24, 50, 48, 18);
      p.inside(lens, () => {
        c.globalAlpha = 0.34;
        c.fillStyle = '#ffffff';
        c.fill(new Path2D(`M${x + 6} -30 H${x + 18} L${x - 8} 30 H${x - 20}Z`));
      });
      c.strokeStyle = '#2c2440';
      c.lineWidth = 4.6;
      c.stroke(lens);
    }
    p.stroke([-10, -2, -5, -7, 0, -2], 5, '#2c2440', 1, 1);
    p.stroke([48, -4, 56, -6, 64, -6], 5, '#2c2440', 1, 1);
  }

  private beard(face: string): void {
    const { p, look } = this;
    const edge = 'M-72 -8 L-57 -4 C-54 26 -44 40 -30 42 Q-6 32 20 41 C38 38 50 24 56 -6 L72 -8 V100 H-72Z'; // prettier-ignore
    const colour = this.hair;
    if (look.faceHair === 'stubble') {
      p.inside(face, () => {
        p.c.globalAlpha = 0.24;
        p.shape(edge, { colour, line: 0 });
      });
      return;
    }
    if (look.faceHair === 'bigbeard') {
      p.shape(bent([[-57, -4], [-62, 50, -0.08], [-52, 88, 0.06], [-36, 100, 0.06], [-32, 118, 0.04], [-14, 118, 0.08], [-2, 134, 0.06], [12, 118, 0.08], [30, 114, 0.06], [36, 98, 0.06], [54, 84, 0.06], [62, 46, 0.06], [57, -4, 0.06], [20, 41, 0.24], [-6, 34, 0.06], [-30, 42, 0.06]]), { colour, shade: ['M20 40 Q30 90 0 140 H90 V0 H56Z'] }); // prettier-ignore
      for (const s of [[-30, 76, -30, 92, -22, 106], [-4, 82, -4, 100, -2, 116], [24, 76, 26, 92, 18, 104]]) p.stroke(s, 3.2); // prettier-ignore
      return;
    }
    p.inside(face, () => p.shape(edge, { colour, shade: ['M26 30 Q20 60 -8 80 H80 V-10 H56Z'], line: 3.4 })); // prettier-ignore
    p.c.lineWidth = 4;
    p.c.strokeStyle = INK;
    p.c.stroke(new Path2D(face));
  }

  private hat(): void {
    const { p, look } = this;
    if (look.hat === 'none') return;
    const colour = look.hatColour ?? look.top;
    const dark = ['M24 -140 Q66 -90 58 -20 H110 V-150Z'];
    const shine = ['M-52 -70 Q-44 -106 -12 -118 Q-34 -96 -38 -66Z'];
    if (look.hat === 'beanie') {
      p.shape('M-15 -133 a17 16 0 1 0 34 0 a17 16 0 1 0 -34 0Z', { colour: mix(colour, '#ffffff', 0.5), shade: ['M4 -150 Q14 -130 -4 -116 H24 V-150Z'] }); // prettier-ignore
      p.shape('M-68 -54 C-72 -142 74 -142 70 -54Z', {
        colour,
        shade: dark,
        light: shine,
        glow: mix(this.hair, '#ffe4c0', 0.42),
      });
      for (const x of [-34, 0, 34]) p.stroke([x * 0.5, -116, x * 1.05, -100, x * 1.1, -70], 3);
      p.shape('M-71 -66 Q0 -90 73 -66 Q79 -46 72 -34 Q0 -58 -70 -34 Q-78 -46 -71 -66Z', { colour: mix(colour, '#ffffff', 0.14), shade: dark }); // prettier-ignore
      for (const x of [-52, -32, -12, 10, 32, 53]) p.stroke([x, -72 - (52 - Math.abs(x)) * 0.12, x + 1, -58, x, -48 - (52 - Math.abs(x)) * 0.1], 2.8, INK, 0.6, 0.6); // prettier-ignore
    }
    if (look.hat === 'cap') {
      p.shape('M-66 -44 C-72 -140 74 -140 69 -44Z', {
        colour,
        shade: dark,
        light: shine,
        glow: mix(this.hair, '#ffe4c0', 0.42),
      });
      p.stroke([0, -115, -34, -104, -38, -62], 3);
      p.stroke([4, -115, 40, -104, 42, -62], 3);
      p.shape('M-8 -116 a9 5 0 1 0 18 0 a9 5 0 1 0 -18 0Z', { colour, line: 3.4 });
      // Our own mark: a star.
      p.shape(bent([[-4, -100], [2, -87], [16, -86], [6, -76], [10, -62], [-4, -69], [-18, -62], [-14, -76], [-24, -86], [-10, -87]]), { colour: '#fbf6ea', line: 3 }); // prettier-ignore
      p.shape('M-70 -50 Q-10 -72 66 -50 Q58 -34 30 -36 Q-30 -40 -78 -22 Q-96 -26 -70 -50Z', { colour: mix(colour, INK, 0.12), shade: ['M-90 -24 Q-30 -46 66 -44 V-20 H-90Z'] }); // prettier-ignore
    }
    if (look.hat === 'trilby') {
      p.shape('M-60 -56 C-64 -110 -46 -140 -20 -132 Q0 -122 22 -134 C50 -140 66 -110 62 -56Z', { colour, shade: dark, light: shine, glow: mix(this.hair, '#ffe4c0', 0.42) }); // prettier-ignore
      p.stroke([-14, -128, 0, -112, 4, -96], 3.4);
      p.shape('M-62 -78 Q0 -62 64 -78 L65 -52 Q0 -36 -63 -52Z', { colour: mix(colour, INK, 0.6) });
      p.shape('M-104 -56 Q-50 -62 0 -50 Q52 -62 106 -58 Q92 -28 2 -30 Q-88 -26 -104 -56Z', { colour, shade: ['M-110 -44 Q0 -30 110 -46 V-20 H-110Z'] }); // prettier-ignore
    }
  }
}

/** Draws somebody on a canvas whose units are the sheet's. Everyone in a story has their own way of standing. */
export function drawPerson(c: Ctx, look: Look, mood?: Mood): void {
  const n = hash(JSON.stringify(look));
  const feeling = mood ?? (['warm', 'smug', 'glad', 'stern'] as const)[n % 4];
  const own = ({ soft: 'hip', broad: 'fist', even: 'pockets' } as const)[buildOf(look)];
  new Person(
    c,
    look,
    feeling,
    mood ? own : (['hip', 'fist', 'pockets'] as const)[(n >>> 4) % 3],
  ).draw();
}
