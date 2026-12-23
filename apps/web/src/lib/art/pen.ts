import type { Ctx } from '../stage/pixels';

/** Draws the way a cartoonist does: flat colour, a clean shadow inside it, and an inked line round it. */

export const INK = '#1b1722';
export type Point = readonly [x: number, y: number];
/** A corner, and how far the line to it bows out to its left. */
export type Bent = readonly [x: number, y: number, bow?: number];

export type Fill = {
  colour: string;
  /** Shapes that fall in shadow. */
  shade?: (Path2D | string)[];
  /** How dark the shadow is, from 0 to 1. */
  depth?: number;
  /** How far the edge of the shadow fades. None makes a hard edge. */
  soft?: number;
  /** Shapes that catch the light, and its colour. */
  light?: (Path2D | string)[];
  glow?: string;
  /** How thick the outline is, or none. */
  line?: number;
};

const pathOf = (d: Path2D | string) => (typeof d === 'string' ? new Path2D(d) : d);

export class Pen {
  constructor(readonly c: Ctx) {
    c.lineJoin = 'round';
    c.lineCap = 'round';
  }

  /** Draws something moved, and turned over left to right if `flip` is set. */
  at(x: number, y: number, draw: () => void, { turn = 0, size = 1, flip = false } = {}): void {
    const { c } = this;
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.scale(flip ? -size : size, size);
    draw();
    c.restore();
  }

  shape(d: Path2D | string, fill: Fill): void {
    const { c } = this;
    const path = pathOf(d);
    c.fillStyle = fill.colour;
    c.fill(path);
    this.inside(path, () => {
      c.globalCompositeOperation = 'multiply';
      c.globalAlpha = fill.depth ?? 0.46;
      for (const d of fill.shade ?? []) this.airbrush(pathOf(d), '#6a6290', fill.soft ?? 7);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 0.6;
      for (const d of fill.light ?? []) this.airbrush(pathOf(d), fill.glow ?? '#fffaf0', 2);
    });
    if (fill.line === 0) return;
    c.strokeStyle = INK;
    c.lineWidth = fill.line ?? 3.4;
    c.stroke(path);
  }

  /** Fills a shape with a soft edge. Only its shadow lands on the picture, as Safari has no blur filter. */
  private airbrush(path: Path2D, colour: string, soft: number): void {
    const { c } = this;
    const { a, b } = c.getTransform();
    const size = Math.hypot(a, b);
    const away = 4000;
    c.save();
    c.shadowColor = colour;
    c.shadowBlur = soft * size;
    // A shadow's place is in real pixels, whichever way the drawing is turned.
    c.shadowOffsetX = away;
    const moved = new Path2D();
    const back = c.getTransform().inverse();
    const from = back.transformPoint({ x: 0, y: 0 });
    const to = back.transformPoint({ x: -away, y: 0 });
    moved.addPath(path, new DOMMatrix([1, 0, 0, 1, to.x - from.x, to.y - from.y]));
    c.fillStyle = '#000000';
    c.fill(moved);
    c.restore();
  }

  /** Draws only where a shape already is. */
  inside(d: Path2D | string, draw: () => void): void {
    this.c.save();
    this.c.clip(pathOf(d));
    draw();
    this.c.restore();
  }

  /** One stroke of a brush: thin where it starts and ends, and thick in the middle. */
  stroke(curve: readonly number[], wide = 4, colour = INK, from = 0.15, to = 0.15): void {
    const [x0, y0, x1, y1, x2, y2, x3, y3] =
      curve.length === 6 ? [...curve.slice(0, 4), ...curve.slice(2)] : curve;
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
    const p = new Path2D();
    [...left, ...right].forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
    this.c.fillStyle = colour;
    this.c.fill(p);
  }
}

/** A closed shape with a corner at each point, for hair and torn edges. */
export function bent(points: readonly Bent[]): string {
  // Written out rather than made into a Path2D, because servers load this too and have no canvas.
  const to = points.map((_, i) => {
    const [x0, y0] = points[i];
    const [x1, y1, bow = 0] = points[(i + 1) % points.length];
    const [dx, dy] = [x1 - x0, y1 - y0];
    return `Q${(x0 + x1) / 2 + dy * bow} ${(y0 + y1) / 2 - dx * bow} ${x1} ${y1}`;
  });
  return `M${points[0][0]} ${points[0][1]} ${to.join(' ')}Z`;
}

/** A rounded tube through some points, each with its own width: an arm, a sleeve or a leg. */
export function tube(
  joints: readonly (readonly [x: number, y: number, wide: number])[],
  /** Rounds off the start, like a shoulder or an elbow. */
  capped = false,
): Path2D {
  // More points along a smooth curve through the joints.
  const along: [number, number, number][] = [];
  const at = (i: number) => joints[Math.min(joints.length - 1, Math.max(0, i))];
  for (let i = 0; i < joints.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let n = 0; n < 10; n++) {
      const t = n / 10;
      const mid = (k: 0 | 1 | 2) =>
        0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); // prettier-ignore
      along.push([mid(0), mid(1), mid(2)]);
    }
  }
  along.push([...joints[joints.length - 1]]);
  const side = (sign: number) =>
    along.map(([x, y, w], i): Point => {
      const [px, py] = along[Math.max(0, i - 1)];
      const [nx, ny] = along[Math.min(along.length - 1, i + 1)];
      const long = Math.hypot(nx - px, ny - py) || 1;
      return [x - ((ny - py) / long) * (w / 2) * sign, y + ((nx - px) / long) * (w / 2) * sign];
    });
  const p = new Path2D();
  [...side(1), ...side(-1).reverse()].forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  if (capped) {
    const [x, y, w] = along[0];
    const turn = Math.atan2(along[1][1] - y, along[1][0] - x);
    p.arc(x, y, w / 2, turn - Math.PI / 2, turn + Math.PI / 2, true);
  }
  p.closePath();
  return p;
}
