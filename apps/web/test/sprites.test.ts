import demo from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import { readdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cutOut, oneFigure, SPRITE_SIZE } from '@/lib/cutout';
import { loadPack } from '@/lib/packs';

/** The model takes a second or so to load, and longer on a busy machine. */
vi.setConfig({ testTimeout: 60_000 });

const files = new Map<string, Buffer>();
const pack = vi.hoisted(() => ({ live: null as unknown }));
vi.mock('@/lib/photo-store', () => ({
  readPhoto: async (key: string) => files.get(key) ?? null,
  readSprite: async (gameId: string, file: string) => files.get(`${gameId}/${file}`) ?? null,
  storeSprite: async (gameId: string, file: string, bytes: Buffer) =>
    void files.set(`${gameId}/${file}`, bytes),
}));
vi.mock('@crewquest/db', () => ({
  db: () => ({}),
  hasDatabase: () => true,
  publishedPack: async () => pack.live,
}));

const { cutSprites } = await import('@/lib/make/sprites');
const { GET } = await import('@/app/api/games/[gameId]/sprites/[file]/route');

/** One of the demo crew, who aren't real, in front of a plain wall. */
const photo = async () =>
  sharp(await readFile(new URL('../public/crew/priya.webp', import.meta.url)))
    .extend({ top: 60, left: 200, right: 200, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .flatten({ background: '#7c94a8' })
    .jpeg({ quality: 92 })
    .toBuffer();
const HEAD = { left: 0.38, top: 0.18, right: 0.6, bottom: 0.6 };
const NOBODY = { left: 0.02, top: 0.02, right: 0.12, bottom: 0.2 };

beforeEach(() => {
  files.clear();
  pack.live = null;
});

describe('cutting someone out of a photo', () => {
  it('keeps the person and loses the wall', async () => {
    const sprite = await cutOut(await photo(), HEAD);
    const { data, info } = await sharp(sprite!).raw().toBuffer({ resolveWithObject: true });
    expect(info).toMatchObject({ width: SPRITE_SIZE, height: SPRITE_SIZE, channels: 4 });
    const alpha = (x: number, y: number) => data[(y * SPRITE_SIZE + x) * 4 + 3];
    expect(alpha(5, 5)).toBe(0);
    expect(alpha(SPRITE_SIZE - 5, 5)).toBe(0);
    expect(alpha(SPRITE_SIZE / 2, SPRITE_SIZE / 2)).toBe(255);
    // Standing on the bottom edge.
    expect(alpha(SPRITE_SIZE / 2, SPRITE_SIZE - 1)).toBe(255);
  });

  it('gives nothing when nobody is where the head should be', async () => {
    expect(await cutOut(await photo(), NOBODY)).toBeNull();
    expect(
      await cutOut(await photo(), { left: 0.5, top: 0.5, right: 0.5, bottom: 0.5 }),
    ).toBeNull();
  });

  it('drops strangers and fills holes', () => {
    const rows = ['11100', '10100', '11100', '00000', '00011'];
    const mask = Uint8Array.from(rows.join(''), (c) => (c === '1' ? 255 : 0));
    const kept = oneFigure(mask, 5, [0]);
    expect(kept[6]).toBe(255);
    expect(kept[24]).toBe(0);
  });
});

describe('a cast’s pictures', () => {
  const of = (storageKey: string, head = HEAD) => ({ photo: { storageKey } as never, head });

  it('come from the best photo that works, or are left out', async () => {
    files.set('good', await photo());
    const names = await cutSprites('game', [
      { pictures: [of('good', NOBODY), of('good')] },
      { pictures: [] },
    ]);
    expect(names[0]).toMatch(/^[a-z0-9-]+\.webp$/);
    expect(names[1]).toBeNull();
    expect(files.has(`game/${names[0]}`)).toBe(true);
  });

  it('are served only while a live game uses them', async () => {
    files.set('a-game/priya.webp', Buffer.from('picture'));
    files.set('a-game/old.webp', Buffer.from('picture'));
    const get = async (file: string) =>
      (await GET(new Request('http://x'), { params: Promise.resolve({ gameId: 'a-game', file }) }))
        .status;
    expect(await get('priya.webp')).toBe(404);
    pack.live = demo;
    expect(await get('priya.webp')).toBe(200);
    expect(await get('old.webp')).toBe(404);
  });

  it('are found from the pack, and every demo picture is there', async () => {
    const reply = (async () => Response.json(demo)) as unknown as typeof fetch;
    const load = async (id: string) => {
      const found = await loadPack(id, reply);
      if (found.kind !== 'ok') throw new Error(found.kind);
      return found.pack.cast.map((c) => c.sprite!.photo);
    };
    expect((await load('some-game'))[0]).toBe('/api/games/some-game/sprites/priya.webp');
    const there = await readdir(new URL('../public/crew/', import.meta.url));
    for (const url of await load('demo')) expect(there).toContain(url.replace('/crew/', ''));
  });
});
