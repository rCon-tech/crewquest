import { mix } from '../stage/pixels';

/**
 * Paints figures the way pixel artists do: flat shapes with hard edges, a shadow and a light on each,
 * and a dark line where one thing passes in front of another.
 */

export const INK = '#231c33';
type Path = (p: Path2D) => void;
/** Which pixels a shape covers. */
export type Mask = Uint8Array;

const rgb = (hex: string) => Number.parseInt(hex.slice(1), 16);

export class Sheet {
  /** What's there, as 0xRRGGBB plus one, or 0 for nothing. */
  private readonly px: Uint32Array;
  private readonly scratch: CanvasRenderingContext2D;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.px = new Uint32Array(w * h);
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    this.scratch = el.getContext('2d', { willReadFrequently: true })!;
  }

  /** The pixels at least half inside a path, and inside `within` if it's given. */
  mask(path: Path, within?: Mask): Mask {
    const { scratch: c, w, h } = this;
    c.clearRect(0, 0, w, h);
    const p = new Path2D();
    path(p);
    c.fill(p);
    const { data } = c.getImageData(0, 0, w, h);
    const out = new Uint8Array(w * h);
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

  /** A shape with a line round it in a darker shade, wherever it passes over something. */
  part(path: Path, colour: string, line = mix(colour, INK, 0.62)): Mask {
    const mask = this.mask(path);
    const value = rgb(line) + 1;
    this.edge(mask, (i) => {
      if (this.px[i]) this.px[i] = value;
    });
    this.paint(mask, colour);
    return mask;
  }

  /** Every pixel just outside a mask. */
  private edge(mask: Mask, on: (i: number, from: number) => void): void {
    const { w, h } = this;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (mask[i]) continue;
        if (x > 0 && mask[i - 1]) on(i, i - 1);
        else if (x < w - 1 && mask[i + 1]) on(i, i + 1);
        else if (y > 0 && mask[i - w]) on(i, i - w);
        else if (y < h - 1 && mask[i + w]) on(i, i + w);
      }
    }
  }

  /** The finished picture, with a dark line round the outside. */
  done(): HTMLCanvasElement {
    const { px, w, h, scratch: c } = this;
    const solid = px.map((v) => (v ? 1 : 0));
    const image = c.createImageData(w, h);
    const put = (i: number, value: number) =>
      image.data.set([value >> 16, (value >> 8) & 255, value & 255, 255], i * 4);
    for (let i = 0; i < px.length; i++) if (px[i]) put(i, px[i] - 1);
    const ink = rgb(INK);
    this.edge(Uint8Array.from(solid), (i) => put(i, ink));
    c.putImageData(image, 0, 0);
    return c.canvas;
  }
}

/** The three shades of a colour. Shadows lean blue and light leans warm. */
export const shades = (colour: string) => ({
  base: colour,
  dark: mix(colour, '#2c2058', 0.3),
  deep: mix(colour, '#2c2058', 0.48),
  light: mix(colour, '#fff2d0', 0.32),
});
export type Shades = ReturnType<typeof shades>;

/** Skin goes redder in the shade, not bluer. */
export const skinShades = (colour: string): Shades => ({
  base: colour,
  dark: mix(colour, '#8c3048', 0.27),
  deep: mix(colour, '#6c2444', 0.45),
  light: mix(colour, '#fff4e0', 0.38),
});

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
