import GamePage from '@/app/(studio)/studio/games/[gameId]/page';
import { schema, type Organiser } from '@crewquest/db';
import demo from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { memoryDb } from '../../../packages/db/test/memory';

const now = vi.hoisted(() => ({ db: undefined as unknown, organiser: undefined as unknown }));

vi.mock('@crewquest/db', async (load) => ({ ...(await load<object>()), db: () => now.db }));
vi.mock('@/lib/organiser', () => ({
  requireOrganiser: async () => now.organiser,
  isReviewer: () => false,
}));
vi.mock('@/lib/photo-check', () => ({ hasPhotoChecks: () => true }));
vi.mock('@/lib/photos', () => ({ missingPhotoSettings: () => [] }));
// Pages only hand these on to forms, and nothing is submitted here.
vi.mock('@/lib/studio-actions', () => {
  const action = async () => ({});
  return Object.fromEntries(
    [
      'addFriendAction',
      'deleteGameAction',
      'dropDraftAction',
      'makeGameAction',
      'makeStoryAction',
      'payAction',
      'readContextAction',
      'recheckPhotoAction',
      'removeFriendAction',
      'removePhotoAction',
      'reopenGameAction',
      'saveDraftAction',
      'updateFriendAction',
      'updateGameAction',
      'uploadPhotoAction',
    ].map((name) => [name, action]),
  );
});
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('not found');
  },
  useRouter: () => ({ refresh() {} }),
}));

let db: Awaited<ReturnType<typeof memoryDb>>;
let organiser: Organiser;

beforeAll(async () => {
  now.db = db = await memoryDb();
  [organiser] = await db
    .insert(schema.organisers)
    .values({ clerkUserId: 'u1', email: 'a@example.com', adultConfirmedAt: new Date() })
    .returning();
  now.organiser = organiser;
});

afterEach(() => vi.unstubAllEnvs());

type Run = Partial<typeof schema.generationRuns.$inferInsert>;

/** The page for a game at some stage. */
async function page(stage: {
  status?: 'draft' | 'generating' | 'ready' | 'failed';
  friends?: number;
  drawnOnly?: boolean;
  story?: boolean;
  draft?: boolean;
  runs?: Run[];
  paid?: boolean;
}) {
  const { status = 'draft', friends = 5, drawnOnly = true, story, draft, runs = [], paid } = stage;
  const id = `game-${Math.random()}`;
  const pack = { ...demo, story: story ? demo.story : undefined };
  await db.insert(schema.games).values({
    id,
    organiserId: organiser.id,
    title: 'The Test Lot',
    groupName: 'The Test Lot',
    status,
    pack: status === 'ready' ? pack : null,
  });
  for (let i = 0; i < friends; i++) {
    await db
      .insert(schema.friends)
      .values({ gameId: id, displayName: `Friend ${i}`, drawnOnly, consentTokenHash: id + i });
  }
  if (draft) {
    const body = JSON.stringify({ friends: [], story: {} });
    await db.insert(schema.contextDocs).values({ gameId: id, kind: 'draft', body });
  }
  for (const run of runs) {
    await db
      .insert(schema.generationRuns)
      .values({ gameId: id, organiserId: organiser.id, limitUsd: '1', ...run });
  }
  if (paid) {
    await db.insert(schema.payments).values({
      gameId: id,
      organiserId: organiser.id,
      status: 'paid',
      live: false,
      amountCents: 1499,
      currency: 'eur',
      paidAt: new Date(Date.now() - 60_000),
    });
  }
  const html = renderToStaticMarkup(await GamePage({ params: Promise.resolve({ gameId: id }) }));
  // What Claude costs is for the owner's God Mode page, never for the person making a game.
  expect(html).not.toMatch(/\$\d|\bcosts?\b/i);
  return html;
}

/** The words on each big button that shows before anything is opened. */
function buttons(html: string): string[] {
  let shown = html;
  // Innermost first, so a panel inside a closed one goes with it.
  const closed = /<details(?![^>]* open)[^>]*>(?:(?!<details|<\/details>)[\s\S])*<\/details>/;
  const opened = /<details[^>]* open[^>]*>((?:(?!<details|<\/details>)[\s\S])*)<\/details>/;
  while (closed.test(shown) || opened.test(shown)) {
    shown = shown.replace(closed, '').replace(opened, '$1');
  }
  return [...shown.matchAll(/class="gb-button[^>]*>([^<]*)/g)].map((m) => m[1]);
}

const made: Run = { status: 'succeeded', costUsd: '0.13' };
const written: Run = { kind: 'story', status: 'succeeded', costUsd: '0.98' };

it('has one button while a game is being set up', async () => {
  expect(buttons(await page({ friends: 0 }))).toEqual(['Add friend']);
  expect(buttons(await page({ drawnOnly: false }))).toEqual(['Add friend']);
  expect(buttons(await page({ draft: true }))).toEqual(['Save to the game']);
  expect(buttons(await page({}))).toEqual(['Make the game']);
  const failed = { status: 'failed' as const, error: 'Oh no.' };
  expect(buttons(await page({ status: 'failed', runs: [failed] }))).toEqual(['Try again']);
  expect(buttons(await page({ runs: [{ ...failed, kind: 'read' }] }))).toEqual(['Make the game']);
  expect(buttons(await page({ status: 'generating', runs: [{}] }))).toEqual([]);
});

it('only offers playing once a game is made, whatever its story is up to', async () => {
  const ready = { status: 'ready' as const };
  const none = await page({ ...ready, runs: [made] });
  expect(buttons(none)).toEqual(['Play']);
  expect(none).toContain('Give it a story');

  const writing = await page({ ...ready, runs: [made, { kind: 'story' }] });
  expect(buttons(writing)).toEqual(['Play']);
  expect(writing).toContain('Writing your story');

  const failed = await page({
    ...ready,
    runs: [made, { kind: 'story', status: 'failed', error: 'Oh no.' }],
  });
  expect(buttons(failed)).toEqual(['Play']);
  expect(failed).toContain('Oh no.');

  const both = await page({ ...ready, story: true, runs: [made, written] });
  expect(buttons(both)).toEqual(['Play']);
  expect(both).toContain('Write a different story');
});

it('skips paying while nothing is for sale, and says what it’ll be', async () => {
  const html = await page({});
  expect(html).toContain('€14.99');
  expect(html).toContain('Free while we’re testing');
  expect(buttons(html)).toEqual(['Make the game']);
});

it('asks for payment first once games are for sale', async () => {
  vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_1');
  expect(buttons(await page({ friends: 0 }))).toEqual(['Add friend']);
  const unpaid = await page({});
  expect(buttons(unpaid)).toEqual(['Pay €14.99']);
  expect(unpaid).not.toContain('Free while');
  expect(buttons(await page({ paid: true }))).toEqual(['Make the game']);
  expect(buttons(await page({ status: 'ready', runs: [made] }))).toEqual(['Play']);
  const again = 'Change it or make it again';
  expect(await page({ status: 'ready', paid: true, runs: [made] })).toContain(again);
  expect(await page({ status: 'ready', paid: true, runs: [made, made] })).not.toContain(again);
});
