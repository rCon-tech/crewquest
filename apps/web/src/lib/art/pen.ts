import type { Ctx } from '../stage/pixels';

/** Draws the way a TV cartoon is painted: a thin line, flat colour, one shadow, and soft corners. */

export const INK = '#1c1822';
/** How thick an outline is. */
export const LINE = 2.5;
export type Point = readonly [x: number, y: number];
/** A soft corner, and how far the line to it bows outwards, going clockwise. */
export type Bent = readonly [x: number, y: number, bow?: number];
type Shape = Path2D | string;

const pathOf = (d: Shape) => (typeof d === 'string' ? new Path2D(d) : d);

/** A colour with some of its red, green and blue taken away. */
function dim(colour: string, by: readonly [number, number, number]): string {
  const n = parseInt(colour.slice(1), 16);
  const part = (shift: number, k: number) => Math.round(((n >> shift) & 255) * k).toString(16).padStart(2, '0'); // prettier-ignore
  return `#${part(16, by[0])}${part(8, by[1])}${part(0, by[2])}`;
}
/** The colour cloth, hair and shoes go in shadow. */
export const shadowOf = (colour: string) => dim(colour, [0.7, 0.69, 0.8]);
/** Skin in shadow stays warm. */
export const skinShadow = (colour: string) => dim(colour, [0.86, 0.71, 0.68]);

export type Cel = {
  /** The colour it goes in shadow, if not the usual one. */
  dark?: string;
  /** Shapes that fall in shadow. */
  shade?: Shape[];
  /** Puts everything in shadow but a copy of the shape moved this far, which follows its edges. */
  lit?: Point;
  /** Shapes that catch the light. */
  light?: Shape[];
  glow?: string;
  /** How thick the outline is, or 0 for none. */
  line?: number;
  /** Anything else to draw on it, under its outline. */
  on?: () => void;
};

export class Pen {
  constructor(readonly c: Ctx) {
    c.lineJoin = 'round';
    c.lineCap = 'round';
  }

  /** Draws something moved, and turned over left to right if `flip` is set. */
  at(x: number, y: number, draw: () => void, { turn = 0, size = 1, wide = 1, flip = false } = {}) {
    const { c } = this;
    c.save();
    c.translate(x, y);
    c.scale(flip ? -size * wide : size * wide, size);
    c.rotate(turn);
    draw();
    c.restore();
  }

  fill(d: Shape, colour: string): void {
    this.c.fillStyle = colour;
    this.c.fill(pathOf(d));
  }

  cel(d: Shape, colour: string, cel: Cel = {}): void {
    const { c } = this;
    const path = pathOf(d);
    const dark = cel.dark ?? shadowOf(colour);
    this.fill(path, cel.lit ? dark : colour);
    this.inside(path, () => {
      if (cel.lit) {
        c.save();
        c.translate(...cel.lit);
        this.fill(path, colour);
        c.restore();
      }
      for (const s of cel.shade ?? []) this.fill(s, dark);
      for (const s of cel.light ?? []) this.fill(s, cel.glow ?? '#ffffff');
      cel.on?.();
    });
    if (cel.line !== 0) this.outline(path, cel.line);
  }

  outline(d: Shape, wide = LINE, colour = INK): void {
    this.c.strokeStyle = colour;
    this.c.lineWidth = wide;
    this.c.stroke(pathOf(d));
  }

  /** Draws only where a shape already is. */
  inside(d: Shape, draw: () => void): void {
    this.c.save();
    this.c.clip(pathOf(d));
    draw();
    this.c.restore();
  }

  /** One stroke of a brush through a curve of 3 or 4 points: thick in the middle, or at one end. */
  stroke(curve: readonly number[], wide = LINE, colour = INK, from = 0.25, to = 0.25): void {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = curve.length === 6
      ? [curve[0], curve[1], (curve[0] + 2 * curve[2]) / 3, (curve[1] + 2 * curve[3]) / 3, (curve[4] + 2 * curve[2]) / 3, (curve[5] + 2 * curve[3]) / 3, curve[4], curve[5]]
      : curve; // prettier-ignore
    const left: Point[] = [];
    const right: Point[] = [];
    const steps = 18;
    for (let n = 0; n <= steps; n++) {
      const t = n / steps;
      const s = 1 - t;
      const x = s ** 3 * x0 + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t ** 3 * x3;
      const y = s ** 3 * y0 + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t ** 3 * y3;
      const dx = s * s * (x1 - x0) + 2 * s * t * (x2 - x1) + t * t * (x3 - x2);
      const dy = s * s * (y1 - y0) + 2 * s * t * (y2 - y1) + t * t * (y3 - y2);
      const long = Math.hypot(dx, dy) || 1;
      const end = t < 0.5 ? from : to;
      const w = (wide / 2) * (end + (1 - end) * Math.sin(Math.PI * t) ** 0.7);
      left.push([x - (dy / long) * w, y + (dx / long) * w]);
      right.unshift([x + (dy / long) * w, y - (dx / long) * w]);
    }
    this.fill(poly([...left, ...right]), colour);
  }
}

export function poly(points: readonly Point[]): Path2D {
  const p = new Path2D();
  points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}

/** How much is rounded off a gentle bend, the tip of a point, and a corner that cuts in. */
const ROUND = { bend: 26, tip: 12, in: 5 };

/** A closed shape with a soft corner at each point, for hair, collars and folds. Goes clockwise. */
export function bent(points: readonly Bent[], round = ROUND): string {
  // Written out rather than made into a Path2D, because servers load this too and have no canvas.
  const count = points.length;
  const sides = points.map(([x0, y0], i) => {
    const [x1, y1, bow = 0] = points[(i + 1) % count];
    const [dx, dy] = [x1 - x0, y1 - y0];
    const via: Point = [(x0 + x1) / 2 + dy * bow, (y0 + y1) / 2 - dx * bow];
    return { from: [x0, y0] as Point, via, to: [x1, y1] as Point, long: Math.hypot(dx, dy) || 1 };
  });
  // A shape drawn the other way round, or turned over, has its corners the other way out.
  const area = points.reduce((sum, [x, y], i) => sum + x * points[(i + 1) % count][1] - y * points[(i + 1) % count][0], 0); // prettier-ignore
  const corner = sides.map((side, i) => {
    const last = sides[(i + count - 1) % count];
    const [ax, ay] = [side.from[0] - last.via[0], side.from[1] - last.via[1]];
    const [bx, by] = [side.via[0] - side.from[0], side.via[1] - side.from[1]];
    const out = (ax * by - ay * bx) * area >= 0;
    // From 0 for no corner at all to 2 for one that doubles back.
    const turn = 1 - (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1);
    if (!out) return round.in;
    return round.bend + (round.tip - round.bend) * Math.min(1, Math.max(0, turn - 0.4));
  });
  const along = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; // prettier-ignore
  const say = ([x, y]: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  const parts = sides.map(({ from, via, to, long }, i) => {
    const t0 = Math.min(0.4, corner[i] / long);
    const t1 = 1 - Math.min(0.4, corner[(i + 1) % count] / long);
    const spot = (t: number) => along(along(from, via, t), along(via, to, t), t);
    const middle = along(along(from, via, t0), along(via, to, t0), t1);
    return { start: spot(t0), middle, end: spot(t1), corner: to };
  });
  const to = parts.map((q, i) => `Q${say(q.middle)} ${say(q.end)} Q${say(q.corner)} ${say(parts[(i + 1) % count].start)}`); // prettier-ignore
  return `M${say(parts[0].start)} ${to.join(' ')}Z`;
}

/** A point down the middle of a limb, and how far it reaches to each side of it. */
export type Joint = readonly [x: number, y: number, left: number, right: number];

/** An arm, a leg or a sleeve: smooth down both sides, and as lumpy as its joints say. */
export class Limb {
  private readonly along: { at: Point; out: Point; left: number; right: number }[] = [];

  constructor(joints: readonly Joint[]) {
    const at = (i: number) => joints[Math.min(joints.length - 1, Math.max(0, i))];
    const mids: Joint[] = [];
    for (let i = 0; i < joints.length - 1; i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      for (let n = 0; n < 12; n++) {
        const t = n / 12;
        const mid = (k: 0 | 1 | 2 | 3) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); // prettier-ignore
        mids.push([mid(0), mid(1), mid(2), mid(3)]);
      }
    }
    mids.push(joints[joints.length - 1]);
    mids.forEach(([x, y, left, right], i) => {
      const [px, py] = mids[Math.max(0, i - 1)];
      const [nx, ny] = mids[Math.min(mids.length - 1, i + 1)];
      const long = Math.hypot(nx - px, ny - py) || 1;
      this.along.push({ at: [x, y], out: [(ny - py) / long, -(nx - px) / long], left, right });
    });
  }

  /** A spot `t` of the way down, from its left edge (-1) to its right (1), going downwards. */
  spot(t: number, across = 0): Point {
    const { at, out, left, right } = this.along[Math.round(t * (this.along.length - 1))];
    const w = across * (across < 0 ? left : right);
    return [at[0] + out[0] * w, at[1] + out[1] * w];
  }

  /** A band of it, between two places down it and two across. */
  band(t0: number, t1: number, from = -1, to = 1, round = 0): Path2D {
    const steps = Math.max(2, Math.round((t1 - t0) * (this.along.length - 1)));
    const side = (across: number) => Array.from({ length: steps + 1 }, (_, i) => this.spot(t0 + ((t1 - t0) * i) / steps, across)); // prettier-ignore
    const [a, b] = [side(from), side(to)];
    const p = new Path2D();
    a.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    const end = b[b.length - 1];
    if (round) {
      const [x, y] = this.spot(Math.min(1, t1));
      const [fx, fy] = this.spot(Math.max(0, t1 - 0.05));
      const long = Math.hypot(x - fx, y - fy) || 1;
      const [mx, my] = [(a[a.length - 1][0] + end[0]) / 2, (a[a.length - 1][1] + end[1]) / 2];
      p.quadraticCurveTo(mx + ((x - fx) / long) * round, my + ((y - fy) / long) * round, ...end);
    }
    b.reverse().forEach(([x, y]) => p.lineTo(x, y));
    p.closePath();
    return p;
  }

  /** The whole of it. */
  get all(): Path2D {
    return this.band(0, 1);
  }
}
