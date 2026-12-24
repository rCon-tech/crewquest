import { and, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import type { AnyDb } from './games';
import * as schema from './schema';

/**
 * What's been paid for. A payment buys one game: making it, its story, reading a file about the
 * group, and one more go at each of the first two if the organiser changes their mind. Only Stripe
 * decides that something is paid; these functions write down what it said.
 */

export type Payment = typeof schema.payments.$inferSelect;
type RunKind = (typeof schema.generationRuns.$inferSelect)['kind'];

/** What a payment buys of each thing: how many may work, and how many may be tried in all. */
export const PAID_GOES: Record<RunKind, { finished: number; tries: number }> = {
  game: { finished: 2, tries: 6 },
  story: { finished: 2, tries: 6 },
  read: { finished: 1, tries: 3 },
};

/** How long a paid game that hasn't been made yet has this month's money kept for it. */
const KEEP_ROOM_MS = 7 * 24 * 60 * 60_000;

const { games, generationRuns, payments } = schema;

/** The checkout that's open or paid for a game, if there is one. There's never more than one. */
export async function currentPayment(
  db: AnyDb,
  gameId: string,
  live: boolean,
): Promise<Payment | null> {
  const [row] = await db
    .select()
    .from(payments)
    .where(
      and(
        eq(payments.gameId, gameId),
        eq(payments.live, live),
        inArray(payments.status, ['pending', 'paid']),
      ),
    )
    .limit(1);
  return row ?? null;
}

/** Opens a payment, or gives back the one a second tap found already there. */
export async function openPayment(
  db: AnyDb,
  input: Pick<Payment, 'gameId' | 'organiserId' | 'live' | 'amountCents' | 'currency'>,
): Promise<Payment> {
  const [made] = await db.insert(payments).values(input).onConflictDoNothing().returning();
  const payment = made ?? (await currentPayment(db, input.gameId, input.live));
  if (!payment) throw new Error('The payment closed while it was being opened');
  return payment;
}

export async function linkCheckout(
  db: AnyDb,
  paymentId: string,
  stripeSessionId: string,
): Promise<void> {
  await db.update(payments).set({ stripeSessionId }).where(eq(payments.id, paymentId));
}

/** Notes that Stripe has the money. Being told twice changes nothing. */
export async function markPaid(
  db: AnyDb,
  paymentId: string,
  stripe: { live: boolean; sessionId: string; paymentIntentId: string | null },
): Promise<void> {
  await db
    .update(payments)
    .set({
      status: 'paid',
      paidAt: new Date(),
      stripeSessionId: stripe.sessionId,
      stripePaymentIntentId: stripe.paymentIntentId,
    })
    .where(
      and(
        eq(payments.id, paymentId),
        eq(payments.live, stripe.live),
        eq(payments.status, 'pending'),
      ),
    );
}

/** Notes that a checkout ended without any money, so another can be opened. */
export async function closePayment(db: AnyDb, paymentId: string): Promise<void> {
  await db
    .update(payments)
    .set({ status: 'closed' })
    .where(and(eq(payments.id, paymentId), eq(payments.status, 'pending')));
}

/** Notes that the money went back. A finished game stays up, but no more goes can be started. */
export async function markRefunded(
  db: AnyDb,
  paymentIntentId: string,
  live: boolean,
): Promise<void> {
  await db
    .update(payments)
    .set({ status: 'refunded' })
    .where(
      and(
        eq(payments.stripePaymentIntentId, paymentIntentId),
        eq(payments.live, live),
        eq(payments.status, 'paid'),
      ),
    );
}

/**
 * Why a paid-for game can't have another go of a kind, or null if it can. `thisRun` is the go being
 * started, if it's already recorded.
 */
export async function whyNotPaidGo(
  db: AnyDb,
  gameId: string,
  kind: RunKind,
  live: boolean,
  thisRun?: string,
): Promise<'unpaid' | 'used_up' | null> {
  const payment = await currentPayment(db, gameId, live);
  if (payment?.status !== 'paid' || !payment.paidAt) return 'unpaid';
  const runs = await db
    .select({ status: generationRuns.status })
    .from(generationRuns)
    .where(
      and(
        eq(generationRuns.gameId, gameId),
        eq(generationRuns.kind, kind),
        // Goes from before they paid, such as ones another payment bought, don't count.
        gte(generationRuns.createdAt, payment.paidAt),
        thisRun ? ne(generationRuns.id, thisRun) : undefined,
      ),
    );
  const goes = PAID_GOES[kind];
  // One that's still going might work, so it counts as if it had.
  const finished = runs.filter((r) => r.status !== 'failed').length;
  return finished < goes.finished && runs.length < goes.tries ? null : 'used_up';
}

/** Games paid for in the last week and not made yet, which this month's money has to stretch to. */
export async function gamesOwed(db: AnyDb, live: boolean): Promise<number> {
  const [row] = await db
    .select({ n: sql<string>`count(*)` })
    .from(payments)
    .innerJoin(games, eq(games.id, payments.gameId))
    .where(
      and(
        eq(payments.live, live),
        eq(payments.status, 'paid'),
        gte(payments.paidAt, new Date(Date.now() - KEEP_ROOM_MS)),
        ne(games.status, 'ready'),
      ),
    );
  return Number(row.n);
}
