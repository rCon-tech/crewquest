import type * as Ort from 'onnxruntime-node';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

/**
 * Cuts a friend out of their photo to make their sprite. It's the photo itself, never a redrawing:
 * the background goes, the light is evened out a little, and a sticker edge is added. The cutting
 * out runs on our own server with a small open model (models/README.md), so the photo isn't sent
 * anywhere for it.
 */

/** Sprites are square, with the person standing on the bottom edge. */
export const SPRITE_SIZE = 512;
/** Heads come out this tall, so nobody is a giant because they stood nearer the camera. */
const HEAD = 236;
/** Where the top of a head goes, leaving room for the edge and for big hair. */
const HEAD_TOP = 62;
const WHITE_EDGE = 7;
const INK_EDGE = 5;
const INK = [27, 26, 51];

const MODEL = path.join(process.cwd(), 'models', 'person.onnx');
const MODEL_SIZE = 320;
const MEAN = [0.485, 0.456, 0.406];
const SPREAD = [0.229, 0.224, 0.225];

/** A head in a photo, from the top of the hair to the chin, as fractions of the photo's size. */
export type HeadBox = { left: number; top: number; right: number; bottom: number };

let loading: Promise<{ ort: typeof Ort; session: Ort.InferenceSession }> | undefined;

function model() {
  loading ??= (async () => {
    const [ort, bytes] = await Promise.all([import('onnxruntime-node'), readFile(MODEL)]);
    return { ort, session: await ort.InferenceSession.create(bytes, { logSeverityLevel: 3 }) };
  })();
  // A failed load is tried again next time.
  loading.catch(() => (loading = undefined));
  return loading;
}

/** How sure the model is that each pixel is a person: 0 to 1, MODEL_SIZE pixels a side. */
async function findPerson(photo: Buffer): Promise<Float32Array> {
  const pixels = await sharp(photo)
    .resize(MODEL_SIZE, MODEL_SIZE, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer();
  const count = MODEL_SIZE * MODEL_SIZE;
  const brightest = pixels.reduce((a, b) => Math.max(a, b), 1);
  const input = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < 3; c++) {
      input[c * count + i] = (pixels[i * 3 + c] / brightest - MEAN[c]) / SPREAD[c];
    }
  }
  const { ort, session } = await model();
  const tensor = new ort.Tensor('float32', input, [1, 3, MODEL_SIZE, MODEL_SIZE]);
  const result = await session.run({ [session.inputNames[0]]: tensor });
  const raw = result[session.outputNames[0]].data as Float32Array;
  const low = raw.reduce((a, b) => Math.min(a, b), Infinity);
  const high = raw.reduce((a, b) => Math.max(a, b), -Infinity);
  return raw.slice(0, count).map((v) => (v - low) / (high - low || 1));
}

/**
 * Keeps the one figure the head belongs to and fills any holes in it, so strangers in the
 * background go and a pale shirt doesn't. `seeds` are pixels known to be the person.
 */
export function oneFigure(mask: Uint8Array, width: number, seeds: number[]): Uint8Array {
  const height = mask.length / width;
  const flood = (starts: number[], open: (i: number) => boolean) => {
    const seen = new Uint8Array(mask.length);
    const queue = starts.filter((i) => open(i));
    queue.forEach((i) => (seen[i] = 1));
    for (let i = queue.pop(); i !== undefined; i = queue.pop()) {
      const x = i % width;
      const near = [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width];
      for (const n of near) {
        if (n < 0 || n >= mask.length || seen[n] || !open(n)) continue;
        seen[n] = 1;
        queue.push(n);
      }
    }
    return seen;
  };
  const person = flood(seeds, (i) => mask[i] >= 128);
  const rim: number[] = [];
  for (let x = 0; x < width; x++) rim.push(x, (height - 1) * width + x);
  for (let y = 0; y < height; y++) rim.push(y * width, y * width + width - 1);
  const outside = flood(rim, (i) => !person[i]);
  // Soft edges next to the person are kept as they are.
  const near = spread(person, width, 2);
  return mask.map((v, i) => (person[i] ? v : !outside[i] ? 255 : near[i] ? v : 0));
}

/** Grows a mask by `by` pixels in every direction, with round corners. */
function spread(mask: Uint8Array, width: number, by: number): Uint8Array {
  const height = mask.length / width;
  const out = new Uint8Array(mask.length);
  const reach = Array.from({ length: by * 2 + 1 }, (_, i) =>
    Math.floor(Math.sqrt(by * by - (i - by) ** 2)),
  );
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!mask[i]) continue;
      // Only the rim of a shape can reach anything new.
      const rim =
        x === 0 || x === width - 1 || y === 0 || y === height - 1 ||
        !mask[i - 1] || !mask[i + 1] || !mask[i - width] || !mask[i + width]; // prettier-ignore
      out[i] = 1;
      if (!rim) continue;
      for (let dy = -by; dy <= by; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        const r = reach[dy + by];
        out.fill(1, ny * width + Math.max(0, x - r), ny * width + Math.min(width - 1, x + r) + 1);
      }
    }
  }
  return out;
}

/** A crop of the photo in sprite-sized pixels, clear where it goes past the photo's edge. */
async function crop(photo: Buffer, box: HeadBox) {
  const { width = 1, height = 1 } = await sharp(photo).metadata();
  const headTall = (box.bottom - box.top) * height;
  const scale = HEAD / headTall;
  const middle = ((box.left + box.right) / 2) * width;
  const side = SPRITE_SIZE / scale;
  const left = Math.round(middle - side / 2);
  const top = Math.round(box.top * height - HEAD_TOP / scale);
  const size = Math.max(1, Math.round(side));
  const x0 = Math.max(0, left);
  const y0 = Math.max(0, top);
  const x1 = Math.min(width, left + size);
  const y1 = Math.min(height, top + size);
  if (x1 - x0 < 2 || y1 - y0 < 2) return null;
  const s = SPRITE_SIZE / size;
  const w = Math.max(1, Math.min(SPRITE_SIZE, Math.round((x1 - x0) * s)));
  const h = Math.max(1, Math.min(SPRITE_SIZE, Math.round((y1 - y0) * s)));
  const jpeg = await sharp(photo)
    .extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 })
    .resize(w, h, { fit: 'fill' })
    .toColourspace('srgb')
    .png()
    .toBuffer();
  return {
    jpeg,
    w,
    h,
    x: Math.min(SPRITE_SIZE - w, Math.round((x0 - left) * s)),
    y: Math.min(SPRITE_SIZE - h, Math.round((y0 - top) * s)),
  };
}

/** Lifts a dark photo and calms a bright one, going by the face, so a cast looks like one set. */
function lighting(face: number[]): (v: number) => number {
  const mean = face.reduce((a, b) => a + b, 0) / Math.max(1, face.length) / 255;
  const wanted = 0.46;
  const power = Math.min(1.12, Math.max(0.68, Math.log(wanted) / Math.log(Math.max(0.02, mean))));
  // Part of the way only: people should still look like themselves.
  const gentle = 1 + (power - 1) * 0.75;
  const table = Array.from({ length: 256 }, (_, i) => Math.round(255 * (i / 255) ** gentle));
  return (v) => table[v];
}

/** The sprite as a WebP, or null if there's no clear figure where the head should be. */
export async function cutOut(photo: Buffer, head: HeadBox): Promise<Buffer | null> {
  if (head.bottom - head.top < 0.02 || head.right - head.left < 0.02) return null;
  const part = await crop(photo, head);
  if (!part) return null;
  const { w, h } = part;
  const sure = await findPerson(part.jpeg);
  const [rgb, soft] = await Promise.all([
    sharp(part.jpeg).removeAlpha().raw().toBuffer(),
    sharp(Buffer.from(sure.map((v) => Math.round(v * 255))), {
      raw: { width: MODEL_SIZE, height: MODEL_SIZE, channels: 1 },
    })
      .resize(w, h, { fit: 'fill', kernel: 'cubic' })
      .extractChannel(0)
      .raw()
      .toBuffer(),
  ]);

  // The middle of the head, in this crop. Someone must be there.
  const cx = Math.round(SPRITE_SIZE / 2 - part.x);
  const cy = Math.round(HEAD_TOP + HEAD * 0.55 - part.y);
  const seeds: number[] = [];
  const face: number[] = [];
  for (let y = Math.max(0, cy - 50); y < Math.min(h, cy + 50); y++) {
    for (let x = Math.max(0, cx - 40); x < Math.min(w, cx + 40); x++) {
      const i = y * w + x;
      seeds.push(i);
      face.push(rgb[i * 3] * 0.3 + rgb[i * 3 + 1] * 0.59 + rgb[i * 3 + 2] * 0.11);
    }
  }
  const found = seeds.filter((i) => soft[i] >= 128).length;
  if (seeds.length === 0 || found < seeds.length / 2) return null;

  // A crisper edge than the model's, pulled in slightly so no background shows round it.
  const crisp = Uint8Array.from(soft, (v) => Math.min(255, Math.max(0, (v - 96) * 3)));
  const figure = oneFigure(crisp, w, seeds);
  // Stood on the bottom edge, however much of them the photo shows.
  let feet = h;
  while (feet > 0 && !figure.subarray((feet - 1) * w, feet * w).some((v) => v >= 128)) feet--;
  const down = SPRITE_SIZE - feet;
  const alpha = new Uint8Array(SPRITE_SIZE * SPRITE_SIZE);
  for (let y = 0; y < feet; y++) {
    alpha.set(figure.subarray(y * w, y * w + w), (y + down) * SPRITE_SIZE + part.x);
  }

  const solid = alpha.map((v) => (v >= 128 ? 1 : 0));
  const white = await smooth(spread(solid, SPRITE_SIZE, WHITE_EDGE));
  const ink = await smooth(spread(solid, SPRITE_SIZE, WHITE_EDGE + INK_EDGE));
  const light = lighting(face);
  const out = Buffer.alloc(SPRITE_SIZE * SPRITE_SIZE * 4);
  for (let i = 0; i < alpha.length; i++) {
    const x = (i % SPRITE_SIZE) - part.x;
    const y = Math.floor(i / SPRITE_SIZE) - down;
    const at = (y * w + x) * 3;
    const a = alpha[i] / 255;
    for (let c = 0; c < 3; c++) {
      const under = INK[c] + (255 - INK[c]) * (white[i] / 255);
      out[i * 4 + c] = Math.round(a > 0 ? light(rgb[at + c]) * a + under * (1 - a) : under);
    }
    out[i * 4 + 3] = Math.max(ink[i], alpha[i]);
  }
  return sharp(out, { raw: { width: SPRITE_SIZE, height: SPRITE_SIZE, channels: 4 } })
    .webp({ quality: 86, alphaQuality: 90 })
    .toBuffer();
}

/** Takes the stair steps off a mask's edge. */
async function smooth(mask: Uint8Array): Promise<Buffer> {
  return sharp(Buffer.from(mask.map((v) => v * 255)), {
    raw: { width: SPRITE_SIZE, height: SPRITE_SIZE, channels: 1 },
  })
    .blur(1.3)
    .linear(2.2, -140)
    .extractChannel(0)
    .raw()
    .toBuffer();
}
