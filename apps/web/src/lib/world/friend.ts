import { canvas } from '../stage/pixels';
import { INK } from './ink';

/**
 * A friend's own face for walking about with: the head from their cut-out photo (lib/cutout.ts), to
 * go on a small drawn body.
 */

/** How many screen pixels go into one of the map's, so that a face stays sharp. */
export const SHARP = 4;
/** From the hair to the chin, in the map's pixels. */
const HEAD = 17.5;
/** The finished picture, in screen pixels, and where the chin is in it. */
const WIDE = 112;
const TALL = 104;
const CHIN = 96;
const LINE = 2;

/** What a cut-out photo looks like: its head's height, and the white and dark edge round it. */
const PHOTO = { size: 512, head: 236, edge: 13 };

export type Head = { image: HTMLCanvasElement; x: number; y: number; w: number; h: number };

/** Draws a picture on top of itself, moved a little every way. */
function around(c: CanvasRenderingContext2D, image: CanvasImageSource, far: number): void {
  for (let i = 0; i < 24; i++) {
    const turn = (i / 24) * Math.PI * 2;
    c.drawImage(image, Math.cos(turn) * far, Math.sin(turn) * far);
  }
}

/** Lifts the shadows and the colour, because a face this small goes muddy without it. */
function brighten(c: CanvasRenderingContext2D): void {
  const image = c.getImageData(0, 0, WIDE, TALL);
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const grey = (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255;
    // Lifted, then more contrast round the middle.
    const lifted = grey ** 0.78;
    const bright = lifted + (lifted - 0.5) * 0.18;
    const gain = grey > 0.02 ? Math.min(1.7, Math.max(0, bright) / grey) : 1;
    for (let k = 0; k < 3; k++) {
      data[i + k] = (grey + (data[i + k] / 255 - grey) * 1.15) * gain * 255;
    }
  }
  c.putImageData(image, 0, 0);
}

function headFrom(photo: HTMLImageElement): Head {
  const { size, head, edge } = PHOTO;
  const cut = canvas(size, size);
  cut.ctx.drawImage(photo, 0, 0, size, size);
  const { data } = cut.ctx.getImageData(0, 0, size, size);
  let first = 0;
  while (first < data.length && data[first + 3] < 128) first += 4;
  const top = Math.floor(first / 4 / size) + edge;
  const chin = Math.min(size, top + head);

  // The sticker edge comes off: only what's well inside it on every side stays.
  cut.ctx.globalCompositeOperation = 'destination-in';
  for (let i = 0; i < 16; i++) {
    const turn = (i / 16) * Math.PI * 2;
    cut.ctx.drawImage(photo, Math.cos(turn) * edge, Math.sin(turn) * edge, size, size);
  }
  // So do the shoulders. Below the cheeks nothing's wider than the head was, and it narrows to the chin.
  const m = size / 2;
  const cheeks = chin - 100;
  const wide = { left: 60, right: 60 };
  for (let y = top; y < cheeks; y++) {
    for (let x = 0; x < size; x++) {
      if (data[(y * size + x) * 4 + 3] < 128) continue;
      wide.left = Math.max(wide.left, m - x - edge);
      wide.right = Math.max(wide.right, x - m - edge);
    }
  }
  const [l, r] = [m - wide.left, m + wide.right];
  const jaw = new Path2D(
    `M0 0 H${size} V${cheeks} H${r} C${r} ${chin - 50} ${m + 80} ${chin - 40} ${m + 56} ${chin - 20} Q${m + 38} ${chin + 10} ${m} ${chin + 10} Q${m - 38} ${chin + 10} ${m - 56} ${chin - 20} C${m - 80} ${chin - 40} ${l} ${chin - 50} ${l} ${cheeks} H0Z`,
  );
  cut.ctx.fill(jaw);

  // Halved first, so that it stays sharp when it's drawn small.
  const half = canvas(size / 2, size / 2);
  half.ctx.imageSmoothingEnabled = true;
  half.ctx.imageSmoothingQuality = 'high';
  half.ctx.drawImage(cut.el, 0, 0, size / 2, size / 2);
  const face = canvas(WIDE, TALL);
  face.ctx.imageSmoothingEnabled = true;
  face.ctx.imageSmoothingQuality = 'high';
  const scale = (HEAD * SHARP) / head;
  face.ctx.drawImage(
    half.el,
    WIDE / 2 - m * scale,
    CHIN - chin * scale,
    size * scale,
    size * scale,
  );

  brighten(face.ctx);

  // A dark line round it, the same as everyone else has.
  const done = canvas(WIDE, TALL);
  around(done.ctx, face.el, LINE);
  done.ctx.globalCompositeOperation = 'source-in';
  done.ctx.fillStyle = INK;
  done.ctx.fillRect(0, 0, WIDE, TALL);
  done.ctx.globalCompositeOperation = 'source-over';
  done.ctx.drawImage(face.el, 0, 0);
  const [w, h] = [WIDE / SHARP, TALL / SHARP];
  return { image: done.el, x: -w / 2, y: -CHIN / SHARP, w, h };
}

const heads = new Map<string, Head | null>();

/** The head from a photo, placed from its chin, or null until the photo has loaded. */
export function headOf(src: string): Head | null {
  const made = heads.get(src);
  if (made !== undefined) return made;
  heads.set(src, null);
  const image = new Image();
  image.onload = () => heads.set(src, headFrom(image));
  image.src = src;
  return null;
}
