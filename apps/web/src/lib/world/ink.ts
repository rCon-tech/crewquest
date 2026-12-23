import { mix } from '../stage/pixels';

/**
 * Paints figures the way pixel artists do: hard edges and a handful of tones for each colour, lit from
 * the top left, with a dark line where one thing passes in front of another.
 */

export const INK = '#231c33';
type Path = (p: Path2D) => void;
/** Which pixels a shape covers. */
export type Mask = Uint8Array;
/** A colour from its darkest shadow to its brightest light. The one in the middle is the colour itself. */
export type Ramp = readonly [string, string, string, string, string, string];

const rgb = (hex: string) => Number.parseInt(hex.slice(1), 16);
/** Where the light comes from: up, to the left, and a little in front. */
const LIGHT = { x: -0.52, y: -0.62, z: 0.59 };

/** How lit a surface is, as a place in a ramp. `facing` is 1 when it faces the light. */
function toneOf(facing: number): number {
  if (facing < -0.32) return 0;
  if (facing < 0.02) return 1;
  if (facing < 0.36) return 2;
  if (facing < 0.86) return 3;
  return facing < 0.97 ? 4 : 5;
}

type Bounds = { left: number; top: number; right: number; bottom: number };

export type Lock = {
  /** The curve it follows, from the root to the tip. */
  curve: [number, number, number, number, number, number, number, number];
  /** How wide it is at the root and at its widest. */
  root: number;
  wide: number;
  /** How wide the tip is. Nothing, unless it's been cut straight. */
  tip?: number;
  /** How far along the shine sits, or none. */
  shine?: number;
  /** Moves the whole lock up or down the ramp. */
  tone?: number;
  line?: boolean;
};

export class Sheet {
  /** What's there, as 0xRRGGBB plus one, or 0 for nothing. */
  private readonly px: Uint32Array;
  private readonly scratch: CanvasRenderingContext2D;
  /** The picture's real size. Everything is placed in units of `w` by `h`. */
  private readonly wide: number;
  private readonly tall: number;

  /** `scale` is how many pixels go into each unit. */
  constructor(
    w: number,
    h: number,
    private readonly scale = 1,
  ) {
    this.wide = Math.round(w * scale);
    this.tall = Math.round(h * scale);
    this.px = new Uint32Array(this.wide * this.tall);
    const el = document.createElement('canvas');
    el.width = this.wide;
    el.height = this.tall;
    this.scratch = el.getContext('2d', { willReadFrequently: true })!;
  }

  /** The pixels at least half inside a path, and inside `within` if it's given. */
  mask(path: Path, within?: Mask): Mask {
    const { scratch: c, wide, tall, scale } = this;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, wide, tall);
    c.setTransform(scale, 0, 0, scale, 0, 0);
    const p = new Path2D();
    path(p);
    c.fill(p);
    const { data } = c.getImageData(0, 0, wide, tall);
    const out = new Uint8Array(wide * tall);
    for (let i = 0; i < out.length; i++) {
      if (data[i * 4 + 3] > 127 && (!within || within[i])) out[i] = 1;
    }
    return out;
  }

  paint(mask: Mask, colour: string): void {
    const value = rgb(colour) + 1;
    for (let i = 0; i < mask.length; i++) if (mask[i]) this.px[i] = value;
  }

  /** A shape on its own, with no line round it. */
  fill(path: Path, colour: string, within?: Mask): Mask {
    const mask = this.mask(path, within);
    this.paint(mask, colour);
    return mask;
  }

  /** Washes a colour over whatever is there: a shadow, a blush or a glow. */
  tint(path: Path, colour: string, amount: number, within?: Mask): void {
    const mask = this.mask(path, within);
    const seen = new Map<number, number>();
    for (let i = 0; i < mask.length; i++) {
      const was = this.px[i];
      if (!mask[i] || !was) continue;
      let now = seen.get(was);
      if (now === undefined) {
        now = rgb(mix(`#${(was - 1).toString(16).padStart(6, '0')}`, colour, amount)) + 1;
        seen.set(was, now);
      }
      this.px[i] = now;
    }
  }

  /** Draws round a mask in a darker shade, wherever it passes over something. */
  private outline(mask: Mask, line: string, within?: Bounds): void {
    const value = rgb(line) + 1;
    this.edge(
      mask,
      (i) => {
        if (this.px[i]) this.px[i] = value;
      },
      within,
    );
  }

  /** A shape with a line round it. */
  part(path: Path, colour: string, line = mix(colour, INK, 0.62)): Mask {
    const mask = this.mask(path);
    this.outline(mask, line);
    this.paint(mask, colour);
    return mask;
  }

  /** A solid shape with a line round it, rounded off over `round` units at its edges and lit. */
  form(path: Path, ramp: Ramp, round: number, line: string | null = mix(ramp[0], INK, 0.5)): Mask {
    const mask = this.mask(path);
    if (line) this.outline(mask, line);
    this.light(mask, ramp, round);
    return mask;
  }

  private light(mask: Mask, ramp: Ramp, round: number): void {
    const { wide: w, tall: h } = this;
    const bounds = this.boundsOf(mask);
    const { left, top, right, bottom } = bounds;
    const far = Math.max(1.5, round * this.scale);
    const deep = new Float32Array(mask.length);
    // How far in from the edge each pixel is. The edge of the picture isn't an edge of the shape.
    const from = (i: number, j: number, step: number) => {
      if (deep[j] + step < deep[i]) deep[i] = deep[j] + step;
    };
    for (let i = 0; i < mask.length; i++) deep[i] = mask[i] ? far : 0;
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const i = y * w + x;
        if (!mask[i]) continue;
        if (x > 0) from(i, i - 1, 1);
        if (y > 0) from(i, i - w, 1);
        if (x > 0 && y > 0) from(i, i - w - 1, 1.41);
        if (x < w - 1 && y > 0) from(i, i - w + 1, 1.41);
      }
    }
    for (let y = bottom; y >= top; y--) {
      for (let x = right; x >= left; x--) {
        const i = y * w + x;
        if (!mask[i]) continue;
        if (x < w - 1) from(i, i + 1, 1);
        if (y < h - 1) from(i, i + w, 1);
        if (x < w - 1 && y < h - 1) from(i, i + w + 1, 1.41);
        if (x > 0 && y < h - 1) from(i, i + w - 1, 1.41);
      }
    }
    let height = deep.map((d) => far * 0.8 * Math.sqrt(1 - (1 - d / far) ** 2));
    // Smoothed, so that the tones make clean shapes.
    for (let n = 0; n < Math.min(6, 2 + far / 4); n++) height = this.smooth(height, mask, bounds);
    const tones = ramp.map((c) => rgb(c) + 1);
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const i = y * w + x;
        if (!mask[i]) continue;
        const at = (j: number, ok: boolean) => (ok ? height[j] : height[i]);
        const nx = (at(i - 1, x > 0) - at(i + 1, x < w - 1)) / 2;
        const ny = (at(i - w, y > 0) - at(i + w, y < h - 1)) / 2;
        const facing = (nx * LIGHT.x + ny * LIGHT.y + LIGHT.z) / Math.hypot(nx, ny, 1);
        this.px[i] = tones[toneOf(facing)];
      }
    }
  }

  private boundsOf(mask: Mask): Bounds {
    const { wide: w } = this;
    const b = { left: w, top: this.tall, right: -1, bottom: -1 };
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i]) continue;
      const x = i % w;
      if (x < b.left) b.left = x;
      if (x > b.right) b.right = x;
      const y = (i - x) / w;
      if (y < b.top) b.top = y;
      b.bottom = y;
    }
    return b;
  }

  private smooth(from: Float32Array, mask: Mask, { left, top, right, bottom }: Bounds) {
    const { wide: w, tall: h } = this;
    const out = new Float32Array(from.length);
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const i = y * w + x;
        if (!mask[i]) continue;
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            const yy = y + dy;
            sum += xx < 0 || yy < 0 || xx >= w || yy >= h ? from[i] : from[yy * w + xx];
          }
        }
        out[i] = sum / 9;
      }
    }
    return out;
  }

  /** A lock of hair: strands running along a curve, with a band of shine across them. */
  lock(lock: Lock, ramp: Ramp, within?: Mask): Mask {
    const { wide: w, tall: h, scale } = this;
    const [x0, y0, x1, y1, x2, y2, x3, y3] = lock.curve.map((v) => v * scale);
    const long = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2); // prettier-ignore
    const along = Math.ceil(long * 2);
    const mask = new Uint8Array(w * h);
    const tones = new Uint8Array(w * h);
    const bounds = { left: w, top: h, right: -1, bottom: -1 };
    const half = (t: number) => {
      const swell = lock.root + (lock.wide - lock.root) * Math.sin(Math.min(1, t / 0.5) * (Math.PI / 2)); // prettier-ignore
      const end = Math.max(0, (t - 0.5) / 0.5);
      return ((swell + ((lock.tip ?? 0) - swell) * end ** 1.7) * scale) / 2;
    };
    for (let n = 0; n <= along; n++) {
      const t = n / along;
      const s = 1 - t;
      const x = s ** 3 * x0 + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t ** 3 * x3;
      const y = s ** 3 * y0 + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t ** 3 * y3;
      const dx = s * s * (x1 - x0) + 2 * s * t * (x2 - x1) + t * t * (x3 - x2);
      const dy = s * s * (y1 - y0) + 2 * s * t * (y2 - y1) + t * t * (y3 - y2);
      const len = Math.hypot(dx, dy) || 1;
      const [ax, ay] = [-dy / len, dx / len];
      const wide = half(t);
      const across = Math.ceil(wide * 2);
      for (let m = -across; m <= across; m++) {
        const u = across === 0 ? 0 : m / across;
        const px = Math.floor(x + ax * u * wide);
        const py = Math.floor(y + ay * u * wide);
        if (px < 0 || py < 0 || px >= w || py >= h) continue;
        const i = py * w + px;
        if (within && !within[i]) continue;
        // Rounded across its width, with a strand or two picked out along it.
        const turn = u * 0.92;
        const facing = turn * (ax * LIGHT.x + ay * LIGHT.y) + Math.sqrt(1 - turn * turn) * 0.7;
        let tone = facing < 0.02 ? 1 : facing < 0.4 ? 2 : 3;
        const strand = Math.abs(u * wide) / scale;
        if (lock.wide > 5 && strand > 1.1 && strand < 1.7 && t > 0.3 && t < 0.86) tone -= 1;
        if (lock.shine !== undefined && facing > 0.3) {
          // The band is ragged, because each strand catches the light a little further along.
          const ragged = [0, 0.07, -0.04, 0.05, -0.02][Math.abs(Math.round(((u + 1) * wide) / scale)) % 5]; // prettier-ignore
          const off = Math.abs(t - lock.shine - ragged);
          if (off < 0.05) tone = 5;
          else if (off < 0.12) tone = 4;
        }
        bounds.left = Math.min(bounds.left, px);
        bounds.right = Math.max(bounds.right, px);
        bounds.top = Math.min(bounds.top, py);
        bounds.bottom = Math.max(bounds.bottom, py);
        mask[i] = 1;
        tones[i] = Math.min(5, Math.max(0, tone + (lock.tone ?? 0)));
      }
    }
    if (lock.line !== false) this.outline(mask, mix(ramp[0], INK, 0.35), bounds);
    const colours = ramp.map((c) => rgb(c) + 1);
    for (let y = bounds.top; y <= bounds.bottom; y++) {
      for (let i = y * w + bounds.left; i <= y * w + bounds.right; i++) {
        if (mask[i]) this.px[i] = colours[tones[i]];
      }
    }
    return mask;
  }

  /** Every pixel just outside a mask. */
  private edge(mask: Mask, on: (i: number) => void, within?: Bounds): void {
    const { wide: w, tall: h } = this;
    const { left, top, right, bottom } = within ?? { left: 0, top: 0, right: w - 1, bottom: h - 1 };
    for (let y = Math.max(0, top - 1); y <= Math.min(h - 1, bottom + 1); y++) {
      for (let x = Math.max(0, left - 1); x <= Math.min(w - 1, right + 1); x++) {
        const i = y * w + x;
        if (mask[i]) continue;
        if (x > 0 && mask[i - 1]) on(i);
        else if (x < w - 1 && mask[i + 1]) on(i);
        else if (y > 0 && mask[i - w]) on(i);
        else if (y < h - 1 && mask[i + w]) on(i);
      }
    }
  }

  /** The finished picture, with a dark line round the outside. */
  done(): HTMLCanvasElement {
    const { px, wide, tall, scratch: c } = this;
    const solid = px.map((v) => (v ? 1 : 0));
    const image = c.createImageData(wide, tall);
    const put = (i: number, value: number) =>
      image.data.set([value >> 16, (value >> 8) & 255, value & 255, 255], i * 4);
    for (let i = 0; i < px.length; i++) if (px[i]) put(i, px[i] - 1);
    const ink = rgb(INK);
    this.edge(Uint8Array.from(solid), (i) => put(i, ink));
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.putImageData(image, 0, 0);
    return c.canvas;
  }
}

/** The tones of a colour. Shadows lean blue and light leans warm. */
export const shades = (colour: string): Shades =>
  named([
    mix(colour, '#241a50', 0.62),
    mix(colour, '#2c2058', 0.44),
    mix(colour, '#342464', 0.22),
    colour,
    mix(colour, '#fff0c8', 0.26),
    mix(colour, '#fff6e0', 0.5),
  ]);

/** Skin goes redder in the shade, not bluer. */
export const skinShades = (colour: string): Shades =>
  named([
    mix(colour, '#5c1c44', 0.56),
    mix(colour, '#7c2848', 0.4),
    mix(colour, '#a03c50', 0.22),
    colour,
    mix(colour, '#fff0d8', 0.3),
    mix(colour, '#fff8ec', 0.54),
  ]);

/** Hair shines in a stronger colour, rather than going grey. */
export function hairShades(colour: string): Shades {
  const pale = [1, 3, 5].reduce((n, i) => n + Number.parseInt(colour.slice(i, i + 2), 16), 0) / 765;
  return named([
    mix(colour, '#20143c', 0.62),
    mix(colour, '#281848', 0.42),
    mix(colour, '#30204c', 0.2),
    colour,
    mix(colour, mix('#f0a860', '#ffffff', pale), 0.24),
    mix(colour, mix('#ffd8a0', '#ffffff', pale), 0.46),
  ]);
}

const named = (ramp: Ramp) => ({
  ramp,
  deep: ramp[0],
  dark: ramp[1],
  mid: ramp[2],
  base: ramp[3],
  light: ramp[4],
  bright: ramp[5],
});
export type Shades = ReturnType<typeof named>;

/** Shapes to paint. */
export const oval =
  (x: number, y: number, rx: number, ry: number, tilt = 0) =>
  (p: Path2D) =>
    p.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
export const box =
  (x: number, y: number, w: number, h: number, r = 0) =>
  (p: Path2D) =>
    p.roundRect(x, y, w, h, r);
export const poly =
  (...at: [x: number, y: number][]) =>
  (p: Path2D) => {
    at.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
  };
export const svg = (d: string) => (p: Path2D) => p.addPath(new Path2D(d));
/** A shape drawn round x = 0, put at `x`, and turned over left to right if `side` is -1. */
export const placed =
  (d: string, x: number, side: -1 | 1 = 1) =>
  (p: Path2D) =>
    p.addPath(new Path2D(d), new DOMMatrix([side, 0, 0, 1, x, 0]));
