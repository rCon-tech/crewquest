import Link from 'next/link';
import { RUN_LIMIT_USD } from '@/lib/make/cost';
import { dollars, progressText } from '@/lib/make/progress';
import { makeGameAction, reopenGameAction } from '@/lib/studio-actions';
import { Form } from './Form';
import { KeepFresh } from './KeepFresh';
import { Opener } from './Opener';

export const usedUp = (paid: boolean) =>
  paid
    ? 'You’ve had all the goes that come with this game.'
    : 'You’ve used up your goes. Ask whoever invited you if you need another.';

/** Everything is ready: the button that spends money, and what it can cost. */
export function MakeGame({
  gameId,
  problem,
  spentUsd,
  limitUsd,
  hasKey,
  guest,
  paid,
  mayTry,
}: {
  gameId: string;
  /** Why the last go didn't work. */
  problem: string | null;
  spentUsd: number;
  limitUsd: number;
  hasKey: boolean;
  /** They joined through an invite link: one game, on somebody else's money. */
  guest: boolean;
  /** They've bought this game, so what it costs us is none of their concern. */
  paid: boolean;
  mayTry: boolean;
}) {
  const room = spentUsd + RUN_LIMIT_USD <= limitUsd;
  return (
    <section className="gb-panel flex flex-col gap-3">
      <h2 className="text-xl">{problem ? 'That didn’t work' : 'Ready to make'}</h2>
      {problem && <p>{problem}</p>}
      <p>
        Claude looks at your friends’ photos and what you’ve said about them, then writes everyone a
        character. It takes a few minutes.
      </p>
      {guest ? (
        <p className="font-bold">
          You can make one game and can’t change it afterwards, so check everyone first.
        </p>
      ) : paid ? (
        <p className="font-bold">It’s paid for. Check everyone first, then make it.</p>
      ) : (
        <p className="text-slate">
          This can’t cost more than {dollars(RUN_LIMIT_USD)}. Games have cost {dollars(spentUsd)} of
          this month’s {dollars(limitUsd)} limit.
        </p>
      )}
      {!hasKey ? (
        <p>This version of the site is missing ANTHROPIC_API_KEY, so games can’t be made yet.</p>
      ) : !mayTry ? (
        <p>{usedUp(paid)}</p>
      ) : !room ? (
        <p>There isn’t room for another game this month. The limit starts again on the 1st.</p>
      ) : (
        <Form
          action={makeGameAction.bind(null, gameId)}
          submit={problem ? 'Try again' : 'Make the game'}
          pendingText="Starting…"
        >
          {null}
        </Form>
      )}
    </section>
  );
}

export function BeingMade({
  step,
  title = 'Making your game',
}: {
  step: string | null;
  title?: string;
}) {
  return (
    <section className="gb-panel flex flex-col gap-2">
      <h2 className="text-xl">{title}</h2>
      <p role="status">{progressText(step)}</p>
      <p className="text-slate">
        This takes a few minutes. You can close this page and come back to it.
      </p>
      <KeepFresh />
    </section>
  );
}

export function MadeGame({
  gameId,
  costUsd,
  mayRemake,
}: {
  gameId: string;
  /** Null for anyone who isn't paying for what Claude does. */
  costUsd: number | null;
  /** Guests can't, and customers only once. */
  mayRemake: boolean;
}) {
  return (
    <section className="gb-panel flex flex-col gap-3">
      <h2 className="text-xl">Your game is ready</h2>
      <p>Anyone with its link can play it, so only share it with your group.</p>
      <Link href={`/play/${gameId}`} className="gb-button gb-red self-start text-xl">
        Play it
      </Link>
      {costUsd !== null && <p className="text-slate">It cost {dollars(costUsd)} to make.</p>}
      {mayRemake && (
        <details>
          <Opener>Change it or make it again</Opener>
          <p className="my-3">
            This takes the game offline until you make it again, everyone gets a new character, and
            it’ll need a new story.{' '}
            {costUsd !== null
              ? 'Making it again costs about the same.'
              : 'You can do this once, at no extra cost.'}
          </p>
          <form action={reopenGameAction.bind(null, gameId)}>
            <button type="submit" className="gb-button gb-amber">
              Take it offline and change it
            </button>
          </form>
        </details>
      )}
    </section>
  );
}
