import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  closePayment,
  createGame,
  currentPayment,
  deleteGame,
  ensureOrganiser,
  gamesOwed,
  markPaid,
  markRefunded,
  newGameId,
  openPayment,
  PAID_GOES,
  schema,
  startReadRun,
  startRun,
  startStoryRun,
  whyNotPaidGo,
} from '../src';
import { memoryDb } from './memory';

const db = await memoryDb();
const LIMITS = { runUsd: 3, monthUsd: 1000, sale: { live: false } };
const { games, generationRuns, payments } = schema;

let organiserId: string;
let gameId: string;
beforeEach(async () => {
  await db.delete(payments);
  await db.delete(generationRuns);
  await db.delete(schema.organisers);
  organiserId = (await ensureOrganiser(db, `user_${newGameId()}`, 'a@example.com')).id;
  const input = { title: 'Big Night', groupName: 'Lot', tone: 'cheeky' as const };
  gameId = await createGame(db, organiserId, input);
});

const open = (live = false) =>
  openPayment(db, { gameId, organiserId, live, amountCents: 1499, currency: 'eur' });
async function pay(live = false, intent = 'pi_1') {
  const { id } = await open(live);
  await markPaid(db, id, { live, sessionId: `cs_${id}`, paymentIntentId: intent });
  return id;
}
const setGame = (status: 'draft' | 'ready') =>
  db.update(games).set({ status }).where(eq(games.id, gameId));
/** Has a go at making the game, and ends it. */
async function go(status: 'succeeded' | 'failed') {
  await setGame('draft');
  const run = await startRun(db, organiserId, gameId, LIMITS);
  if (run.ok)
    await db.update(generationRuns).set({ status }).where(eq(generationRuns.id, run.runId));
  return run.ok ? 'started' : run.why;
}

describe('paying', () => {
  it('never opens two payments for one game, even at once', async () => {
    const all = await Promise.all([open(), open(), open()]);
    expect(new Set(all.map((p) => p.id)).size).toBe(1);
  });

  it('can be tried again after a checkout runs out', async () => {
    const first = await open();
    await closePayment(db, first.id);
    expect((await open()).id).not.toBe(first.id);
  });

  it('isn’t undone by a late message that the checkout closed', async () => {
    const id = await pay();
    await closePayment(db, id);
    expect((await currentPayment(db, gameId, false))?.status).toBe('paid');
  });

  it('keeps test money and real money apart', async () => {
    await pay(false);
    expect(await whyNotPaidGo(db, gameId, 'game', false)).toBeNull();
    expect(await whyNotPaidGo(db, gameId, 'game', true)).toBe('unpaid');
    const real = await open(true);
    await markPaid(db, real.id, { live: false, sessionId: 'cs_x', paymentIntentId: null });
    expect(await whyNotPaidGo(db, gameId, 'game', true)).toBe('unpaid');
  });
});

describe('what a payment buys', () => {
  it('is needed before anything that costs money', async () => {
    const no = { ok: false, why: 'unpaid' };
    expect(await startRun(db, organiserId, gameId, LIMITS)).toEqual(no);
    expect(await startReadRun(db, organiserId, gameId, LIMITS)).toEqual(no);
    await open();
    expect(await startRun(db, organiserId, gameId, LIMITS)).toEqual(no);
    await setGame('ready');
    expect(await startStoryRun(db, organiserId, gameId, LIMITS)).toEqual(no);
    expect(await db.select().from(generationRuns)).toEqual([]);
  });

  it('is the game and one more, and failures don’t use those up', async () => {
    await pay();
    const all = [];
    for (const end of ['failed', 'succeeded', 'failed', 'succeeded'] as const)
      all.push(await go(end));
    expect(all).toEqual(['started', 'started', 'started', 'started']);
    expect(await go('succeeded')).toBe('used_up');
    expect(await whyNotPaidGo(db, gameId, 'story', false)).toBeNull();
  });

  it('stops after so many failures', async () => {
    await pay();
    for (let i = 0; i < PAID_GOES.game.tries; i++) expect(await go('failed')).toBe('started');
    expect(await go('failed')).toBe('used_up');
  });

  it('ends when the money goes back, until it’s paid for again', async () => {
    await pay();
    await go('succeeded');
    await go('succeeded');
    await markRefunded(db, 'pi_1', false);
    expect(await whyNotPaidGo(db, gameId, 'game', false)).toBe('unpaid');
    await pay(false, 'pi_2');
    expect(await whyNotPaidGo(db, gameId, 'game', false)).toBeNull();
  });
});

it('counts paid games that still have to be made, and keeps the record when one is deleted', async () => {
  expect(await gamesOwed(db, false)).toBe(0);
  await pay();
  expect(await gamesOwed(db, false)).toBe(1);
  await setGame('ready');
  expect(await gamesOwed(db, false)).toBe(0);
  await deleteGame(db, organiserId, gameId);
  expect(await db.select().from(payments)).toHaveLength(1);
});
