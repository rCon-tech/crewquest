import { mix, type Ctx } from '../stage/pixels';
import { wearing, type Design, type Wearing } from './design';
import { earrings, ears, face, overFace } from './face';
import { HAIR, OFF_FACE } from './hair';
import { BELOW_HAT, covers, hat, hatBehind } from './hats';
import { bent, INK, Limb, Pen, poly, shadowOf, skinShadow, type Joint, type Point } from './pen'; // prettier-ignore

/**
 * Draws anyone from head to foot, from their look, like a character sheet for a TV cartoon. Everything
 * is placed on a sheet 480 wide and 1000 tall, and can be drawn at any size.
 */

export const SHEET = { w: 480, h: 1000 };
/** How much of them to show. */
export const CROPS = {
  full: { x: 0, y: 0, w: 480, h: 1000 },
  half: { x: 20, y: 0, w: 440, h: 560 },
  bust: { x: 50, y: 10, w: 380, h: 380 },
  head: { x: 100, y: 20, w: 280, h: 280 },
  face: { x: 155, y: 90, w: 170, h: 170 },
  body: { x: 60, y: 240, w: 360, h: 360 },
  legs: { x: 60, y: 510, w: 360, h: 360 },
  feet: { x: 60, y: 790, w: 350, h: 210 },
};
export type Crop = keyof typeof CROPS;

/** For something small and stiff, like a shirt collar. */
const CRISP = { bend: 7, tip: 6, in: 3 };

const M = 240;
/** Where the point between the eyes goes. */
const HEAD = { x: 243, y: 164 };
const HEM = 534;

type Frame = { neck: number; shoulder: number; chest: number; waist: number; hip: number; arm: number; leg: number }; // prettier-ignore
const FRAMES: Record<Wearing['build'], Frame> = {
  soft: { neck: 19, shoulder: 76, chest: 65, waist: 55, hip: 69, arm: 0.86, leg: 0.94 },
  even: { neck: 23, shoulder: 88, chest: 77, waist: 68, hip: 73, arm: 1, leg: 1 },
  broad: { neck: 31, shoulder: 104, chest: 94, waist: 83, hip: 80, arm: 1.24, leg: 1.1 },
};
/** How tall they stand. Heads stay the same size, so it's the legs that change. */
const HEIGHTS: Record<Wearing['height'], number> = { short: -54, medium: 0, tall: 34 };

/** Locs, from root to tip. */
const ROPES = {
  behind: [[-60, -20, -84, 50, -84, 110], [-44, 0, -66, 70, -64, 130], [-26, 20, -44, 90, -42, 136], [62, -20, 86, 50, 88, 112], [46, 0, 68, 70, 68, 132], [28, 20, 46, 90, 46, 138]], // prettier-ignore
  front: [[-62, -56, -78, -4, -80, 58], [70, -52, 82, 0, 86, 62], [-50, -78, -72, -30, -66, 30], [60, -72, 74, -26, 72, 34], [10, -92, -34, -76, -52, -14], [18, -94, -12, -76, -30, -28], [20, -94, 48, -76, 54, -18], [20, -96, 30, -72, 32, -36]], // prettier-ignore
};

const sides = [-1, 1] as const;
type Side = (typeof sides)[number];
const between = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; // prettier-ignore

type Arm = {
  side: Side;
  shoulder: Point;
  elbow: Point;
  wrist: Point;
  hand: 'hang' | 'fist' | 'hip' | 'open' | 'none';
  /** Bent back up on itself, so the forearm goes over the body. */
  raised: boolean;
};

class Person {
  private readonly f: Frame;
  private readonly hair: string;
  private readonly dark: string;
  private readonly arms: Arm[];
  /** How far down everything moves for someone short, so their feet stay where they are. */
  private readonly drop: number;

  constructor(
    private readonly p: Pen,
    private readonly d: Wearing,
  ) {
    this.f = FRAMES[d.build];
    this.drop = -HEIGHTS[d.height];
    this.dark = skinShadow(d.skin);
    // Black hair still needs to show its shadows.
    this.hair = mix(d.hairColour, '#7070a0', 0.14);
    this.arms = sides.map((side) => this.armOf(side));
  }

  draw(): void {
    const { p, d, drop } = this;
    const up = (draw: () => void) => p.at(0, drop, draw);
    up(() => {
      if (d.bag === 'backpack') this.backpack();
      p.at(HEAD.x, HEAD.y, () => this.behindHead());
      if (d.outer === 'coat') this.tails();
    });
    this.legs();
    up(() => {
      for (const a of this.arms) this.upperArm(a);
      this.neck();
      this.top();
      this.outer();
      this.neckwear();
      this.straps();
      for (const a of this.arms) if (a.raised || a.hand === 'hip') this.forearm(a);
      p.at(HEAD.x, HEAD.y, () => this.head());
    });
  }

  private skin(shade: (Path2D | string)[] = []) {
    return { dark: this.dark, shade };
  }

  // Legs and feet -----------------------------------------------------------------------------------

  private legs(): void {
    const { p, d, f, drop } = this;
    const high = d.footwear === 'hightops' || d.footwear === 'boots';
    const bare = d.legwear === 'shorts' || d.legwear === 'skirt';
    const top = 520 + drop;
    for (const side of [1, -1] as const) {
      const foot = M + side * (side > 0 ? 82 : 86);
      const floor = side > 0 ? 974 : 964;
      const hip = M - 4 + side * f.hip * 0.5;
      const knee = M + side * (f.hip * 0.5 + 24);
      const kneeY = 716 + drop * 0.55;
      const loose = { jeans: 1, cargos: 1.14, joggers: 1.02, slim: 0.8, shorts: 1.12, skirt: 0.8 }[d.legwear]; // prettier-ignore
      const w = 41 * f.leg;

      if (bare) {
        this.shoe(foot, floor, side, 'behind');
        const s = 24 * f.leg;
        const leg = new Limb([[hip, top + 60, s * 1.4, s * 1.4], [knee - side * 3, kneeY, s, s], [knee + side * 4, kneeY + 70, s * (side < 0 ? 1.12 : 0.88), s * (side < 0 ? 0.88 : 1.12)], [foot - side * 4, floor - 88, s * 0.62, s * 0.62], [foot, floor - 34, s * 0.66, s * 0.66]]); // prettier-ignore
        p.cel(leg.all, d.skin, this.skin([leg.band(0, 1, 0.3, 1)]));
        p.stroke([knee - 10, kneeY + 4, knee - 2, kneeY + 12, knee + 8, kneeY + 8], 2);
        if (d.footwear !== 'sliders') {
          const sock = leg.band(d.legwear === 'skirt' ? 0.7 : 0.8, 1);
          p.cel(sock, '#f4f2f0', { shade: [leg.band(0.7, 1, 0.3, 1)] });
        }
        this.shoe(foot, floor, side, 'front');
      }

      const cloth = this.d.trousers;
      if (d.legwear === 'skirt') continue;
      if (d.legwear === 'shorts') {
        const end = kneeY - 16;
        const leg = new Limb([this.waistband(hip, top, side, w), [hip + side * 10, top + 80, w * 1.06, w * 1.06], [knee - side * 3, end, w * 1.06, w * 1.1]]); // prettier-ignore
        p.cel(leg.band(0, 1, -1, 1, 7), cloth, {
          shade: [leg.band(0, 1, 0.42, 1), poly([[M - 26, top], [M + 24, top], [M + 4, top + 110], [M - 10, top + 110]])], // prettier-ignore
        });
        p.stroke([...leg.spot(0.93, -0.95), ...leg.spot(0.96, 0), ...leg.spot(0.93, 0.95)], 1.6);
        continue;
      }

      const end = high ? floor - 80 : floor - 40;
      const jog = d.legwear === 'joggers';
      const cuff = jog ? 0.66 : d.legwear === 'slim' ? 0.72 : high ? 0.86 : 1;
      const joints: Joint[] = [
        this.waistband(hip, top, side, w),
        [hip + side * 9, top + 92, w * (0.94 + loose * 0.06), w * (0.94 + loose * 0.06)],
        [knee, kneeY, w * 0.84 * loose, w * 0.84 * loose],
        [(knee + foot) / 2 + side * 6, (kneeY + end) / 2 + 14, w * 0.86 * loose, w * 0.86 * loose],
        ...(jog ? [[foot, end - 26, w * 0.86, w * 0.86] as const] : []),
        [foot, end, w * cuff * Math.max(loose, 0.9), w * cuff * Math.max(loose, 0.9)],
      ];
      if (!high) this.shoe(foot, floor, side, 'all');
      const leg = new Limb(joints);
      const near = side < 0 ? 1 : -1;
      p.cel(leg.band(0, 1, -1, 1, 6), cloth, {
        shade: [
          leg.band(0, 1, 0.5, 1),
          // Under the top, and where the legs meet.
          `M${M - 110} ${top} H${M + 110} V${top + 26} Q${M + 30} ${top + 34} ${M + 14} ${top + 72} Q${M + 4} ${top + 116} ${M - 6} ${top + 72} Q${M - 20} ${top + 34} ${M - 110} ${top + 22}Z`, // prettier-ignore
          // Folds behind the knee and over the shoe.
          bent([
            [...leg.spot(0.47, near)],
            [...leg.spot(0.51, near * 0.1)],
            [...leg.spot(0.55, near)],
          ]),
          bent([[...leg.spot(0.86, 1)], [...leg.spot(0.9, -0.2), 0.05], [...leg.spot(0.95, 1), 0.05]]), // prettier-ignore
        ],
      });
      p.stroke([...leg.spot(0.47, near * 0.96), ...leg.spot(0.5, near * 0.5), ...leg.spot(0.51, near * 0.05)], 2.2); // prettier-ignore
      p.stroke([...leg.spot(0.58, -near * 0.94), ...leg.spot(0.57, -near * 0.5), ...leg.spot(0.55, -near * 0.24)], 2); // prettier-ignore
      p.stroke([...leg.spot(0.87, 0.95), ...leg.spot(0.91, 0.3), ...leg.spot(0.91, -0.25)], 2.2);
      p.stroke([...leg.spot(0.93, -0.96), ...leg.spot(0.95, -0.5), ...leg.spot(0.94, -0.1)], 2);
      if (d.legwear === 'jeans' || d.legwear === 'cargos') {
        // The outside seam.
        p.stroke([...leg.spot(0.02, side * 0.8), ...leg.spot(0.25, side * 0.84), ...leg.spot(0.45, side * 0.82)], 1.5); // prettier-ignore
      }
      if (d.legwear === 'cargos') {
        const [from, to] = side < 0 ? [-1.12, 0.05] : [-0.05, 1.12];
        p.cel(leg.band(0.4, 0.62, from, to), cloth, { shade: [leg.band(0.4, 0.62, side < 0 ? -0.2 : 0.66, 1.2)] }); // prettier-ignore
        p.cel(leg.band(0.39, 0.46, from * 1.03, to * 1.03), cloth, { shade: [leg.band(0.44, 0.47, -1.3, 1.3)] }); // prettier-ignore
      }
      if (jog) {
        const at = 1 - 24 / (end - top);
        p.cel(leg.band(at, 1, -1, 1, 5), shadowOf(cloth));
        p.fill(leg.band(0, at, side < 0 ? -0.84 : 0.62, side < 0 ? -0.62 : 0.84), mix(cloth, '#ffffff', 0.72)); // prettier-ignore
      }
      if (high) this.shoe(foot, floor, side, 'all');
    }
    if (d.legwear === 'skirt') this.skirt(top);
    else {
      p.stroke([M - 4, top + 8, M + 2, top + 44, M - 4, top + 74], 2.2, INK, 0.8, 0.4);
      for (const side of sides) {
        const x = (v: number) => M - 4 + side * v;
        p.stroke([x(f.hip * 0.56), top + 8, x(f.hip * 0.62), top + 36, x(f.hip * 1.02), top + 52], 2); // prettier-ignore
      }
    }
  }

  /** The top of a trouser leg, which mustn't show past the hem of what's over it. */
  private waistband(x: number, y: number, side: Side, wide: number): Joint {
    const out = this.f.hip * 0.5 - 2;
    return side < 0 ? [x, y, out, wide] : [x, y, wide, out];
  }

  private skirt(top: number): void {
    const { p, d, f } = this;
    const [w, h] = [f.hip + 38, top + 134];
    const x = M - 3;
    const path = `M${x - f.hip + 6} ${top - 4} L${x - w} ${h - 6} Q${x - w * 0.5} ${h + 12} ${x} ${h + 10} Q${x + w * 0.5} ${h + 12} ${x + w} ${h - 6} L${x + f.hip - 8} ${top - 4}Z`; // prettier-ignore
    const pleats = [-0.68, -0.34, 0, 0.34, 0.68];
    p.cel(path, d.trousers, {
      shade: [
        `M${x - 120} ${top - 20} H${x + 120} V${top + 22} Q${x} ${top + 44} ${x - 120} ${top + 16}Z`,
        ...pleats.map((t) => poly([[x + f.hip * t, top], [x + w * t + 16, h + 20], [x + w * t, h + 20]])), // prettier-ignore
      ],
    });
    for (const t of pleats) p.stroke([x + f.hip * t, top + 16, x + (f.hip + 14) * t, top + 70, x + w * t, h + 8], 2, INK, 0.3, 0.9); // prettier-ignore
  }

  /** The left foot points out to the left and the right one more towards us. */
  private shoe(x: number, y: number, side: Side, part: 'all' | 'behind' | 'front'): void {
    const { p, d } = this;
    const { shoes: colour, shoeTrim: trim } = d;
    const white = '#f2f0ee';
    if (part === 'behind') return;
    p.at(x, y, () => {
      if (d.footwear === 'sliders') {
        // Toes, then a band over them.
        p.cel('M-14 -52 C-20 -40 -44 -36 -62 -26 C-72 -20 -70 -10 -60 -10 H26 Q34 -30 20 -52Z', d.skin, this.skin(['M-70 -14 H40 V0 H-70Z', 'M6 -60 L16 -6 H50 V-60Z'])); // prettier-ignore
        for (const v of [-58, -48, -38]) p.stroke([v, -24, v - 3, -18, v - 4, -12], 1.8);
        p.cel('M-46 -12 C-44 -38 -26 -48 -14 -46 C2 -42 12 -28 14 -10Z', colour, { lit: [-5, -4] });
        p.cel('M-74 -14 Q-20 -8 34 -16 Q40 -4 32 0 H-66 Q-78 -2 -74 -14Z', trim, { shade: ['M-90 -5 H60 V6 H-90Z'] }); // prettier-ignore
        return;
      }
      const high = d.footwear !== 'trainers';
      const boot = d.footwear === 'boots';
      const [t, back] = high ? [-96, 38] : [-58, 32];
      const body = `M-26 ${t + 4} C-26 ${t + 22} -34 -50 -52 -44 C-72 -40 -86 -28 -84 -12 H42 C46 -34 40 -56 ${back} ${t} Q4 ${t + 10} -26 ${t + 4}Z`;
      p.cel(body, colour, {
        shade: [`M14 ${t} C22 -50 20 -30 6 -8 H60 V${t}Z`, 'M-90 -18 Q-60 -26 -40 -18 L-30 -4 H-90Z'],
        on: () => {
          if (boot) return;
          // The panel down the side.
          p.cel('M-8 -8 C-8 -30 4 -44 20 -50 L46 -58 V-8Z', trim, { line: 2, shade: ['M24 -60 H60 V0 H20Z'] }); // prettier-ignore
        },
      });
      // The tongue and laces.
      if (!boot) {
        p.stroke([-54, -42, -42, -26, -44, -12], 2.2);
        p.cel(`M-28 ${t + 6} L-36 -48 L-46 -38 L-24 -28 L-4 -46 L-2 ${t + 8} Q-14 ${t + 11} -28 ${t + 6}Z`, mix(colour, '#ffffff', 0.35), { line: 2 }); // prettier-ignore
        const rows = high ? [-78, -64, -50, -38] : [-48, -38];
        for (const [i, v] of rows.entries()) {
          const slip = i === rows.length - 1 ? -10 : (v + 78) * -0.16;
          p.stroke([-32 + slip, v, -18 + slip, v + 5, -2 + slip * 0.6, v], 4.4, INK, 0.8, 0.8);
          p.stroke([-31 + slip, v, -18 + slip, v + 5, -3 + slip * 0.6, v], 2.2, white, 0.8, 0.8);
        }
      } else {
        p.stroke([-30, -52, -10, -44, 12, -52], 2.2);
        p.stroke([-36, -46, -14, -36, 18, -44], 2);
        p.cel(`M-30 ${t - 2} Q4 ${t + 8} 42 ${t - 6} V${t + 14} Q4 ${t + 28} -29 ${t + 20}Z`, trim);
      }
      const sole = 'M-86 -18 C-60 -10 0 -10 45 -18 Q50 -4 44 0 H-76 Q-92 -2 -86 -18Z';
      p.cel(sole, boot ? mix(colour, INK, 0.6) : white, { shade: ['M-100 -7 H60 V6 H-100Z'] });
      if (!boot) p.fill('M-87 -12 C-74 -9 -62 -8 -52 -8 L-54 -2 H-78 Q-88 -4 -87 -12Z', trim);
    }, { flip: side > 0, wide: side > 0 ? 0.82 : 1 }); // prettier-ignore
  }

  // Arms --------------------------------------------------------------------------------------------

  private armOf(side: Side): Arm {
    const { f, d } = this;
    const x = (v: number) => M + side * v;
    const s = f.shoulder;
    const does = side < 0 ? d.pose : d.pose === 'pockets' ? 'pockets' : 'easy';
    const shoulder: Point = [x(s - 20 * f.arm), 311];
    const at: Record<Wearing['pose'], Omit<Arm, 'side' | 'shoulder'>> = {
      easy: { elbow: [x(s + 14), 404], wrist: [x(s + 32), 494], hand: 'hang', raised: false },
      ready: { elbow: [x(s + 24), 410], wrist: [x(s + 58), 334], hand: 'fist', raised: true },
      wave: { elbow: [x(s + 32), 400], wrist: [x(s + 66), 316], hand: 'open', raised: true },
      hip: { elbow: [x(s + 62), 410], wrist: [x(f.waist + 26), 486], hand: 'hip', raised: false },
      pockets: { elbow: [x(s + 34), 416], wrist: [x(f.hip + 12), 524], hand: 'none', raised: false }, // prettier-ignore
    };
    return { side, shoulder, ...at[does] };
  }

  /** What the arms are dressed in, and how far down it goes. */
  private get sleeve(): { colour: string; ends: 'none' | 'short' | 'rolled' | 'long' } {
    const { d } = this;
    if (d.outer !== 'none' && d.outer !== 'gilet') return { colour: d.outerColour, ends: d.outer === 'open' ? 'rolled' : 'long' }; // prettier-ignore
    if (d.neck === 'vest') return { colour: d.top, ends: 'none' };
    return { colour: d.top, ends: d.sleeves };
  }

  /** The whole of an arm that hangs, or down to the elbow of one that's raised. */
  private upperArm(a: Arm): void {
    const { p, f, d, sleeve } = this;
    const k = f.arm;
    const { shoulder: s, elbow: e, wrist: w, side } = a;
    if (a.hand === 'hang') this.hand(a);
    const split = a.raised || a.hand === 'hip';
    const bareTo: Joint[] = split
      ? [[...e, 14.5 * k, 14.5 * k]]
      : [[...e, 14.5 * k, 14.5 * k], [...between(e, w, 0.35), 15 * k, 15 * k], [...w, 10 * k, 10 * k]]; // prettier-ignore
    const arm = new Limb([[...s, 17 * k, 17 * k], [...between(s, e, 0.5), 16 * k, 16 * k], ...bareTo]); // prettier-ignore
    if (sleeve.ends !== 'long') {
      if (split) this.cap(e, 14.5 * k, d.skin, this.dark);
      p.cel(arm.all, d.skin, this.skin([arm.band(0, 1, 0.3, 1)]));
      if (split) this.cap(e, 13 * k, d.skin, this.dark, 0);
      else this.wrist(a, arm);
    }
    if (sleeve.ends === 'none') {
      this.cap(s, 17 * k, d.skin, this.dark);
      p.fill(arm.band(0.0, 0.3, -0.92, 0.92), d.skin);
      return;
    }
    const cloth = sleeve.colour;
    // The top of the sleeve runs on from the shoulder of the body.
    const top: Joint = [s[0], s[1], 21 * k, 21 * k];
    let tube: Limb;
    if (sleeve.ends === 'short') {
      const end = between(s, e, 0.7);
      tube = new Limb([top, [...between(s, e, 0.35), 22 * k, 22 * k], [...end, 24 * k, 24 * k]]);
    } else if (split || sleeve.ends === 'rolled') {
      tube = new Limb([top, [...between(s, e, 0.5), 21 * k, 21 * k], [...between(s, e, sleeve.ends === 'rolled' ? 0.92 : 1), 21 * k, 21 * k]]); // prettier-ignore
    } else {
      tube = new Limb([top, [...between(s, e, 0.5), 21 * k, 21 * k], [...e, 20 * k, 20 * k], [...between(e, w, 0.55), 20 * k, 20 * k], [...w, 16 * k, 16 * k]]); // prettier-ignore
    }
    this.cap(s, 21 * k, cloth, shadowOf(cloth));
    if (split && sleeve.ends === 'long') this.cap(e, 21 * k, cloth, shadowOf(cloth));
    const fold = sleeve.ends === 'long' && !split ? 0.52 : 0.8;
    p.cel(tube.band(0, 1, -1, 1, 5), cloth, {
      shade: [
        tube.band(0, 1, 0.36, 1),
        bent([[...tube.spot(fold - 0.08, -side)], [...tube.spot(fold, side * 0.3)], [...tube.spot(fold + 0.1, -side)]]), // prettier-ignore
      ],
    });
    p.fill(tube.band(0, 0.12, -0.9, 0.3), cloth);
    if (sleeve.ends !== 'short') {
      p.stroke([...tube.spot(fold - 0.06, -side * 0.96), ...tube.spot(fold, -side * 0.4), ...tube.spot(fold + 0.02, side * 0.2)], 2.2); // prettier-ignore
      p.stroke([...tube.spot(fold + 0.1, -side * 0.96), ...tube.spot(fold + 0.09, -side * 0.5), ...tube.spot(fold + 0.05, -side * 0.1)], 2); // prettier-ignore
    } else p.stroke([...tube.spot(0.84, -0.96), ...tube.spot(0.88, 0), ...tube.spot(0.84, 0.96)], 1.5); // prettier-ignore
    if (sleeve.ends === 'rolled') p.cel(tube.band(0.8, 1, -1.14, 1.14, 5), mix(cloth, '#ffffff', 0.22), { shade: [tube.band(0.8, 1, 0.4, 1.3)] }); // prettier-ignore
    if (sleeve.ends === 'long' && !split) this.cuff(tube, a);
  }

  /** The forearm of a bent arm, over the top of the body. */
  private forearm(a: Arm): void {
    const { p, f, d, sleeve } = this;
    const k = f.arm;
    const { elbow: e, wrist: w } = a;
    // Going up the picture turns a limb over, so its shaded side has to be swapped back.
    const flip = w[1] < e[1] ? -1 : 1;
    const shade = (l: Limb) => (flip > 0 ? l.band(0, 1, 0.3, 1) : l.band(0, 1, -1, -0.3));
    const bare = new Limb([[...e, 14.5 * k, 14.5 * k], [...between(e, w, 0.4), 15.5 * k, 15.5 * k], [...w, 10 * k, 10 * k]]); // prettier-ignore
    const behind = a.hand !== 'hip';
    if (behind) this.hand(a);
    if (sleeve.ends !== 'long') {
      p.cel(bare.all, d.skin, this.skin([shade(bare)]));
      this.cap(e, 13.2 * k, d.skin, this.dark, 0);
      this.wrist(a, bare);
      if (sleeve.ends === 'rolled' && a.raised) {
        const s = a.shoulder;
        const up = new Limb([[...between(s, e, 0.6), 23 * k, 23 * k], [...between(s, e, 0.86), 24 * k, 24 * k]]); // prettier-ignore
        p.cel(up.band(0, 1, -1, 1, 5), mix(sleeve.colour, '#ffffff', 0.22), { shade: [up.band(0, 1, 0.4, 1)] }); // prettier-ignore
      }
    } else {
      const cloth = sleeve.colour;
      const tube = new Limb([[...e, 20.5 * k, 20.5 * k], [...between(e, w, 0.45), 21 * k, 21 * k], [...w, 16.5 * k, 16.5 * k]]); // prettier-ignore
      p.cel(tube.band(0, 1, -1, 1, 4), cloth, { shade: [shade(tube)] });
      this.cap(e, 19.2 * k, cloth, shadowOf(cloth), 0);
      const out = a.side * flip;
      p.stroke([...tube.spot(0.12, -out * 0.9), ...tube.spot(0.2, -out * 0.3), ...tube.spot(0.2, out * 0.2)], 2.2); // prettier-ignore
      p.stroke([...tube.spot(0.34, -out * 0.95), ...tube.spot(0.34, -out * 0.5), ...tube.spot(0.28, -out * 0.1)], 2); // prettier-ignore
      this.cuff(tube, a);
    }
    if (!behind) this.hand(a);
  }

  /** Rounds off a shoulder or an elbow. */
  private cap([x, y]: Point, r: number, colour: string, dark: string, line?: number): void {
    this.p.cel(`M${x - r} ${y} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0Z`, colour, { dark, line }); // prettier-ignore
  }

  private cuff(tube: Limb, a: Arm): void {
    const { p, d, sleeve } = this;
    const smart = d.outer === 'jacket' || d.outer === 'coat';
    if (smart) {
      p.stroke([...tube.spot(0.86, -0.95), ...tube.spot(0.88, 0), ...tube.spot(0.86, 0.95)], 1.8);
      return;
    }
    const ribbed = d.outer === 'bomber' ? d.trim : shadowOf(sleeve.colour);
    const t = a.raised || a.hand === 'hip' ? 0.8 : 0.9;
    p.cel(tube.band(t, 1, -1.04, 1.04, 4), ribbed);
  }

  /** What's round their wrists, on a bare arm. */
  private wrist(a: Arm, arm: Limb): void {
    const { p, d } = this;
    if (a.hand === 'none') return;
    const from = a.raised || a.hand === 'hip' ? 0.74 : 0.86;
    const colour = d.wristColour;
    if (d.wrists === 'bands' || d.wrists === 'gloves') {
      p.cel(arm.band(from, Math.min(1, from + (1 - from) * 0.8), -1.16, 1.16, 3), colour, { shade: [arm.band(from, 1, 0.3, 1.2)] }); // prettier-ignore
    }
    if (d.wrists === 'watch' && a.side > 0) {
      p.cel(arm.band(from + 0.03, from + 0.09, -1.1, 1.1, 2), colour);
      const [x, y] = arm.spot(from + 0.06, 0);
      p.cel(`M${x - 9} ${y - 10} h18 q3 0 3 3 v14 q0 3 -3 3 h-18 q-3 0 -3 -3 v-14 q0 -3 3 -3Z`, '#e8ecf4', { line: 2.2, light: [`M${x - 8} ${y - 7} h16 v14 h-16Z`], glow: '#68c0b0' }); // prettier-ignore
    }
    if (d.wrists === 'bangles') {
      for (const t of [0.0, 0.07, 0.14]) {
        const at = from + t * (a.raised || a.hand === 'hip' ? 1.6 : 0.8);
        p.cel(arm.band(at, at + 0.03, -1.2, 1.2, 2), colour, { line: 1.8 });
      }
    }
  }

  /** Hands start from the wrist, and are drawn for the right of the picture. */
  private hand(a: Arm): void {
    const { p, d } = this;
    const [x, y] = a.wrist;
    const size = { soft: 0.92, even: 1.02, broad: 1.2 }[d.build];
    const glove = d.wrists === 'gloves';
    const cel = (path: string, shade: string[] = [], line?: number, palm = true) =>
      p.cel(path, glove && palm ? d.wristColour : d.skin, {
        dark: glove && palm ? shadowOf(d.wristColour) : this.dark,
        shade,
        line,
      });
    const flip = a.side < 0;
    if (a.hand === 'hang') {
      p.at(x, y, () => {
        // Fingers first, then the palm and thumb over them.
        cel('M-13 24 C-15 38 -16 50 -13 59 Q-8 65 -4 58 L-3 40 L-3 60 Q2 70 7 60 L7 40 L8 56 Q13 64 16 55 L16 36 L17 46 Q22 51 24 43 C25 32 22 18 17 8 L-11 8Z', ['M8 0 L10 40 L4 70 H40 V0Z'], undefined, false); // prettier-ignore
        p.stroke([-3, 58, -4, 46, -3, 36], 2, INK, 0.8, 0.2);
        p.stroke([7, 57, 7, 46, 6, 36], 2, INK, 0.8, 0.2);
        p.stroke([16, 52, 17, 42, 15, 33], 2, INK, 0.8, 0.2);
        if (glove) cel('M-13 28 C-16 14 -12 4 -10 -6 H11 C14 6 23 18 23 30 Q4 38 -13 28Z', ['M8 -6 L10 40 H40 V-6Z']); // prettier-ignore
        cel('M-9 2 C-19 8 -26 20 -27 33 C-27 42 -19 43 -16 35 C-14 28 -9 26 -5 19', [], undefined, false); // prettier-ignore
        p.fill('M-10 -4 H11 L9 20 L-4 22 L-10 4Z', glove ? d.wristColour : d.skin);
      }, { size, flip, turn: -0.16 }); // prettier-ignore
    }
    if (a.hand === 'fist') {
      p.at(x, y, () => {
        cel('M-11 4 C-14 -8 -24 -14 -24 -28 C-24 -44 -12 -50 4 -49 C20 -49 27 -40 25 -24 C24 -12 15 -6 12 4Z', ['M12 -54 L8 -20 L14 6 H40 V-54Z']); // prettier-ignore
        // Four fingers folded in, and the thumb across them.
        const tips = [[-23, -40], [-11, -46], [1, -46], [13, -41]] as const; // prettier-ignore
        for (const [fx, fy] of tips) {
          cel(`M${fx} ${fy + 8} Q${fx} ${fy - 3} ${fx + 6} ${fy - 3} Q${fx + 12.5} ${fy - 3} ${fx + 12.5} ${fy + 8} V${fy + 21} Q${fx + 12} ${fy + 28} ${fx + 6} ${fy + 28} Q${fx} ${fy + 28} ${fx} ${fy + 21}Z`, [`M${fx - 2} ${fy + 20} H${fx + 16} V${fy + 32} H${fx - 2}Z`], 2.1, false); // prettier-ignore
        }
        cel('M-23 -12 C-26 -22 -18 -28 -8 -26 L8 -22 C15 -20 14 -11 6 -12 L-6 -13 C-8 -8 -12 -4 -14 0Z', [], 2.2, false); // prettier-ignore
      }, { size, flip, turn: 0.14 }); // prettier-ignore
    }
    if (a.hand === 'open') {
      p.at(x, y, () => {
        cel('M-12 -30 C-18 -48 -22 -62 -21 -70 Q-16 -78 -11 -70 L-5 -46 L-5 -76 Q0 -86 6 -76 L6 -46 L11 -72 Q17 -80 21 -70 L18 -40 L25 -56 Q31 -62 34 -54 C32 -40 28 -22 22 -12 L-8 -10Z', ['M14 -90 L10 -44 L20 -6 H50 V-90Z'], undefined, false); // prettier-ignore
        cel('M-10 4 C-12 -4 -16 -10 -24 -18 C-32 -28 -40 -34 -38 -41 C-33 -47 -26 -40 -21 -35 L-13 -28 Q4 -36 20 -28 C24 -18 14 -6 12 4Z', ['M10 -34 L10 6 H40 V-34Z']); // prettier-ignore
        p.stroke([-12, -24, -2, -20, 2, -8], 1.8);
      }, { size, flip, turn: 0.12 }); // prettier-ignore
    }
    if (a.hand === 'hip') {
      // On the left of the picture this points right, into the waist.
      p.at(x, y, () => {
        cel('M8 -11 C-4 -14 -16 -10 -26 0 C-34 10 -33 24 -26 28 C-14 32 4 22 13 9Z', ['M14 8 Q-10 12 -36 10 V34 H14Z']); // prettier-ignore
        p.stroke([-32, 12, -22, 8, -13, 3], 2);
        p.stroke([-30, 21, -20, 17, -10, 11], 2);
      }, { size, flip }); // prettier-ignore
    }
  }

  // Body --------------------------------------------------------------------------------------------

  /** The outline of anything worn on the body. */
  private trunk(roomy: number, hem: number, neck: number, dip: number, sharp = false): string {
    const { shoulder: s, chest: c, waist: w, hip: h } = this.f;
    const x = M - 3;
    const r = roomy;
    const side = (k: Side, up: boolean) => {
      const at = (v: number, y: number): Point => [x + k * v, y];
      const points = [at(neck, 262), at(s - 14 + r, 281), at(s - 2 + r, 296), at(c + r, 352), at(w + r * 1.6, 446), at(h + r * 1.5, hem)]; // prettier-ignore
      if (up) points.reverse();
      const [a, b, d, e, f, g] = points;
      return up
        ? `Q${x + k * (w + r * 1.6)} 480 ${b[0]} ${b[1]} Q${x + k * (w + r * 1.5)} 410 ${d[0]} ${d[1]} Q${x + k * (c + r + 1)} 322 ${e[0]} ${e[1]} Q${x + k * (s - 4 + r)} 285 ${f[0]} ${f[1]} Q${x + k * (s * 0.6)} 272 ${g[0]} ${g[1]}`
        : `M${a[0]} ${a[1]} Q${x + k * (s * 0.6)} 272 ${b[0]} ${b[1]} Q${x + k * (s - 4 + r)} 285 ${d[0]} ${d[1]} Q${x + k * (c + r + 1)} 322 ${e[0]} ${e[1]} Q${x + k * (w + r * 1.5)} 410 ${f[0]} ${f[1]} Q${x + k * (w + r * 1.6)} 480 ${g[0]} ${g[1]}`;
    };
    const mid = sharp ? `L${x - 2} ${dip}` : `C${x - neck + 3} ${dip - 7} ${x - neck * 0.5} ${dip} ${x} ${dip} C${x + neck * 0.5} ${dip} ${x + neck - 3} ${dip - 7} ${x + neck} 262`; // prettier-ignore
    return `${side(1, false)} Q${x} ${hem + 16} ${x - (h + r * 1.5)} ${hem} ${side(-1, true)} ${mid}Z`;
  }

  private neck(): void {
    const { p, f, d } = this;
    const n = f.neck;
    const x = M - 1;
    const chest = d.neck === 'vest' ? this.trunk(-3, 380, n + 8, 300) : '';
    if (chest) p.cel(chest, d.skin, this.skin());
    p.cel(`M${x - n} 200 L${x - n + 1} 244 Q${x - n - 4} 260 ${x - n - 30} 270 L${x - 4} 350 L${x + n + 30} 270 Q${x + n + 4} 260 ${x + n} 244 V200Z`, d.skin, { ...this.skin([`M${x - 60} 190 H${x + 60} V262 L${x + n * 0.2} 268 L${x - n - 6} 240Z`]), line: chest ? 0 : undefined }); // prettier-ignore
    if (chest) for (const k of sides) p.stroke([x + k * n, 226, x + k * (n - 1), 250, x + k * (n + 20), 266], 2.4, INK, 0.9, 0.2); // prettier-ignore
    p.stroke([x - 24, 280, x - 14, 281, x - 7, 288], 2);
    p.stroke([x + 22, 280, x + 12, 281, x + 3, 288], 2);
  }

  /** Whatever's printed or knitted into a top. */
  private print(): void {
    const { p, d } = this;
    const c = d.printColour;
    const x = M - 4;
    const star = Array.from({ length: 10 }, (_, i): Point => {
      const r = i % 2 ? 13 : 30;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      return [x + Math.cos(a) * r, 380 + Math.sin(a) * r];
    });
    switch (d.print) {
      case 'band':
        p.fill(`M0 352 Q${x} 370 480 352 V392 Q${x} 410 0 392Z`, c);
        break;
      case 'stripes':
        for (let y = 318; y < 560; y += 36) p.fill(`M0 ${y} Q${x} ${y + 16} 480 ${y} V${y + 16} Q${x} ${y + 32} 0 ${y + 16}Z`, c); // prettier-ignore
        break;
      case 'halves':
        p.fill(`M${x} 200 H480 V600 H${x}Z`, c);
        break;
      case 'sash':
        p.fill(`M${x - 110} 280 L${x - 60} 250 L${x + 120} 480 L${x + 80} 530Z`, c);
        break;
      case 'star':
        p.cel(poly(star), c, { line: 2 });
        break;
      case 'bolt':
        p.cel(`M${x + 12} 338 L${x - 24} 388 H${x - 4} L${x - 14} 426 L${x + 24} 374 H${x + 4}Z`, c, { line: 2 }); // prettier-ignore
        break;
      case 'heart':
        p.cel(`M${x} 412 C${x - 44} 384 ${x - 32} 344 ${x} 364 C${x + 32} 344 ${x + 44} 384 ${x} 412Z`, c, { line: 2 }); // prettier-ignore
        break;
      case 'check':
        for (let i = 0; i < 9; i++) {
          p.fill(`M${x - 126 + i * 32} 240 h10 V600 h-10Z`, mix(c, d.top, 0.35));
          p.fill(`M0 ${268 + i * 34} H480 v10 H0Z`, mix(c, d.top, 0.35));
        }
    }
  }

  private top(): void {
    const { p, d, f } = this;
    const n = f.neck;
    const x = M - 4;
    const low = { crew: 288, v: 326, collar: 306, polo: 306, hood: 300, turtle: 276, vest: 322 }[d.neck]; // prettier-ignore
    const knit = d.neck === 'hood' || d.neck === 'turtle';
    const roomy = knit ? 5 : 2;
    const { colour, dark } = { colour: d.top, dark: shadowOf(d.top) };
    let body = this.trunk(roomy, HEM, n + 12, low, d.neck === 'v');
    if (d.neck === 'vest') {
      const [c, w, h] = [f.chest, f.waist, f.hip];
      const t = n + 17;
      body = `M${x + t - 12} 266 L${x + t + 12} 272 C${x + t + 8} 318 ${x + c - 8} 340 ${x + c + 3} 356 Q${x + w + 4} 410 ${x + w + 4} 446 Q${x + w + 4} 480 ${x + h + 4} ${HEM} Q${x} ${HEM + 16} ${x - h - 3} ${HEM} Q${x - w - 3} 480 ${x - w - 3} 446 Q${x - w - 3} 410 ${x - c - 2} 356 C${x - c + 8} 340 ${x - t - 8} 318 ${x - t - 12} 272 L${x - t + 12} 266 C${x - t + 14} 306 ${x - 16} ${low} ${x} ${low} C${x + 16} ${low} ${x + t - 14} 306 ${x + t - 12} 266Z`;
    }
    const shade = [
      // Down the right, in at the waist, and under the chin.
      `M${x + f.chest * 0.62} 240 C${x + f.chest * 0.8} 330 ${x + f.waist * 0.5} 420 ${x + f.waist * 0.66} 470 L${x + f.hip * 0.5} 560 H480 V240Z`,
      `M${x - 60} 240 H${x + 60} V278 L${x + 14} ${Math.max(300, low + 8)} L${x - 40} 280Z`,
      bent([
        [x - f.waist - 20, 432],
        [x - f.waist + 34, 446, 0.05],
        [x - f.waist - 20, 466, 0.05],
      ]),
      bent([[x - f.chest - 20, 340], [x - f.chest + 26, 366, 0.05], [x - f.chest - 20, 380, 0.05]]), // prettier-ignore
    ];
    // Shadows fall across a print too, so it goes under them.
    p.cel(body, colour, {
      on: () => {
        this.print();
        p.c.save();
        p.c.globalCompositeOperation = 'multiply';
        for (const s of shade) p.fill(s, '#b3b0cc');
        p.c.restore();
      },
    });
    if (d.outer === 'none' || d.outer === 'gilet') {
      p.stroke([x - f.chest, 350, x - f.chest + 14, 366, x - f.chest + 32, 368], 2.2);
      p.stroke([x + f.chest, 352, x + f.chest - 16, 370, x + f.chest - 38, 372], 2.2);
      p.stroke([x - f.waist, 444, x - f.waist + 18, 452, x - f.waist + 38, 448], 2);
      p.stroke([x + f.waist, 438, x + f.waist - 20, 456, x + f.waist - 44, 460], 2.2);
      p.stroke([x + f.waist + 1, 470, x + f.waist - 12, 474, x + f.waist - 24, 484], 1.8);
    }
    if (knit) {
      const h = f.hip + 7;
      p.cel(`M${x - h - 1} ${HEM - 14} Q${x} ${HEM + 4} ${x + h + 2} ${HEM - 14} L${x + h - 2} ${HEM + 8} Q${x} ${HEM + 26} ${x - h + 3} ${HEM + 8}Z`, dark); // prettier-ignore
    }
    if (d.neck === 'hood' && d.outer === 'none') {
      const [a, b] = [f.waist * 0.52, f.waist * 0.86];
      p.cel(`M${x - a} 436 Q${x} 446 ${x + a} 436 L${x + b} 492 L${x + b - 4} 518 Q${x} 532 ${x - b + 4} 518 L${x - b} 492Z`, colour, { shade: [`M${x + a * 0.5} 430 L${x + a * 0.7} 540 H400 V430Z`] }); // prettier-ignore
    }
    this.neckline(low, dark);
  }

  private neckline(low: number, dark: string): void {
    const { p, d, f } = this;
    const n = f.neck;
    const x = M - 4;
    if (d.neck === 'crew') {
      p.cel(`M${x - n - 13} 262 C${x - n + 1} ${low - 2} ${x - 12} ${low + 3} ${x} ${low + 3} C${x + 12} ${low + 3} ${x + n - 1} ${low - 2} ${x + n + 14} 262 L${x + n + 4} 257 C${x + n - 6} ${low - 14} ${x + 10} ${low - 8} ${x} ${low - 8} C${x - 10} ${low - 8} ${x - n + 6} ${low - 14} ${x - n - 3} 257Z`, dark, { line: 2.2 }); // prettier-ignore
    }
    if (d.neck === 'v') {
      p.cel(`M${x - n - 14} 262 L${x} ${low + 5} L${x + n + 15} 262 L${x + n + 5} 257 L${x} ${low - 12} L${x - n - 4} 257Z`, dark, { line: 2.2 }); // prettier-ignore
    }
    if (d.neck === 'turtle') {
      p.cel(`M${x - n - 4} 236 Q${x} 250 ${x + n + 6} 236 L${x + n + 15} 266 Q${x} 296 ${x - n - 13} 266Z`, d.top, { shade: [`M${x - 80} 220 H${x + 80} V246 Q${x} 268 ${x - 80} 240Z`, `M${x + n * 0.5} 230 L${x + n * 0.4} 300 H${x + 90} V230Z`] }); // prettier-ignore
      p.stroke([x - n - 7, 252, x, 270, x + n + 10, 252], 2);
    }
    if (d.neck === 'hood') this.hood();
    if (d.neck === 'collar' || d.neck === 'polo') {
      const shirt = d.neck === 'collar';
      const colour = shirt ? mix(d.top, '#ffffff', 0.14) : d.printColour;
      if (d.outer === 'none' || d.outer === 'gilet' || shirt) {
        const end = shirt ? HEM + 8 : 372;
        p.stroke([x, low - 4, x + 1, (low + end) / 2, x, end], 2.2, INK, 1, 1);
        if (!shirt) p.stroke([x, 372, x + 7, 373, x + 13, 371], 2, INK, 1, 1);
        const rows = shirt ? [338, 384, 430, 476, 518] : [326, 350];
        for (const y of rows) p.cel(`M${x + 4} ${y} a3.6 3.6 0 1 0 7.2 0 a3.6 3.6 0 1 0 -7.2 0Z`, '#fbf8f2', { line: 1.6 }); // prettier-ignore
      }
      for (const k of sides) {
        const at = (v: number) => x + 1 + k * v;
        p.cel(bent([[at(n - 1), 236], [at(n + 17), 254, k * 0.1], [at(n + 22), 284], [at(n - 2), 312], [at(0), 298, k * -0.06], [at(n - 3), 262, k * 0.08]], CRISP), colour, { shade: k > 0 ? [`M${at(n + 4)} 230 L${at(n + 4)} 320 H480 V230Z`] : [] }); // prettier-ignore
      }
    }
  }

  private hood(): void {
    const { p, d, f } = this;
    const n = f.neck;
    const x = M - 4;
    p.cel(`M${x - n} 238 C${x - n - 30} 236 ${x - n - 50} 262 ${x - n - 36} 284 C${x - n - 20} 306 ${x - 16} 330 ${x} 332 C${x + 18} 330 ${x + n + 22} 306 ${x + n + 38} 284 C${x + n + 52} 262 ${x + n + 32} 236 ${x + n + 1} 238 C${x + n + 4} 268 ${x + 12} 298 ${x} 302 C${x - 12} 298 ${x - n - 3} 268 ${x - n} 238Z`, d.top, { shade: [`M${x + 4} 300 C${x + n} 286 ${x + n + 18} 262 ${x + n + 12} 230 H400 V340 H${x + 4}Z`, `M${x - n - 6} 230 C${x - n - 8} 270 ${x - 14} 304 ${x} 312 V280 H${x - n + 10}Z`] }); // prettier-ignore
    p.stroke([x - n - 26, 262, x - n - 24, 284, x - n - 6, 302], 2);
    p.stroke([x + n + 28, 262, x + n + 26, 284, x + n + 8, 302], 2);
    for (const k of sides) {
      const at = x + k * 13;
      const long = k < 0 ? 384 : 374;
      const cord = new Limb([
        [at, 322, 2.6, 2.6],
        [at + k * 3, 350, 2.6, 2.6],
        [at + k, long, 2.6, 2.6],
      ]);
      p.cel(cord.all, '#f6f2ea', { line: 1.8 });
      p.cel(`M${at + k - 3.4} ${long - 4} h6.8 v12 h-6.8Z`, '#c8c4d0', { line: 1.6 });
    }
  }

  /** The back of a long coat, seen behind the legs. */
  private tails(): void {
    const { p, d, f } = this;
    const w = f.hip + 30;
    p.cel(`M${M - w + 20} 500 L${M - w - 6} 716 Q${M} 736 ${M + w + 4} 716 L${M + w - 20} 500Z`, shadowOf(shadowOf(d.outerColour))); // prettier-ignore
  }

  private outer(): void {
    const { p, d, f } = this;
    if (d.outer === 'none') return;
    const { neck: n, shoulder: s, chest: c, waist: w, hip: h } = f;
    const colour = d.outerColour;
    const x0 = M - 4;
    const r = d.outer === 'gilet' ? 9 : 7;
    const hem =
      d.outer === 'coat' ? 706 : d.outer === 'bomber' ? 524 : d.outer === 'open' ? 548 : 552;
    const long = d.outer === 'coat';
    const gap = { jacket: 26, open: 38, bomber: 30, gilet: 32, coat: 34 }[d.outer];
    for (const k of sides) {
      const x = (v: number) => x0 + k * v;
      const out = long ? h + 26 : h + r + 4;
      const edge = `M${x(n + 8)} 258 Q${x(s * 0.6)} 270 ${x(s - 14 + r)} 280 Q${x(s - 3 + r)} 285 ${x(s - 1 + r)} 298 Q${x(c + r + 2)} 322 ${x(c + r)} 352 Q${x(w + r * 1.6)} 410 ${x(w + r * 1.8)} 446 Q${x(w + r * 1.8 + (long ? 6 : 1))} ${long ? 540 : 490} ${x(out)} ${hem} Q${x((out + gap) / 2)} ${hem + 10} ${x(gap + (long ? 14 : 2))} ${hem + 8} C${x(gap - 6)} ${(hem + 330) / 2} ${x(gap - 8)} 380 ${x(gap - 6)} 340 Q${x(gap - 4)} 290 ${x(n + 8)} 258Z`;
      p.cel(edge, colour, {
        shade: [
          k > 0
            ? `M${x(c * 0.72)} 240 C${x(c * 0.9)} 330 ${x(w * 0.72)} 420 ${x(w * 0.86)} 470 L${x(h * 0.76)} 760 H480 V240Z`
            : `M${x(gap + 10)} 330 L${x(gap + 6)} 760 H${x(0)} V330Z`,
          bent([
            [x(w + 40), 428],
            [x(w - 26), 446, k * -0.05],
            [x(w + 40), 472, k * -0.05],
          ]),
          bent([
            [x(c + 40), 336],
            [x(c - 20), 368, k * -0.05],
            [x(c + 40), 384, k * -0.05],
          ]),
        ],
        on: () => {
          if (d.outer !== 'gilet') return;
          // Quilting.
          for (const y of [330, 380, 430, 480]) {
            p.fill(`M${x(0)} ${y + 4} Q${x(60)} ${y + 18} ${x(140)} ${y - 4} V${y + 6} Q${x(60)} ${y + 28} ${x(0)} ${y + 14}Z`, shadowOf(colour)); // prettier-ignore
            p.stroke([x(0), y + 12, x(60), y + 26, x(140), y + 4], 2.2, INK, 1, 1);
          }
        },
      });
      if (d.outer !== 'gilet') {
        p.stroke([x(c + r), 352, x(c - 10), 368, x(c - 28), 370], 2.2);
        p.stroke([x(w + r * 1.7), 446, x(w - 8), 458, x(w - 26), 455], 2.2);
        p.stroke([x(w + r * 1.7), 474, x(w - 4), 478, x(w - 16), 490], 2);
      }
      if (d.outer === 'jacket' || d.outer === 'coat') {
        p.cel(bent([[x(n + 4), 250], [x(n + 24), 262, k * 0.1], [x(n + 34), 290], [x(n + 22), 312], [x(n + 34), 322], [x(gap - 7), long ? 430 : 404, k * 0.05], [x(gap - 9), 330, k * -0.02]]), mix(colour, '#ffffff', 0.12), { shade: k > 0 ? [`M${x(gap - 9)} 420 L${x(n + 20)} 250 H${x(n + 12)} L${x(gap - 14)} 330Z`] : [] }); // prettier-ignore
        const y = long ? 540 : 482;
        p.cel(bent([[x(gap + 18), y], [x(w + 2), y - 4], [x(w + 3), y + 12], [x(gap + 18), y + 16]]), colour); // prettier-ignore
        for (const v of long ? [440, 500] : [430, 470]) p.cel(`M${x(gap + 4) - 4.6} ${v} a4.6 4.6 0 1 0 9.2 0 a4.6 4.6 0 1 0 -9.2 0Z`, d.trim, { line: 1.8 }); // prettier-ignore
      }
      if (d.outer === 'open') {
        p.cel(bent([[x(n + 1), 244], [x(n + 24), 258, k * 0.1], [x(n + 34), 286], [x(n + 12), 314], [x(n + 4), 280, k * -0.06]]), mix(colour, '#ffffff', 0.16)); // prettier-ignore
        p.cel(bent([[x(gap + 12), 362], [x(c - 14), 358], [x(c - 15), 398], [x((gap + c) / 2), 408], [x(gap + 13), 400]]), colour, { line: 2, shade: [`M0 350 H480 V374 H0Z`] }); // prettier-ignore
        p.stroke([x(gap + 5), 330, x(gap + 2), 440, x(gap + 9), 548], 1.6, INK, 0.9, 0.9);
      }
      if (d.outer === 'bomber') {
        // A ribbed collar and hem, with a stripe round each.
        p.cel(bent([[x(n - 1), 240], [x(n + 18), 252, k * 0.1], [x(n + 22), 270], [x(gap + 2), 322, k * 0.1], [x(gap - 6), 322], [x(n + 2), 268, k * -0.08]]), d.trim); // prettier-ignore
        const at = h + r + 5;
        p.cel(`M${x(gap - 5)} 522 Q${x((at + gap) / 2)} 528 ${x(at)} 514 L${x(at - 5)} 544 Q${x((at + gap) / 2)} 556 ${x(gap - 4)} 550Z`, d.trim, { shade: [`M0 536 H480 V542 H0Z`] }); // prettier-ignore
        p.stroke([x(c - 18), 440, x(c - 30), 462, x(c - 34), 484], 5, INK, 0.9, 0.9);
        p.stroke([x(c - 18), 440, x(c - 30), 462, x(c - 34), 484], 2, d.trim, 0.9, 0.9);
      }
      if (d.outer === 'gilet') {
        p.cel(bent([[x(n - 1), 232], [x(n + 14), 238, k * 0.1], [x(n + 26), 268], [x(gap - 4), 310, k * 0.06], [x(n + 3), 276, k * -0.08]]), mix(colour, '#ffffff', 0.14)); // prettier-ignore
        p.stroke([x(gap - 6), 312, x(gap - 9), 420, x(gap + 1), 556], 5, INK, 0.9, 0.9);
        p.stroke([x(gap - 6), 312, x(gap - 9), 420, x(gap + 1), 556], 2, d.trim, 0.9, 0.9);
      }
    }
    if (d.neck === 'hood') this.hood();
  }

  private neckwear(): void {
    const { p, d, f } = this;
    const n = f.neck;
    const x = M - 4;
    const c = d.neckwearColour;
    if (d.neckwear === 'scarf') {
      p.cel(bent([[x + 16, 280], [x + 44, 284], [x + 58, 420, 0.04], [x + 46, 412], [x + 38, 424], [x + 30, 412], [x + 18, 420], [x + 12, 330, 0.02]]), c, { lit: [-8, 0] }); // prettier-ignore
      p.cel(bent([[x - n - 14, 238], [x + n + 18, 236, -0.16], [x + n + 30, 268, 0.2], [x + 24, 298, 0.14], [x - 18, 296, 0.06], [x - n - 28, 266, 0.14]]), c, { shade: [`M${x - 80} 220 H${x + 80} V248 Q${x} 274 ${x - 80} 246Z`, `M${x + 20} 300 Q${x + n + 14} 276 ${x + n + 10} 240 H400 V310Z`] }); // prettier-ignore
      p.stroke([x - n - 20, 262, x - 6, 284, x + n + 10, 262], 2.2);
      p.stroke([x - n - 8, 252, x, 270, x + n - 2, 258], 2);
    }
    if (d.neckwear === 'bandana') {
      p.cel(bent([[x - n - 16, 246], [x + n + 18, 246, -0.2], [x + n + 20, 264, 0.1], [x + 6, 336, 0.06], [x - 4, 338], [x - n - 18, 264, 0.06]]), c, { lit: [-8, -5] }); // prettier-ignore
      p.stroke([x - n - 8, 262, x - 14, 284, x - 6, 308], 2);
      p.stroke([x + n + 8, 262, x + 14, 284, x + 4, 306], 2);
    }
    if (d.neckwear === 'chain') {
      const path = `M${x - n - 6} 262 Q${x} 372 ${x + n + 8} 262`;
      p.outline(path, 6);
      p.outline(path, 3, '#f4c440');
      p.cel(`M${x - 6} 318 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0Z`, '#f4c440', { line: 2 });
    }
    if (d.neckwear === 'tie') {
      p.cel(`M${x - 8} 308 H${x + 9} L${x + 16} 470 L${x + 1} 494 L${x - 14} 470Z`, c, { shade: [`M${x + 3} 300 L${x + 5} 500 H${x + 40} V300Z`] }); // prettier-ignore
      p.cel(
        bent([
          [x - 12, 290],
          [x + 13, 290],
          [x + 8, 314],
          [x - 7, 314],
        ]),
        c,
      );
    }
  }

  private backpack(): void {
    const { p, d, f } = this;
    const w = f.shoulder + 6;
    p.cel(`M${M - w + 22} 268 Q${M} 236 ${M + w - 10} 268 Q${M + w + 12} 300 ${M + w + 14} 400 V486 Q${M + w + 8} 512 ${M + w - 20} 512 H${M - w + 20} Q${M - w - 10} 512 ${M - w - 12} 486 V400 Q${M - w - 10} 300 ${M - w + 22} 268Z`, d.bagColour, { lit: [-14, -6] }); // prettier-ignore
  }

  private straps(): void {
    const { p, d, f } = this;
    const c = d.bagColour;
    if (d.bag === 'backpack') {
      for (const k of sides) {
        const x = (v: number) => M - 3 + k * v;
        const strap = new Limb([[x(f.shoulder * 0.62), 266, 10, 10], [x(f.shoulder * 0.7), 320, 10, 10], [x(f.chest * 0.86), 384, 9, 9], [x(f.chest + 10), 432, 7, 7]]); // prettier-ignore
        p.cel(strap.all, c, { shade: [strap.band(0, 1, 0.3, 1)] });
        p.cel(strap.band(0.6, 0.7, -1.2, 1.2), '#e8e4e0', { line: 1.8 });
      }
    }
    if (d.bag === 'crossbody') {
      const strap = new Limb([[M + f.shoulder * 0.56, 268, 7, 7], [M + 6, 370, 7, 7], [M - f.hip * 0.86, 494, 7, 7]]); // prettier-ignore
      p.cel(strap.all, c, { shade: [strap.band(0, 1, 0.2, 1)] });
      p.at(M - f.hip - 2, 520, () => {
        p.cel('M-36 -34 Q0 -42 36 -34 Q42 0 36 32 Q0 40 -36 32 Q-42 0 -36 -34Z', c, { lit: [-8, -6] }); // prettier-ignore
        p.cel('M-37 -34 Q0 -42 37 -34 L38 -4 Q0 12 -38 -4Z', mix(c, '#ffffff', 0.14));
        p.cel('M-6 -4 h12 v14 h-12Z', '#f0d070', { line: 2 });
      }, { turn: 0.08 }); // prettier-ignore
    }
  }

  // Head --------------------------------------------------------------------------------------------

  private behindHead(): void {
    const { p, d, hair } = this;
    const style = HAIR[d.hair];
    const dark = shadowOf(mix(hair, '#302848', 0.12));
    if (d.hat !== 'headscarf') {
      const hidden = covers(d);
      const paint = () => {
        if (style.up && !(hidden && d.hair !== 'ponytail' && d.hair !== 'bunches')) p.cel(style.up, hair, { lit: [-7, -8] }); // prettier-ignore
        if (d.hair === 'braids') this.plaits();
        if (d.hair === 'locs') this.locs(ROPES.behind, dark);
        if (style.back) p.cel(style.back, d.hair === 'afro' ? hair : dark, d.hair === 'afro' ? { lit: [-10, -10] } : {}); // prettier-ignore
        if (!(hidden && style.up && d.hair !== 'ponytail' && d.hair !== 'bunches')) for (const s of style.behind ?? []) p.stroke(s, 2.2); // prettier-ignore
      };
      if (hidden) p.inside(BELOW_HAT, paint);
      else paint();
    }
    hatBehind(p, d);
  }

  /** Two plaits, hanging in front of the shoulders. */
  private plaits(): void {
    const { p, hair } = this;
    for (const k of sides) {
      for (let i = 5; i >= 0; i--) {
        const x = k * (78 + i * 3);
        const y = 34 + i * 25;
        const r = 17 - i * 0.9;
        p.cel(`M${x} ${y - r} C${x + r * 1.3} ${y - r} ${x + r * 1.1} ${y + r * 0.6} ${x} ${y + r} C${x - r * 1.1} ${y + r * 0.6} ${x - r * 1.3} ${y - r} ${x} ${y - r}Z`, hair, { lit: [-5, -5] }); // prettier-ignore
        p.stroke([x - r * 0.7, y - r * 0.4, x, y - r * 0.2, x + 2, y + r * 0.8], 1.8);
      }
      const [x, y] = [k * 95, 34 + 6 * 25 - 8];
      p.cel(`M${x - 8} ${y - 6} h16 v9 h-16Z`, this.d.top, { line: 2 });
      p.cel(`M${x - 8} ${y + 3} H${x + 8} L${x + 12} ${y + 24} L${x + 3} ${y + 19} L${x - 4} ${y + 27} L${x - 10} ${y + 18}Z`, hair, { lit: [-5, -4] }); // prettier-ignore
    }
  }

  private head(): void {
    const { p, d, hair } = this;
    const style = HAIR[d.hair];
    const scarf = d.hat === 'headscarf';
    const hidden = covers(d);
    if (!scarf) ears(p, d);
    const front = !scarf && style.front;
    face(p, d, hair, () => {
      // The fringe or the hat throws a shadow on the forehead.
      if (front && !OFF_FACE.has(d.hair)) p.at(3, 11, () => p.fill(front, this.dark));
      if (hidden && !scarf) p.fill('M-80 -90 H80 V-32 Q0 -14 -80 -20Z', this.dark);
    });
    if (front) {
      const paint = () => this.fringe(front);
      if (hidden) p.inside(BELOW_HAT, paint);
      else paint();
    }
    if (!scarf) earrings(p, d);
    overFace(p, d, d.hair === 'bald' && d.faceHair === 'none' ? mix(d.hairColour, d.skin, 0.2) : hair); // prettier-ignore
    hat(p, d);
  }

  private fringe(front: string): void {
    const { p, d, hair } = this;
    const { strands = [], shaved, matt } = HAIR[d.hair];
    const shaven = mix(hair, d.skin, 0.42);
    const buzz = d.hair === 'buzz';
    p.cel(front, buzz ? mix(hair, d.skin, 0.2) : hair, {
      lit: buzz ? [-4, -4] : [-7, -9],
      on: () => {
        if (shaved) p.fill(shaved, shaven);
        if (d.streaks) this.streaks(d.streaks);
        if (matt) return;
        // One soft band of light round the crown.
        p.c.globalAlpha = 0.3;
        p.fill('M-62 -62 C-54 -86 -38 -98 -18 -101 C-10 -101 -10 -94 -17 -91 C-34 -86 -45 -75 -52 -59 C-56 -52 -64 -54 -62 -62Z', '#ffffff'); // prettier-ignore
        p.c.globalAlpha = 1;
      },
    });
    for (const s of strands) p.stroke(s, 2.2, INK, 0.9, 0.1);
    if (d.hair === 'locs') this.locs(ROPES.front, hair);
  }

  private locs(ropes: readonly number[][], colour: string): void {
    const { p } = this;
    for (const [x0, y0, x1, y1, x2, y2] of ropes) {
      const rope = new Limb([
        [x0, y0, 7, 7],
        [x1, y1, 8, 8],
        [x2, y2, 6.5, 6.5],
      ]);
      p.cel(rope.band(0, 1, -1, 1, 11), colour, { line: 2.2, shade: [rope.band(0, 1, 0.3, 1)] });
      // The twist in it.
      for (let t = 0.2; t < 1; t += 0.2) p.stroke([...rope.spot(t, -0.9), ...rope.spot(t + 0.04, 0), ...rope.spot(t + 0.04, 0.7)], 1.5); // prettier-ignore
    }
  }

  /** Dyed locks in the fringe. */
  private streaks(colour: string): void {
    const { p } = this;
    p.fill(bent([[-50, -110], [-34, -114], [-22, -60, 0.1], [-30, 10, 0.05], [-52, 10], [-46, -50, 0.05]]), colour); // prettier-ignore
    p.fill(bent([[34, -120], [50, -112], [62, -50, 0.1], [90, 60], [60, 60], [50, -40, 0.05]]), colour); // prettier-ignore
  }
}

export function drawPerson(c: Ctx, look: Design): void {
  new Person(new Pen(c), wearing(look)).draw();
}
