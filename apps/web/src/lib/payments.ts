import {
  closePayment,
  currentPayment,
  gamesOwed,
  linkCheckout,
  markPaid,
  markRefunded,
  monthSpend,
  openPayment,
  type AnyDb,
  type Organiser,
  type Payment,
} from '@crewquest/db';
import Stripe from 'stripe';
import { monthLimitUsd, RUN_LIMIT_USD, STORY_LIMIT_USD } from './make/cost';

/**
 * Selling games through Stripe's own checkout page. Stripe Managed Payments is the seller, so it works
 * out the VAT, sends the receipt and deals with disputes. Nothing here ever sees a card.
 */

/** What one game costs, VAT included. */
export const PRICE_CENTS = 1499;
const CURRENCY = 'eur';
/** "Electronically supplied services", one of the kinds of product Managed Payments can sell. */
const TAX_CODE = 'txcd_10000000';

export const priceText = new Intl.NumberFormat('en-IE', {
  style: 'currency',
  currency: CURRENCY,
}).format(PRICE_CENTS / 100);

/**
 * Whether games are for sale here, and for real money or not. Real money only ever moves on the live
 * site, and Stripe's test cards never work there, or anyone could have a game for nothing. Null
 * means nobody is asked to pay.
 */
export function sales(
  env: Record<string, string | undefined> = process.env,
): { live: boolean } | null {
  const key = env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  const live = /^[sr]k_live_/.test(key);
  if (!live && !/^[sr]k_test_/.test(key)) return null;
  if (live !== (env.VERCEL_ENV === 'production')) return null;
  // Without the webhook a refund would go unnoticed, which only matters with real money.
  if (live && !env.STRIPE_WEBHOOK_SECRET?.trim()) return null;
  return { live };
}

/**
 * Set if this organiser pays for their games. Guests were promised a free one. The reviewer runs the
 * place, so only pays with test cards, to see what customers see.
 */
export function saleFor(
  organiser: Pick<Organiser, 'guestId'>,
  reviewer: boolean,
  selling = sales(),
): { live: boolean } | undefined {
  if (!selling || organiser.guestId || (selling.live && reviewer)) return undefined;
  return selling;
}

let client: Stripe | undefined;
export const stripe = () =>
  (client ??= new Stripe(process.env.STRIPE_SECRET_KEY!.trim(), {
    timeout: 10_000,
    maxNetworkRetries: 2,
  }));

export const SOLD_OUT = 'We’ve sold all we can make this month. More go on sale on the 1st.';

/** The parts of Stripe used here, so tests can stand in for it. */
export type Checkouts = {
  create: (
    params: Stripe.Checkout.SessionCreateParams,
    options: Stripe.RequestOptions,
  ) => Promise<Stripe.Checkout.Session>;
  retrieve: (id: string) => Promise<Stripe.Checkout.Session>;
  expire: (id: string) => Promise<Stripe.Checkout.Session>;
};
const checkouts = (): Checkouts => stripe().checkout.sessions;

/** Whether this month's money stretches to one more game and story, on top of the ones already sold. */
export async function roomToSell(db: AnyDb, live: boolean): Promise<boolean> {
  const each = RUN_LIMIT_USD + STORY_LIMIT_USD;
  const promised = ((await gamesOwed(db, live)) + 1) * each;
  return (await monthSpend(db)) + promised <= monthLimitUsd();
}

/** Writes down what Stripe says about a checkout. Safe to be told the same thing again. */
export async function settle(db: AnyDb, session: Stripe.Checkout.Session): Promise<void> {
  const paymentId = session.client_reference_id;
  if (!paymentId) return;
  if (session.status === 'expired') return closePayment(db, paymentId);
  // Some ways of paying take days. The money isn't there until Stripe says "paid".
  if (session.status !== 'complete' || session.payment_status !== 'paid') return;
  const intent = session.payment_intent;
  await markPaid(db, paymentId, {
    live: session.livemode,
    sessionId: session.id,
    paymentIntentId: typeof intent === 'string' ? intent : (intent?.id ?? null),
  });
}

/**
 * Where a game's payment is up to, asking Stripe if it was still open when we last looked. Stripe's
 * webhook normally gets here first; this covers it being late.
 */
export async function paymentNow(
  db: AnyDb,
  gameId: string,
  live: boolean,
  from: Checkouts = checkouts(),
): Promise<{ payment: Payment; session: Stripe.Checkout.Session | null } | null> {
  const payment = await currentPayment(db, gameId, live);
  if (payment?.status !== 'pending' || !payment.stripeSessionId) {
    return payment && { payment, session: null };
  }
  const session = await from.retrieve(payment.stripeSessionId);
  await settle(db, session);
  const settled = await currentPayment(db, gameId, live);
  return settled && { payment: settled, session };
}

export type CheckoutResult = { url: string } | { already: 'paid' | 'processing' };

/** The address of the page to pay for a game on, picking up a checkout that's already open. */
export async function checkoutFor(
  db: AnyDb,
  game: { id: string; organiserId: string },
  live: boolean,
  origin: string,
  from: Checkouts = checkouts(),
): Promise<CheckoutResult> {
  const now = await paymentNow(db, game.id, live, from);
  if (now?.payment.status === 'paid') return { already: 'paid' };
  if (now?.session?.status === 'complete') return { already: 'processing' };
  if (now?.session?.url) return { url: now.session.url };

  const payment = await openPayment(db, {
    gameId: game.id,
    organiserId: game.organiserId,
    live,
    amountCents: PRICE_CENTS,
    currency: CURRENCY,
  });
  const back = `${origin}/studio/games/${game.id}`;
  const session = await from
    .create(
      {
        mode: 'payment',
        managed_payments: { enabled: true },
        client_reference_id: payment.id,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: payment.currency,
              unit_amount: payment.amountCents,
              tax_behavior: 'inclusive',
              product_data: { name: 'CrewQuest game', tax_code: TAX_CODE },
            },
          },
        ],
        success_url: back,
        cancel_url: back,
      },
      // Two taps at once get the same checkout back.
      { idempotencyKey: payment.id },
    )
    .catch(async (error: unknown) => {
      // Stripe would answer the same key with the same error, so the next try needs a new one.
      await closePayment(db, payment.id);
      throw error;
    });
  if (!session.url) throw new Error('Stripe gave no address for the checkout');
  await linkCheckout(db, payment.id, session.id);
  return { url: session.url };
}

/** Shuts a game's open checkout, so nobody pays for a game that's being deleted. */
export async function cancelCheckout(
  db: AnyDb,
  gameId: string,
  live: boolean,
  from: Checkouts = checkouts(),
): Promise<void> {
  const now = await paymentNow(db, gameId, live, from);
  if (now?.payment.status !== 'pending' || now.session?.status !== 'open') return;
  await settle(db, await from.expire(now.session.id));
}

/** Acts on a message from Stripe whose signature has been checked. */
export async function handleEvent(db: AnyDb, event: Stripe.Event): Promise<void> {
  const idOf = (x: string | { id: string } | null) => (typeof x === 'string' ? x : x?.id);
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
    case 'checkout.session.expired':
      return settle(db, event.data.object);
    case 'checkout.session.async_payment_failed': {
      const paymentId = event.data.object.client_reference_id;
      return paymentId ? closePayment(db, paymentId) : undefined;
    }
    case 'charge.refunded': {
      const intent = idOf(event.data.object.payment_intent);
      // `refunded` is only true once all of it has gone back.
      if (intent && event.data.object.refunded) await markRefunded(db, intent, event.livemode);
      return;
    }
    case 'charge.dispute.created': {
      const intent = idOf(event.data.object.payment_intent);
      if (intent) await markRefunded(db, intent, event.livemode);
      return;
    }
  }
}
