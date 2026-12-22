/**
 * Draws the app icons: one of the title screen's characters on its sky and grass. Run it after
 * changing the character: node scripts/icons.ts
 */
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { FRIEND_PIXELS, OUTLINE, TROUSERS } from '../src/lib/friend-pixels.ts';

const FILL: Record<string, string> = {
  o: OUTLINE,
  h: '#5a3420',
  s: '#f0b890',
  t: '#d85040',
  p: TROUSERS,
};
const SKY = ['#90c8f8', '#a8d4fc', '#c0e0ff'];
const LIGHT_GRASS = '#78c060';
const GRASS = '#58a048';
const WIDTH = FRIEND_PIXELS[0].length;
const HEIGHT = FRIEND_PIXELS.length;

/** The colour `x`, `y` art pixels from the character's top left. The background never runs out. */
function colourAt(x: number, y: number): string {
  const friend = FILL[FRIEND_PIXELS[y]?.[x] ?? '.'];
  if (friend) return friend;
  if (y >= HEIGHT - 3) return GRASS;
  if (y >= HEIGHT - 4) return LIGHT_GRASS;
  return SKY[y < 2 ? 0 : y < 6 ? 1 : 2];
}

/** A square PNG with the character centred, each of its pixels `scale` real ones. */
function png(size: number, scale: number): Buffer {
  const left = Math.floor((size - WIDTH * scale) / 2);
  const top = Math.floor((size - HEIGHT * scale) / 2);
  const rows = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0, at = 0; y < size; y++) {
    at++; // Each row starts with its filter type: 0, none.
    for (let x = 0; x < size; x++) {
      const hex = colourAt(Math.floor((x - left) / scale), Math.floor((y - top) / scale));
      at = rows.writeUIntBE(parseInt(hex.slice(1), 16), at, 3);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2], 8); // 8 bits a channel, RGB.
  return Buffer.concat([
    Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  out.set(body, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/** The browser tab's icon: the character alone. */
function svg(): string {
  const rects = FRIEND_PIXELS.flatMap((row, y) =>
    [...row].map((c, x) =>
      FILL[c] ? `<path fill="${FILL[c]}" d="M${x + 2} ${y + 1}h1v1h-1z"/>` : '',
    ),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${rects.join('')}</svg>\n`;
}

const web = new URL('..', import.meta.url);
writeFileSync(new URL('public/icons/192.png', web), png(192, 11));
writeFileSync(new URL('public/icons/512.png', web), png(512, 30));
// Android may crop this one to a circle 80% as wide, so the character is smaller.
writeFileSync(new URL('public/icons/maskable-512.png', web), png(512, 24));
writeFileSync(new URL('src/app/apple-icon.png', web), png(180, 10));
writeFileSync(new URL('src/app/icon.svg', web), svg());
