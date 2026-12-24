import { priceText } from '@/lib/payments';
import { payAction } from '@/lib/studio-actions';
import { Form } from './Form';
import { KeepFresh } from './KeepFresh';

/** Everything is ready but the game hasn't been paid for. Paying happens on Stripe's own page. */
export function PayForGame({
  gameId,
  live,
  closed,
}: {
  gameId: string;
  live: boolean;
  /** Why it can't be bought right now. */
  closed: string | null;
}) {
  return (
    <section className="gb-panel flex flex-col gap-3">
      <h2 className="text-xl">Ready to make</h2>
      <p>
        <b className="text-2xl">{priceText}</b> for this game, VAT included. It’s one payment, and
        your friends play for free.
      </p>
      <ul className="flex list-disc flex-col gap-1 pl-6">
        <li>A battle game starring everyone you’ve added</li>
        <li>A story mode written about your group</li>
        <li>One more go at each if you want to change something</li>
      </ul>
      {!live && (
        <p className="font-bold">
          Test mode: no real money moves. Pay with card 4242 4242 4242 4242, any future date and any
          CVC.
        </p>
      )}
      {closed ? (
        <p>{closed}</p>
      ) : (
        <Form
          action={payAction.bind(null, gameId)}
          submit={`Pay ${priceText}`}
          pendingText="Opening checkout…"
        >
          {null}
        </Form>
      )}
    </section>
  );
}

/** Paid by something slower than a card, so the money hasn't arrived yet. */
export function PaymentOnItsWay() {
  return (
    <section className="gb-panel flex flex-col gap-3">
      <h2 className="text-xl">Your payment is going through</h2>
      <p role="status">
        You can make your game as soon as it arrives. You can close this page and come back to it.
      </p>
      <KeepFresh />
    </section>
  );
}
