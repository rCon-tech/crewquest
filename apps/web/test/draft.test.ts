import {
  addFriend,
  createGame,
  ensureOrganiser,
  gameWithFriends,
  saveDraft,
  startReadRun,
  storyNotes,
  waitingDraft,
} from '@crewquest/db';
import { memoryDb } from '@crewquest/db/test/memory';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { Draft } from '@/lib/make/read';
import { saveDraftAction } from '@/lib/studio-actions';
import { readNotes } from '@/lib/studio-input';

const now = vi.hoisted(() => ({ db: null as unknown, organiser: null as unknown }));
vi.mock('@crewquest/db', async (original) => ({
  ...(await original<typeof import('@crewquest/db')>()),
  db: () => now.db,
}));
vi.mock('@/lib/organiser', () => ({ requireOrganiser: async () => now.organiser }));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));

let db: Awaited<ReturnType<typeof memoryDb>>;
beforeAll(async () => void (now.db = db = await memoryDb()), 60_000);

let gameId: string;
let draftId: string;
let organiserId: string;

beforeEach(async () => {
  const o = await ensureOrganiser(db, `user_${Math.random()}`, 'o@example.com');
  now.organiser = o;
  organiserId = o.id;
  gameId = await createGame(db, o.id, { title: 'Big Night', groupName: 'Lot', tone: 'cheeky' });
  const ash = { displayName: 'Ash', profile: { look: 'red hair' }, offLimits: [] };
  await addFriend(db, o.id, gameId, { ...ash, drawnOnly: true });
  const [friend] = (await gameWithFriends(db, o.id, gameId))!.friends;
  const run = await startReadRun(db, o.id, gameId, { runUsd: 0, monthUsd: 1 });
  if (!run.ok) throw new Error(run.why);
  const draft: Draft = {
    friends: [
      { friendId: friend.id, ...ash },
      { friendId: null, displayName: 'Flo', profile: {}, offLimits: [] },
      { friendId: null, displayName: 'Gil', profile: {}, offLimits: [] },
    ],
    story: { setting: '', leaders: '', guide: '', more: '' },
  };
  await saveDraft(db, run.runId, gameId, draft);
  draftId = (await waitingDraft(db, gameId))!.id;
});

function form(change: Record<string, string> = {}): FormData {
  const data = new FormData();
  const values = {
    'friend0.use': 'on',
    'friend0.displayName': 'Ash',
    'friend0.look': 'red hair',
    'friend0.jokes': 'The tent.',
    'friend1.use': 'on',
    'friend1.displayName': 'Flo',
    'friend1.offLimits': 'work',
    'friend2.displayName': 'Gil',
    'story.setting': 'Leeds',
    ...change,
  };
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
}
const friends = async () => (await gameWithFriends(db, organiserId, gameId))!.friends;

it('saves what the organiser kept, once', async () => {
  expect((await saveDraftAction(gameId, draftId, {}, form())).saved).toBeTruthy();
  const saved = await friends();
  expect(saved.map((f) => f.displayName)).toEqual(['Ash', 'Flo']);
  expect(saved[0]).toMatchObject({
    profile: { look: 'red hair', jokes: 'The tent.' },
    drawnOnly: true,
  });
  expect(saved[1].offLimits).toEqual(['work']);
  expect(readNotes(await storyNotes(db, gameId)).setting).toBe('Leeds');
  expect((await saveDraftAction(gameId, draftId, {}, form())).error).toBeTruthy();
  expect(await friends()).toHaveLength(2);
});

it('saves nothing if any of it is wrong, and says whose', async () => {
  const result = await saveDraftAction(gameId, draftId, {}, form({ 'friend1.displayName': ' ' }));
  expect(result.error).toMatch(/^Flo: /);
  expect(await friends()).toHaveLength(1);
  expect((await friends())[0].profile.jokes).toBeUndefined();
  expect(await waitingDraft(db, gameId)).not.toBeNull();
});

it('is refused for somebody else’s game', async () => {
  now.organiser = await ensureOrganiser(db, 'someone_else', 'e@example.com');
  expect((await saveDraftAction(gameId, draftId, {}, form())).error).toBeTruthy();
  expect(await friends()).toHaveLength(1);
});
