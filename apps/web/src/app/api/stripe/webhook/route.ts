import { db, hasDatabase } from '@crewquest/db';
import type Stripe from 'stripe';
import { handleEvent, sales, stripe } from '@/lib/payments';

/** Where Stripe says a payment has gone through or been given back. Its signature proves it's Stripe. */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const selling = sales();
  if (!selling || !secret || !hasDatabase()) return new Response(null, { status: 404 });
  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(
      await req.text(),
      req.headers.get('stripe-signature') ?? '',
      secret,
    );
  } catch {
    return new Response('Bad signature', { status: 400 });
  }
  // If this throws, Stripe hears an error and tries again later.
  if (event.livemode === selling.live) await handleEvent(db(), event);
  return new Response(null, { status: 200 });
}
