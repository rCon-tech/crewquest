import fixture from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import type { Pack } from '@crewquest/pack-schema';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  addFriend,
  createGame,
  deleteDraft,
  deleteGame,
  endDeadRuns,
  ensureOrganiser,
  failRun,
  finishStep,
  gameWithFriends,
  generationBlockers,
  latestRun,
  monthSpend,
  newGameId,
  publishedPack,
  publishRun,
  removeFriend,
  reopenGame,
  RUN_DEAD_AFTER_MS,
  saveDraft,
  savedStep,
  saveStoryNotes,
  schema,
  startReadRun,
  startRun,
  startStep,
  storyNotes,
  waitingDraft,
} from '../src';
import { memoryDb } from './memory';

const db = await memoryDb();
const pack = fixture as unknown as Pack;
const LIMITS = { runUsd: 3, monthUsd: 7 };

beforeEach(async () => void (await db.delete(schema.generationRuns)));

async function setUp() {
  const o = await ensureOrganiser(db, `user_${newGameId()}`, 'organiser@example.com');
  const id = await createGame(db, o.id, { title: 'Big Night', groupName: 'Lot', tone: 'cheeky' });
  await addFriend(db, o.id, id, {
    displayName: 'Ash',
    profile: {},
    offLimits: [],
    drawnOnly: true,
  });
  return { o, id, status: async () => (await gameWithFriends(db, o.id, id))!.game.status };
}

async function start(s: Awaited<ReturnType<typeof setUp>>) {
  const run = await startRun(db, s.o.id, s.id, LIMITS);
  if (!run.ok) throw new Error(run.why);
  return run.runId;
}

/** One finished call that cost this much. */
async function spend(gameId: string, runId: string, costUsd: number) {
  const step = await startStep(db, { gameId, runId, step: 'write', mostUsd: 2 });
  const output = { key: 'k', value: { hello: 'you' } };
  await finishStep(db, step, { status: 'succeeded', costUsd, output });
}

describe('starting a run', () => {
  it('locks the game, so a second tap does nothing', async () => {
    const s = await setUp();
    await start(s);
    expect(await s.status()).toBe('generating');
    expect(await startRun(db, s.o.id, s.id, LIMITS)).toEqual({ ok: false, why: 'not_editable' });
    expect(await monthSpend(db)).toBe(3);
  });

  it('is refused for someone else’s game', async () => {
    const [mine, theirs] = [await setUp(), await setUp()];
    expect((await startRun(db, mine.o.id, theirs.id, LIMITS)).ok).toBe(false);
    expect(await theirs.status()).toBe('draft');
  });

  it('is refused when the month can’t cover the most it could cost', async () => {
    const [a, b, c] = [await setUp(), await setUp(), await setUp()];
    const runs = [await start(a), await start(b)];
    expect(await startRun(db, c.o.id, c.id, LIMITS)).toEqual({ ok: false, why: 'monthly_limit' });
    expect(await c.status()).toBe('draft');
    // Once the others finish for less, there's room again.
    await spend(a.id, runs[0], 0.5);
    await failRun(db, runs[0], a.id, 'failed', 'No');
    expect(await monthSpend(db)).toBe(3.5);
    expect((await startRun(db, c.o.id, c.id, LIMITS)).ok).toBe(true);
  });

  it('forgets last month', async () => {
    const s = await setUp();
    const run = await start(s);
    await db
      .update(schema.generationRuns)
      .set({ createdAt: new Date(Date.now() - 32 * 86_400_000) })
      .where(eq(schema.generationRuns.id, run));
    expect(await monthSpend(db)).toBe(0);
  });
});

describe('finishing a run', () => {
  it('publishes the pack, and taking it offline hides it again', async () => {
    const s = await setUp();
    const run = await start(s);
    await spend(s.id, run, 0.42);
    expect(await deleteGame(db, s.o.id, s.id)).toBe(false);
    await publishRun(db, run, s.id, pack);
    expect((await publishedPack(db, s.id))?.cast).toHaveLength(8);
    expect(Number((await latestRun(db, s.id))!.run.costUsd)).toBe(0.42);
    expect(await reopenGame(db, (await setUp()).o.id, s.id)).toBe(false);
    expect(await reopenGame(db, s.o.id, s.id)).toBe(true);
    expect(await publishedPack(db, s.id)).toBeNull();
    expect(await s.status()).toBe('draft');
  });

  it('never publishes a pack that doesn’t validate, or a game that was frozen', async () => {
    const s = await setUp();
    const run = await start(s);
    await expect(publishRun(db, run, s.id, { ...pack, cast: [] })).rejects.toThrow(/Invalid/);
    await db.update(schema.games).set({ status: 'hidden' }).where(eq(schema.games.id, s.id));
    await expect(publishRun(db, run, s.id, pack)).rejects.toThrow();
    await failRun(db, run, s.id, 'failed', 'No');
    expect(await s.status()).toBe('hidden');
  });

  it('still counts the money after the game is deleted', async () => {
    const s = await setUp();
    const run = await start(s);
    await spend(s.id, run, 0.42);
    await failRun(db, run, s.id, 'failed', 'No');
    expect(await deleteGame(db, s.o.id, s.id)).toBe(true);
    expect(await monthSpend(db)).toBe(0.42);
  });

  it('closes a run that died, counting its unfinished call in full', async () => {
    const s = await setUp();
    const run = await start(s);
    await startStep(db, { gameId: s.id, runId: run, step: 'write', mostUsd: 1.25 });
    await endDeadRuns(db);
    expect(await s.status()).toBe('generating');
    await endDeadRuns(db, new Date(Date.now() + RUN_DEAD_AFTER_MS + 1000));
    expect(await s.status()).toBe('failed');
    expect(await monthSpend(db)).toBe(1.25);
  });
});

it('keeps finished work for another try, until a friend is removed', async () => {
  const s = await setUp();
  const run = await start(s);
  await spend(s.id, run, 0.42);
  await failRun(db, run, s.id, 'failed', 'No');
  expect(await savedStep(db, s.id, 'write', 'k')).toEqual({ hello: 'you' });
  expect(await savedStep(db, s.id, 'write', 'other')).toBeUndefined();
  const [friend] = (await gameWithFriends(db, s.o.id, s.id))!.friends;
  await removeFriend(db, s.o.id, s.id, friend.id);
  expect(await savedStep(db, s.id, 'write', 'k')).toBeUndefined();
  expect(await monthSpend(db)).toBe(0.42);
});

it('reads a file without locking the game, one at a time, and holds the game until it’s looked at', async () => {
  const s = await setUp();
  const run = await startReadRun(db, s.o.id, s.id, LIMITS);
  if (!run.ok) throw new Error(run.why);
  expect(await s.status()).toBe('draft');
  expect((await startReadRun(db, s.o.id, s.id, LIMITS)).ok).toBe(false);
  expect((await startReadRun(db, (await setUp()).o.id, s.id, LIMITS)).ok).toBe(false);

  // What's wanted in the story never holds a game up.
  await saveStoryNotes(db, s.id, 'notes');
  const waiting = { kind: 'draft_waiting' };
  expect(await generationBlockers(db, s.id)).not.toContainEqual(waiting);
  await saveDraft(db, run.runId, s.id, { hello: 'you' });
  expect(await generationBlockers(db, s.id)).toContainEqual(waiting);
  const { id, draft } = (await waitingDraft(db, s.id))!;
  expect(draft).toEqual({ hello: 'you' });
  expect(await deleteDraft(db, s.id, id)).toBe(true);
  expect(await deleteDraft(db, s.id, id)).toBe(false);
  expect(await storyNotes(db, s.id)).toBe('notes');

  // One that dies leaves the game as it was.
  expect((await startReadRun(db, s.o.id, s.id, LIMITS)).ok).toBe(true);
  await endDeadRuns(db, new Date(Date.now() + RUN_DEAD_AFTER_MS + 1000));
  expect((await latestRun(db, s.id, 'read'))!.run.error).toMatch(/add the file again/);
  expect(await s.status()).toBe('draft');
});
