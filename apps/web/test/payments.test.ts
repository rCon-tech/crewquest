import { createGame, currentPayment, ensureOrganiser, schema } from '@crewquest/db';
import { memoryDb } from '@crewquest/db/test/memory';
import type Stripe from 'stripe';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/stripe/webhook/route';
import {
  cancelCheckout,
  checkoutFor,
  paymentNow,
  roomToSell,
  saleFor,
  sales,
  stripe,
  type Checkouts,
} from '@/lib/payments';

const now = vi.hoisted(() => ({ db: null as unknown }));
vi.mock('@crewquest/db', async (original) => ({
  ...(await original<typeof import('@crewquest/db')>()),
  db: () => now.db,
  hasDatabase: () => true,
}));

let db: Awaited<ReturnType<typeof memoryDb>>;
let game: { id: string; organiserId: string };
beforeAll(async () => void (now.db = db = await memoryDb()), 60_000);
beforeEach(async () => {
  await db.delete(schema.payments);
  await db.delete(schema.organisers);
  const o = await ensureOrganiser(db, 'user_1', 'a@example.com');
  const input = { title: 'Big Night', groupName: 'Lot', tone: 'cheeky' as const };
  game = { id: await createGame(db, o.id, input), organiserId: o.id };
});
afterEach(() => vi.unstubAllEnvs());

/** Stands in for Stripe: keeps checkouts, and gives the same one back for the same key. */
function fakeStripe() {
  const made = new Map<string, Stripe.Checkout.Session>();
  const byKey = new Map<string, string>();
  const create = vi.fn<Checkouts['create']>(async (params, { idempotencyKey }) => {
    const id = byKey.get(idempotencyKey!) ?? `cs_test_${made.size + 1}`;
    byKey.set(idempotencyKey!, id);
    if (!made.has(id)) {
      made.set(id, {
        id,
        livemode: false,
        status: 'open',
        payment_status: 'unpaid',
        payment_intent: null,
        client_reference_id: params.client_reference_id,
        url: `https://checkout.stripe.com/${id}`,
      } as Stripe.Checkout.Session);
    }
    return made.get(id)!;
  });
  const change = (id: string, to: Partial<Stripe.Checkout.Session>) => {
    made.set(id, { ...made.get(id)!, url: null, ...to });
    return made.get(id)!;
  };
  return {
    create,
    retrieve: async (id: string) => made.get(id)!,
    expire: async (id: string) => change(id, { status: 'expired' }),
    change,
  };
}
const PAID = { status: 'complete', payment_status: 'paid', payment_intent: 'pi_1' } as const;
const checkout = (from: Checkouts) => checkoutFor(db, game, false, 'https://crew.test', from);
const status = async () => (await currentPayment(db, game.id, false))?.status ?? null;

describe('who pays', () => {
  const live = { STRIPE_SECRET_KEY: 'sk_live_1', STRIPE_WEBHOOK_SECRET: 'whsec_1' };

  it('only takes real money on the live site, and test cards everywhere else', () => {
    expect(sales({})).toBeNull();
    expect(sales({ ...live, VERCEL_ENV: 'production' })).toEqual({ live: true });
    expect(sales({ ...live, VERCEL_ENV: 'preview' })).toBeNull();
    expect(sales({ STRIPE_SECRET_KEY: 'sk_test_1', VERCEL_ENV: 'preview' })).toEqual({
      live: false,
    });
    expect(sales({ STRIPE_SECRET_KEY: 'sk_test_1', VERCEL_ENV: 'production' })).toBeNull();
    expect(sales({ STRIPE_SECRET_KEY: 'sk_live_1', VERCEL_ENV: 'production' })).toBeNull();
  });

  it('leaves out guests, and the reviewer once it’s real', () => {
    expect(saleFor({ guestId: 'g' }, false, { live: true })).toBeUndefined();
    expect(saleFor({ guestId: null }, true, { live: true })).toBeUndefined();
    expect(saleFor({ guestId: null }, true, { live: false })).toEqual({ live: false });
    expect(saleFor({ guestId: null }, false, { live: true })).toEqual({ live: true });
    expect(saleFor({ guestId: null }, false, null)).toBeUndefined();
  });
});

describe('the checkout', () => {
  it('charges €14.99 with VAT inside it, sold by Stripe', async () => {
    const from = fakeStripe();
    expect(await checkout(from)).toEqual({ url: 'https://checkout.stripe.com/cs_test_1' });
    const [params] = from.create.mock.calls[0];
    expect(params).toMatchObject({ mode: 'payment', managed_payments: { enabled: true } });
    expect(params.line_items![0].price_data).toMatchObject({
      currency: 'eur',
      unit_amount: 1499,
      tax_behavior: 'inclusive',
    });
  });

  it('is the same one however often they tap', async () => {
    const from = fakeStripe();
    const [a, b] = await Promise.all([checkout(from), checkout(from)]);
    expect(a).toEqual(b);
    expect(await checkout(from)).toEqual(a);
  });

  it('is replaced once it has run out', async () => {
    const from = fakeStripe();
    await checkout(from);
    from.change('cs_test_1', { status: 'expired' });
    expect(await checkout(from)).toEqual({ url: 'https://checkout.stripe.com/cs_test_2' });
  });

  it('can be tried again with a new key after Stripe refuses', async () => {
    const from = fakeStripe();
    from.create.mockRejectedValueOnce(new Error('Managed Payments is off'));
    await expect(checkout(from)).rejects.toThrow('off');
    expect(await status()).toBeNull();
    await checkout(from);
    const keys = from.create.mock.calls.map(([, options]) => options.idempotencyKey);
    expect(new Set(keys).size).toBe(2);
  });

  it('is noticed as paid on the way back, without the webhook', async () => {
    const from = fakeStripe();
    await checkout(from);
    from.change('cs_test_1', PAID);
    expect((await paymentNow(db, game.id, false, from))?.payment.status).toBe('paid');
    expect(await checkout(from)).toEqual({ already: 'paid' });
  });

  it('waits for slow money, and doesn’t ask for it twice', async () => {
    const from = fakeStripe();
    await checkout(from);
    from.change('cs_test_1', { status: 'complete' });
    expect(await checkout(from)).toEqual({ already: 'processing' });
    expect(await status()).toBe('pending');
  });

  it('is shut when the game is deleted', async () => {
    const from = fakeStripe();
    await checkout(from);
    await cancelCheckout(db, game.id, false, from);
    expect(await status()).toBeNull();
  });
});

it('stops selling when the month can’t cover every game sold', async () => {
  vi.stubEnv('GENERATION_MONTHLY_LIMIT_USD', '11');
  expect(await roomToSell(db, false)).toBe(true);
  const from = fakeStripe();
  await checkout(from);
  from.change('cs_test_1', PAID);
  await paymentNow(db, game.id, false, from);
  expect(await roomToSell(db, false)).toBe(false);
});

describe('messages from Stripe', () => {
  const SECRET = 'whsec_test';
  beforeEach(() => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_1');
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', SECRET);
    vi.stubEnv('VERCEL_ENV', 'preview');
  });
  async function send(type: string, object: unknown, { secret = SECRET, livemode = false } = {}) {
    const payload = JSON.stringify({
      id: 'evt_1',
      object: 'event',
      type,
      livemode,
      data: { object },
    });
    const signature = await stripe().webhooks.generateTestHeaderStringAsync({ payload, secret });
    const req = new Request('https://crew.test/api/stripe/webhook', {
      method: 'POST',
      body: payload,
      headers: { 'stripe-signature': signature },
    });
    return (await POST(req)).status;
  }
  const start = async () => {
    const from = fakeStripe();
    await checkout(from);
    return from.change('cs_test_1', PAID);
  };

  it('mark a game paid, however many times they come', async () => {
    const session = await start();
    expect(await send('checkout.session.completed', session)).toBe(200);
    expect(await send('checkout.session.completed', session)).toBe(200);
    expect(await status()).toBe('paid');
  });

  it('are ignored without Stripe’s signature, or from the other kind of money', async () => {
    const session = await start();
    expect(await send('checkout.session.completed', session, { secret: 'whsec_no' })).toBe(400);
    await send('checkout.session.completed', session, { livemode: true });
    expect(await status()).toBe('pending');
  });

  it('let them try again after a slow payment fails', async () => {
    const session = await start();
    await send('checkout.session.async_payment_failed', session);
    expect(await status()).toBeNull();
  });

  it('take a full refund or a dispute back, but not a partial refund', async () => {
    await send('checkout.session.completed', await start());
    await send('charge.refunded', { payment_intent: 'pi_1', refunded: false });
    expect(await status()).toBe('paid');
    await send('charge.refunded', { payment_intent: 'pi_1', refunded: true });
    expect(await status()).toBeNull();
  });

  it('aren’t listened to while nothing is for sale', async () => {
    const session = await start();
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(await send('checkout.session.completed', session)).toBe(404);
  });
});
