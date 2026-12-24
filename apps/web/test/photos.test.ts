import type { Photo, PhotoVerdict } from '@crewquest/db';
import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanPhoto } from '@/lib/photo-image';

const files = new Map<string, Buffer>();
const check = vi.hoisted(() => vi.fn<() => Promise<PhotoVerdict>>());
const setup = vi.hoisted(() => ({ store: true, checks: true }));
const data = vi.hoisted(() => ({
  addPhoto: vi.fn(),
  usePhotoCheck: vi.fn(async () => true),
  savePhotoVerdict: vi.fn(async () => true),
  photoFileDeleted: vi.fn(async () => {}),
  forgetPhotos: vi.fn(async () => {}),
}));

vi.mock('@crewquest/db', async (original) => ({
  ...(await original<typeof import('@crewquest/db')>()),
  ...data,
  db: () => ({}),
}));
vi.mock('@/lib/photo-check', () => ({ checkPhoto: check, hasPhotoChecks: () => setup.checks }));
vi.mock('@/lib/photo-store', () => ({
  hasPhotoStore: () => setup.store,
  storePhoto: async (key: string, bytes: Buffer) => void files.set(key, bytes),
  readPhoto: async (key: string) => files.get(key) ?? null,
  deletePhotoFiles: async (keys: string[]) => keys.forEach((k) => files.delete(k)),
}));

const { deletePhotos, missingPhotoSettings, photoResponse, takePhoto } =
  await import('@/lib/photos');

const picture = (width = 800, height = 600) =>
  sharp({ create: { width, height, channels: 3, background: '#888' } });
const row = (over: Partial<Photo> = {}): Photo => ({
  id: 'p1',
  friendId: 'f1',
  storageKey: 'photos/a.jpg',
  check: 'pending',
  checkResult: null,
  deleteAfter: null,
  createdAt: new Date(),
  ...over,
});
const take = async () => takePhoto('o', 'g', 'f', await picture().png().toBuffer());

beforeEach(() => {
  files.clear();
  vi.clearAllMocks();
  data.addPhoto.mockImplementation(async (_db, _o, _g, _f, storageKey: string) => ({
    ok: true,
    photo: row({ storageKey }),
  }));
});

describe('an uploaded file', () => {
  it('becomes a plain JPEG with no location in it', async () => {
    const upload = await picture(4000, 3000)
      .jpeg()
      .withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '51/1 30/1 0/1' } })
      .toBuffer();
    expect((await sharp(upload).metadata()).exif).toBeDefined();
    const clean = await cleanPhoto(upload);
    if (!clean.ok) throw new Error(clean.error);
    const meta = await sharp(clean.bytes).metadata();
    expect(meta).toMatchObject({ format: 'jpeg', width: 1600, height: 1200 });
    expect(meta.exif).toBeUndefined();
  });

  it('is refused if it isn’t a picture or is tiny', async () => {
    expect((await cleanPhoto(Buffer.from('<script>'))).ok).toBe(false);
    expect((await cleanPhoto(await picture(50, 50).png().toBuffer())).ok).toBe(false);
  });
});

it('names the settings a deployment is missing', () => {
  expect(missingPhotoSettings()).toEqual([]);
  Object.assign(setup, { store: false, checks: false });
  expect(missingPhotoSettings()).toEqual(['BLOB_STORE_ID', 'ANTHROPIC_API_KEY']);
  Object.assign(setup, { store: true, checks: true });
});

describe('taking a photo', () => {
  it('keeps the file when it passes', async () => {
    check.mockResolvedValue({ check: 'passed' });
    expect(await take()).toBeUndefined();
    expect(files.size).toBe(1);
  });

  it('keeps only the reason when it’s refused', async () => {
    check.mockResolvedValue({ check: 'rejected', reason: 'No' });
    await take();
    expect(files.size).toBe(0);
    expect(data.photoFileDeleted).toHaveBeenCalled();
  });

  it('keeps a quarantined file', async () => {
    check.mockResolvedValue({ check: 'rejected', reason: 'No', quarantine: true });
    await take();
    expect(files.size).toBe(1);
  });

  it('leaves it unchecked when the check fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    check.mockRejectedValue(new Error('down'));
    expect(await take()).toBeUndefined();
    expect(data.savePhotoVerdict).not.toHaveBeenCalled();
    expect(files.size).toBe(1);
  });

  it('leaves no file behind when the friend can’t have one', async () => {
    data.addPhoto.mockResolvedValue({ ok: false, why: 'full' });
    expect(await take()).toMatch(/as many photos/);
    expect(files.size).toBe(0);
    expect(check).not.toHaveBeenCalled();
  });
});

describe('a stored photo', () => {
  const locked = row({ id: 'q', check: 'rejected', checkResult: { quarantine: true } });

  it('is served without being cached, unless it was refused', async () => {
    files.set('photos/a.jpg', Buffer.from('x'));
    const res = await photoResponse(row({ check: 'passed' }));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect((await photoResponse(locked)).status).toBe(404);
    expect((await photoResponse(null)).status).toBe(404);
  });

  it('is deleted for good, unless it’s quarantined', async () => {
    files.set('photos/a.jpg', Buffer.from('x'));
    await deletePhotos([locked]);
    expect(files.size).toBe(1);
    await deletePhotos([row()]);
    expect(files.size).toBe(0);
    expect(data.forgetPhotos).toHaveBeenLastCalledWith({}, ['p1']);
  });
});
