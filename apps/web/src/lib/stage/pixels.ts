/** Small tools for drawing pixel art on a canvas, shared by the scenes and the move effects. */

/** The stage in art pixels: as wide as a 16-bit handheld's screen, and a little taller. */
export const STAGE_W = 240;
export const STAGE_H = 196;

export type Ctx = CanvasRenderingContext2D;
export type Point = { x: number; y: number };
/** Somebody standing on the stage: their chest, the floor at their feet, and how big they look. */
export type Mark = Point & { floor: number; scale: number };

export function canvas(w: number, h: number): { el: HTMLCanvasElement; ctx: Ctx } {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const ctx = el.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return { el, ctx };
}

/** Random numbers that come out the same every time, so a scene never redraws differently. */
export function dice(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));
/** How far `t` is from `a` to `b`, kept between 0 and 1. */
export const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
export const easeIn = (t: number) => t ** 3;
/** Goes a little past the end and comes back. */
export const overshoot = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function rect(c: Ctx, colour: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = colour;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Whether a pixel is filled when `amount` (0 to 1) of an area is, in an even checked pattern. */
export const dither = (x: number, y: number, amount: number) =>
  amount > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/** A sky or floor that fades down through `colours`, dithered between each two. */
export function fade(c: Ctx, colours: string[], x: number, y: number, w: number, h: number): void {
  for (let dy = 0; dy < h; dy++) {
    const at = (dy / h) * (colours.length - 1);
    const i = Math.min(colours.length - 2, Math.floor(at));
    rect(c, colours[i], x, y + dy, w, 1);
    c.fillStyle = colours[i + 1];
    // Solid bands with a dithered join look drawn, where an even dither looks like static.
    const mix = clamp((at - i - 0.25) * 2);
    if (mix === 0) continue;
    for (let dx = 0; dx < w; dx++) {
      if (dither(x + dx, y + dy, mix)) c.fillRect(x + dx, y + dy, 1, 1);
    }
  }
}

/** A filled circle with hard pixel edges. `squash` flattens it into an ellipse. */
export function disc(c: Ctx, colour: string, cx: number, cy: number, r: number, squash = 1): void {
  if (r <= 0) return;
  c.fillStyle = colour;
  const tall = Math.max(0.5, r * squash);
  for (let dy = Math.ceil(-tall); dy <= tall; dy++) {
    const half = Math.round(r * Math.sqrt(Math.max(0, 1 - (dy / tall) ** 2)));
    if (half > 0) c.fillRect(Math.round(cx) - half, Math.round(cy) + dy, half * 2, 1);
  }
}

/** A soft pool of light: rings of dithered pixels that thin out. */
export function glow(c: Ctx, colour: string, cx: number, cy: number, r: number, strength = 0.7) {
  c.save();
  c.globalAlpha *= 0.5;
  c.fillStyle = colour;
  const x0 = Math.round(cx);
  const y0 = Math.round(cy);
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy) / r;
      if (d < 1 && dither(x0 + dx, y0 + dy, (1 - d) * strength)) c.fillRect(x0 + dx, y0 + dy, 1, 1);
    }
  }
  c.restore();
}

/** A ring of blocks, `thick` pixels wide. */
export function ring(
  c: Ctx,
  colour: string,
  cx: number,
  cy: number,
  r: number,
  thick: number,
  squash = 1,
): void {
  if (r <= 0) return;
  c.fillStyle = colour;
  const steps = Math.max(8, Math.ceil(r * 6.3));
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    c.fillRect(
      Math.round(cx + Math.cos(a) * r - thick / 2),
      Math.round(cy + Math.sin(a) * r * squash - thick / 2),
      Math.ceil(thick),
      Math.ceil(thick),
    );
  }
}

/** A line of square blocks. */
export function line(c: Ctx, colour: string, a: Point, b: Point, thick = 1): void {
  c.fillStyle = colour;
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)));
  for (let i = 0; i <= steps; i++) {
    c.fillRect(
      Math.round(lerp(a.x, b.x, i / steps) - thick / 2),
      Math.round(lerp(a.y, b.y, i / steps) - thick / 2),
      thick,
      thick,
    );
  }
}

/**
 * Draws a picture made of characters, centred on a point. Each character is looked up in `colours`,
 * and anything not there is clear.
 */
export function stamp(
  c: Ctx,
  rows: readonly string[],
  colours: Record<string, string>,
  cx: number,
  cy: number,
  scale = 1,
): void {
  const left = Math.round(cx - (rows[0].length * scale) / 2);
  const top = Math.round(cy - (rows.length * scale) / 2);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const colour = colours[row[x]];
      if (!colour) continue;
      c.fillStyle = colour;
      const x0 = Math.round(left + x * scale);
      const y0 = Math.round(top + y * scale);
      c.fillRect(
        x0,
        y0,
        Math.round(left + (x + 1) * scale) - x0,
        Math.round(top + (y + 1) * scale) - y0,
      );
    }
  });
}

/** Blends two colours like #12ab9f. `t` is how much of the second to use. */
export function mix(a: string, b: string, t: number): string {
  const at = (hex: string, i: number) => Number.parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) =>
      Math.round(at(a, i) * (1 - t) + at(b, i) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}
