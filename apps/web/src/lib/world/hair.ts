import type { Design } from '../art/design';
import { oval, type Lock, type Mask, type Ramp, type Sheet } from './ink';

/**
 * Hair, built up lock by lock from the crown. Every place is measured across from the middle of the
 * face and down from the crown, for a head 45 wide and 70 tall, then squeezed to fit whoever wears it.
 */

/** How to fit it on a head: where the middle and the top are, and how big it is each way. */
export type Fit = {
  x: number;
  y: number;
  across: number;
  down: number;
  /** How far out the hair behind the shoulders goes, next to the rest. */
  behind: number;
};

type Curve = Lock['curve'];
type Tuft = [curve: Curve, wide: number, more?: Partial<Lock>];
type Style = {
  /** What hangs behind the neck and shoulders. */
  back?: Tuft[];
  /** Combed back from the hairline, so nothing falls over the face. */
  combed?: boolean;
  /** The skull under the locks, down to the hairline. */
  cap: string;
  /** Furthest back first. */
  front: Tuft[];
};

const CAP = 'M-24.5 50 C-31 3 31 3 24.5 50 L21.8 49 Q22 37 17 31 Q0 24 -17 31 Q-22 37 -21.8 49Z';
const HIGH = 'M-24 46 C-29 5 29 5 24 46 L21.6 45 Q21.6 33 16 27 Q0 20 -16 27 Q-21.6 33 -21.6 45Z';

const mirror = (tufts: Tuft[], more: Partial<Lock> = {}): Tuft[] =>
  tufts.map(([curve, wide, own]) => [
    curve.map((v, i) => (i % 2 ? v : -v)) as Curve,
    wide,
    { ...own, ...more },
  ]);

/** Hair falling past the shoulders on the left, to be turned over for the right. */
const FALL: Tuft[] = [
  [[-16, 16, -34, 38, -28, 76, -36, 112], 17, { shine: 0.42 }],
  [[-14, 18, -30, 44, -22, 84, -26, 118], 15, { tone: -1 }],
  [[-18, 22, -34, 46, -33, 78, -29, 104], 10, { shine: 0.4 }],
];

const STYLES: Partial<Record<Design['hair'], Style>> = {
  short: {
    // The top, sticking up a little.
    back: [
      [[12, 22, 17, 13, 21, 10, 27, 11], 10, { tone: -1 }],
      [[2, 20, 6, 10, 10, 6, 17, 5], 9],
      [[-14, 22, -14, 12, -10, 7, -4, 5], 9],
    ],
    cap: CAP,
    front: [
      // Down to the ears.
      [[12, 13, 28, 18, 26, 36, 23.4, 52], 9, { tone: -1 }],
      [[-10, 13, -28, 18, -26, 36, -23.4, 52], 9, { shine: 0.45 }],
      // The fringe, brushed to one side.
      [[-4, 11, -26, 14, -26, 30, -21, 44], 11, { shine: 0.38 }],
      [[-4, 10, -18, 14, -22, 28, -16, 41], 12, { shine: 0.4 }],
      [[-6, 11, -10, 18, -10, 30, -5, 40], 12, { shine: 0.42 }],
      [[-6, 11, 2, 16, 4, 28, 6, 39], 12, { shine: 0.42 }],
      [[-4, 10, 14, 14, 16, 28, 14, 41], 12, { shine: 0.4 }],
      [[-2, 10, 22, 13, 24, 28, 20.6, 45], 11, { tone: -1 }],
    ],
  },
  swept: {
    cap: CAP,
    front: [
      [[-8, 14, -28, 16, -28, 36, -23, 54], 11, { shine: 0.4 }],
      [[-6, 14, -22, 16, -25, 30, -21, 44], 10, { shine: 0.4 }],
      [[14, 12, 30, 18, 29, 40, 23, 58], 11, { tone: -1 }],
      [[-10, 18, -6, 7, 16, 5, 28, 17], 12, { shine: 0.35 }],
      [[-10, 21, -2, 9, 24, 10, 27, 34], 13, { shine: 0.34 }],
      [[-10, 22, 2, 12, 22, 16, 23, 45], 12, { shine: 0.36 }],
      [[-10, 23, -2, 18, 14, 22, 16, 42], 11, { shine: 0.42 }],
      [[-10, 22, -8, 24, 4, 26, 6, 36], 8, { tone: -1 }],
    ],
  },
  long: {
    back: [...FALL, ...mirror(FALL, { shine: undefined })],
    cap: CAP,
    front: [
      [[6, 11, 30, 12, 31, 40, 26, 66], 13, { tone: -1 }],
      [[2, 11, -28, 10, -31, 40, -26, 66], 13, { shine: 0.36 }],
      [[6, 12, 28, 16, 27, 52, 31, 92], 10, { shine: 0.3 }],
      [[4, 12, -26, 16, -28, 52, -31, 92], 10, { shine: 0.34 }],
      [[5, 9, 22, 12, 26, 28, 22, 50], 13, { shine: 0.42 }],
      [[6, 9, -14, 10, -26, 24, -22, 50], 13, { shine: 0.42 }],
      [[6, 9, -4, 14, -14, 30, -20, 42], 13, { shine: 0.44 }],
      [[5, 9, 12, 14, 17, 26, 21, 40], 11, { shine: 0.44 }],
    ],
  },
  bob: {
    back: [
      [[-14, 18, -36, 34, -34, 64, -22, 86], 18, { tip: 5 }],
      [[14, 18, 36, 34, 34, 64, 22, 86], 18, { tip: 5, tone: -1 }],
      [[0, 30, 0, 50, 0, 66, 0, 82], 40, { tip: 30, tone: -2 }],
    ],
    cap: CAP,
    front: [
      [[4, 11, 32, 12, 34, 46, 25, 78], 14, { tone: -1 }],
      [[2, 11, -32, 10, -35, 46, -25, 78], 14, { shine: 0.38 }],
      [[8, 12, 28, 18, 27, 44, 27, 68], 9, { shine: 0.36 }],
      [[-2, 12, -26, 16, -28, 44, -28, 68], 9, { shine: 0.4 }],
      [[8, 11, 24, 16, 24, 32, 18, 45], 11, { shine: 0.42 }],
      [[-4, 11, -22, 14, -25, 30, -20, 45], 11, { shine: 0.42 }],
      [[-2, 10, -12, 14, -17, 30, -11, 43], 11, { shine: 0.44 }],
      [[2, 9, 16, 12, 16, 30, 9, 43], 12, { shine: 0.44 }],
      [[2, 9, 2, 16, -3, 30, -1, 42], 13, { shine: 0.44 }],
    ],
  },
  ponytail: {
    combed: true,
    back: [
      [[8, 8, 44, -4, 48, 44, 32, 92], 17, { shine: 0.36 }],
      [[8, 10, 38, 4, 42, 46, 40, 84], 11, { tone: -1 }],
    ],
    cap: CAP,
    front: [
      [[-2, 26, -4, 16, 0, 11, 9, 9], 14, { shine: 0.5 }],
      [[22, 44, 25, 34, 20, 18, 10, 9], 10, { tone: -1 }],
      [[-22, 46, -27, 30, -18, 12, 6, 8], 11, { shine: 0.55 }],
      [[-17, 34, -18, 20, -8, 12, 8, 8], 11, { shine: 0.5 }],
      [[16, 32, 17, 22, 14, 13, 9, 8], 10],
      [[4, 20, 18, 18, 25, 30, 22, 52], 9, { shine: 0.4 }],
      [[4, 20, -12, 17, -24, 26, -22, 54], 10, { shine: 0.45 }],
      [[5, 20, -4, 21, -14, 28, -17, 40], 8, { shine: 0.5 }],
    ],
  },
  bun: {
    combed: true,
    cap: HIGH,
    front: [
      [[22, 50, 27, 30, 20, 14, 4, 8], 11, { tone: -1 }],
      [[-22, 50, -28, 28, -18, 12, 0, 8], 11, { shine: 0.55 }],
      [[-17, 36, -17, 18, -8, 11, 0, 7], 11, { shine: 0.5 }],
      [[16, 36, 17, 19, 10, 12, 2, 7], 10],
      [[-7, 32, -8, 18, -4, 12, 0, 7], 10, { shine: 0.5 }],
      [[6, 32, 6, 18, 4, 12, 0, 7], 9],
      [[20, 40, 25, 42, 24, 52, 22, 62], 4],
      [[-20, 40, -26, 42, -25, 52, -22, 62], 4, { shine: 0.4 }],
    ],
  },
  quiff: {
    cap: HIGH,
    front: [
      [[14, 14, 28, 18, 26, 36, 23, 52], 8, { tone: -1 }],
      [[-14, 14, -28, 18, -26, 36, -23, 52], 8, { shine: 0.45 }],
      [[-16, 30, -28, 18, -16, 8, 2, 11], 13, { tone: -1 }],
      [[-16, 31, -22, 10, 4, 1, 27, 12], 14, { shine: 0.4 }],
      [[-14, 32, -14, 13, 10, 6, 28, 21], 14, { shine: 0.42 }],
      [[-13, 32, -6, 16, 12, 10, 24, 28], 12, { shine: 0.4 }],
      [[-10, 32, 0, 22, 10, 20, 17, 30], 9, { tone: -1 }],
    ],
  },
  slick: {
    combed: true,
    cap: HIGH,
    front: [
      [[21, 48, 28, 28, 26, 14, 18, 9], 9, { tone: -1 }],
      [[-21, 48, -28, 28, -24, 14, -16, 8], 9, { shine: 0.5 }],
      [[17, 35, 20, 18, 17, 9, 10, 5], 10, { tone: -1 }],
      [[-17, 36, -21, 18, -16, 8, -7, 5], 10, { shine: 0.45 }],
      [[10, 32, 12, 16, 10, 7, 4, 4], 10],
      [[-10, 33, -13, 16, -9, 7, -1, 4], 10, { shine: 0.45 }],
      [[0, 32, 0, 16, 0, 8, 2, 3], 10, { shine: 0.45 }],
    ],
  },
};

const { short, swept, long, bob, quiff } = STYLES as Record<string, Style>;
/** Parted in the middle, down to the ears. */
const PARTED = long.front.slice(4);
/** The rest, made out of those. */
Object.assign(STYLES, {
  messy: short,
  pixie: swept,
  undercut: quiff,
  wavy: long,
  spiky: {
    ...short,
    back: [
      ...mirror([
        [[8, 24, 26, 22, 32, 20, 40, 24], 11],
        [[8, 20, 22, 10, 30, 8, 37, 8], 11],
      ]),
      [[8, 24, 26, 22, 32, 20, 40, 24], 11, { tone: -1 }],
      [[8, 20, 22, 10, 30, 8, 37, 8], 11, { tone: -1 }],
      [[4, 20, 12, 8, 16, 2, 21, -2], 11],
      [[-4, 20, -10, 8, -10, 2, -12, -3], 11],
    ],
  },
  curtains: { cap: CAP, front: [...short.front.slice(0, 2), ...PARTED] },
  mullet: {
    ...short,
    back: [
      [[-12, 30, -28, 50, -24, 70, -30, 88], 15, { tone: -1 }],
      [[12, 30, 28, 50, 24, 70, 30, 88], 15, { tone: -1 }],
    ],
  },
  spacebuns: { cap: CAP, front: bob.front.slice(4) },
  bunches: {
    cap: CAP,
    back: [...mirror([[[18, 28, 46, 12, 46, 50, 37, 76], 14]], { shine: 0.4 }), [[18, 28, 46, 12, 46, 50, 37, 76], 14, { tone: -1 }]], // prettier-ignore
    front: [...short.front.slice(0, 2), ...PARTED],
  },
  braids: {
    cap: CAP,
    back: [...mirror([[[18, 34, 34, 44, 36, 80, 34, 112], 9]], { tip: 4 }), [[18, 34, 34, 44, 36, 80, 34, 112], 9, { tip: 4, tone: -1 }]], // prettier-ignore
    front: [...short.front.slice(0, 2), ...PARTED],
  },
  locs: {
    ...long,
    front: long.front.map(([curve, wide, more]): Tuft => [curve, wide * 0.72, { ...more, shine: undefined, tip: 3 }]), // prettier-ignore
  },
} satisfies Partial<Record<Design['hair'], Style>>);

const CURLS: [x: number, y: number, r: number][] = [
  [26, 60, 6.4],
  [-26, 60, 6.4],
  [30, 49, 8],
  [-30, 49, 8],
  [31, 36, 8.6],
  [-31, 36, 8.6],
  [26, 23, 9.4],
  [-26, 23, 9.4],
  [17, 13, 9.6],
  [-17, 13, 9.6],
  [6, 8, 9.6],
  [-6, 8, 9.6],
  [22, 36, 6.6],
  [-22, 36, 6.6],
  [13, 22, 8.6],
  [-13, 22, 8.6],
  [0, 18, 9],
  [16, 33, 6.4],
  [-16, 34, 6.6],
  [6, 31, 6.8],
  [-6, 32, 7], // prettier-ignore
];

export class Hair {
  private readonly style: Style | undefined;
  /** Where locks may go: below a hat, or off the forehead. */
  private allowed: Mask | undefined;

  constructor(
    private readonly s: Sheet,
    private readonly fit: Fit,
    private readonly hair: Design['hair'],
    private readonly ramp: Ramp,
    /** Under a hat, nothing sticks up. */
    private readonly covered: boolean,
  ) {
    this.style = STYLES[hair];
    if (covered)
      this.allowed = s.mask(this.at('M-25 33 Q-36 42 -42 74 V200 H42 V74 Q36 42 25 33Z'));
    else if (this.style?.combed) {
      const open = s.mask(this.at('M-21.6 90 V45 Q-21.6 33 -16 27 Q0 20 16 27 Q21.6 33 21.6 45 V90Z')); // prettier-ignore
      this.allowed = open.map((v) => 1 - v);
    }
  }

  private grow([curve, wide, more]: Tuft, out = 1): void {
    const { x, y, across, down } = this.fit;
    const at = curve.map((v, i) => (i % 2 ? y + v * down : x + v * across * out)) as Curve;
    const width = wide * across;
    const tip = more?.tip && more.tip * across;
    this.s.lock({ curve: at, root: width * 0.5, wide: width, ...more, tip }, this.ramp, this.allowed); // prettier-ignore
  }

  /** A shape in the units above, fitted to this head. */
  private at(d: string) {
    const { x, y, across, down } = this.fit;
    return (p: Path2D) => p.addPath(new Path2D(d), new DOMMatrix([across, 0, 0, down, x, y]));
  }

  private round(x: number, y: number, rx: number, ry = rx) {
    const { fit } = this;
    return oval(fit.x + x * fit.across, fit.y + y * fit.down, rx * fit.across, ry * fit.across);
  }

  back(): void {
    const { allowed } = this;
    if (!this.covered) this.allowed = undefined;
    this.style?.back?.forEach((t) => this.grow(t, this.fit.behind));
    if (this.hair === 'ponytail' && !this.covered) {
      this.s.form(this.round(2, 19, 17, 12), this.ramp, 10 * this.fit.across);
    }
    if (this.hair === 'spacebuns' && !this.covered) {
      for (const x of [-21, 21]) this.s.form(this.round(x, 7, 10.5, 9), this.ramp, 8 * this.fit.across); // prettier-ignore
    }
    if (this.hair === 'bun' && !this.covered) {
      const { s, ramp } = this;
      s.form(this.round(1, 5.5, 12, 9), ramp, 8 * this.fit.across);
      this.grow([[-9, 8, -6, -3, 6, -2, 10, 5], 5, { shine: 0.4 }]);
      this.grow([[-7, 11, -2, 3, 5, 4, 9, 10], 4, { tone: -1 }]);
    }
    this.allowed = allowed;
  }

  /** The hair over the top of the face. */
  front(face: Mask, shadow: string): void {
    const { s, ramp, hair } = this;
    const { across } = this.fit;
    if (hair === 'bald') return;
    if (hair === 'buzz' || hair === 'mohawk') {
      const cap = s.form(this.at('M-23.4 46 C-27.6 7 27.6 7 23.4 46 L21.8 44 L20.4 34 Q17 29 12 28.6 Q0 25.6 -12 28.6 Q-17 29 -20.4 34 L-21.8 44Z'), ramp, 13 * across); // prettier-ignore
      // Cropped close, so it's grain and not locks.
      for (let y = 12; y < 44; y += 2.6) {
        for (let x = -24; x < 24; x += 3.4) {
          const jog = (y / 2.6) % 2 < 1 ? 0 : 1.7;
          s.tint(this.round(x + jog, y, 0.5, 0.7), ramp[0], 0.35, cap);
        }
      }
      if (hair === 'mohawk' && !this.covered) {
        this.grow([[3, 24, 14, 16, 12, 4, 15, -3], 12, { tone: -1 }]);
        this.grow([[-3, 24, -14, 16, -12, 4, -15, -3], 12, { shine: 0.4 }]);
        this.grow([[0, 6, 1, 14, -2, 24, 0, 36], 14, { shine: 0.4 }]);
      }
      return;
    }
    if (hair === 'curly' || hair === 'afro') {
      const big = hair === 'afro' ? 1.22 : 1;
      s.tint(this.at('M-24 40 Q0 48 24 40 V20 H-24Z'), shadow, 0.34, face);
      for (const [x0, y, r0] of CURLS) {
        const [x, r] = [Math.abs(x0) > 20 ? x0 * big : x0, r0 * (Math.abs(x0) > 20 ? big : 1)];
        if (this.covered && y < 36) continue;
        s.form(this.round(x, y, r), ramp, r * 0.9 * across);
        // Each curl winds in on itself.
        this.grow([[x - r * 0.5, y + r * 0.35, x - r * 0.7, y - r * 0.7, x + r * 0.7, y - r * 0.7, x + r * 0.45, y + r * 0.3], r * 0.34, { tone: -1, line: false }]); // prettier-ignore
      }
      return;
    }
    const { cap, front } = this.style!;
    if (cap === CAP)
      s.tint(this.at('M-24 42 Q-12 48 0 43 Q12 48 24 42 V20 H-24Z'), shadow, 0.34, face); // prettier-ignore
    else s.tint(this.at('M-24 31 Q0 27 24 31 V16 H-24Z'), shadow, 0.34, face);
    if (!this.covered) s.form(this.at(cap), ramp, 14 * across);
    front.forEach((t) => this.grow(t));
  }
}
