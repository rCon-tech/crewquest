import GodModePage from '@/app/(studio)/studio/god/page';
import StudioPage from '@/app/(studio)/studio/page';
import { createGame, ensureOrganiser, schema } from '@crewquest/db';
import { memoryDb } from '@crewquest/db/test/memory';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';

const now = vi.hoisted(() => ({ db: null as unknown, userId: null as string | null }));

vi.mock('@crewquest/db', async (load) => ({ ...(await load<object>()), db: () => now.db }));
vi.mock('@clerk/nextjs/server', () => ({
  auth: async () => ({
    userId: now.userId,
    redirectToSignIn: () => {
      throw new Error('to sign in');
    },
  }),
}));
vi.mock('@/lib/studio-config', () => ({ studioReady: () => true }));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`to ${to}`);
  },
  notFound: () => {
    throw new Error('not found');
  },
}));

let db: Awaited<ReturnType<typeof memoryDb>>;
beforeAll(async () => {
  now.db = db = await memoryDb();
  await ensureOrganiser(db, 'owner', 'Rich@example.com');
  await ensureOrganiser(db, 'reviewer', 'reviewer@example.com');
  const maker = await ensureOrganiser(db, 'maker', 'maker@example.com');
  await db.update(schema.organisers).set({ adultConfirmedAt: new Date() });
  await db.update(schema.organisers).set({ isReviewer: true, photoChecks: 4 });
  const gameId = await createGame(db, maker.id, {
    title: 'The Test Lot',
    groupName: 'Thursday',
    tone: 'cheeky',
  });
  await db.update(schema.games).set({ status: 'ready' });
  const run = { gameId, organiserId: maker.id, limitUsd: '3' };
  await db.insert(schema.generationRuns).values([
    { ...run, status: 'failed', costUsd: '0.40' },
    { ...run, status: 'succeeded', costUsd: '0.13' },
    { ...run, kind: 'story', status: 'succeeded', costUsd: '0.98' },
    { ...run, gameId: 'deleted', status: 'succeeded', costUsd: '0.25' },
  ]);
}, 60_000);
beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv('REVIEWER_EMAIL', 'rich@example.com');
  now.userId = null;
});

it('only opens for the owner', async () => {
  await expect(GodModePage()).rejects.toThrow('to sign in');
  for (const id of ['maker', 'reviewer']) {
    now.userId = id;
    await expect(GodModePage()).rejects.toThrow('not found');
    expect(renderToStaticMarkup(await StudioPage())).not.toContain('God Mode');
  }
  now.userId = 'owner';
  expect(renderToStaticMarkup(await StudioPage())).toContain('href="/studio/god"');
  await expect(GodModePage()).resolves.toBeDefined();

  // Not set means nobody, rather than anybody.
  vi.stubEnv('REVIEWER_EMAIL', ' ');
  await expect(GodModePage()).rejects.toThrow('not found');
});

it('shows every game with what all its goes cost', async () => {
  now.userId = 'owner';
  const html = renderToStaticMarkup(await GodModePage());
  expect(html).toContain('The Test Lot');
  expect(html).toContain('maker@example.com');
  expect(html).toContain('2 goes, 1 failed');
  // 0.40 + 0.13 + 0.98 for the game, and 0.25 more for the deleted one.
  expect(html).toContain('$1.51');
  expect(html).toContain('$1.76');
  expect(html).toContain('Deleted game');
  expect(html).toContain('have been 12');
});
