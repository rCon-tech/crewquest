import Link from 'next/link';
import { RUN_LIMIT_USD } from '@/lib/make/cost';
import { dollars, progressText } from '@/lib/make/progress';
import { makeGameAction, reopenGameAction } from '@/lib/studio-actions';
import { Form } from './Form';
import { KeepFresh } from './KeepFresh';
import { Opener } from './Opener';

/** Everything is ready: the button that spends money, and what it can cost. */
export function MakeGame({
  gameId,
  problem,
  spentUsd,
  limitUsd,
  hasKey,
  guest,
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
      ) : (
        <p className="text-slate">
          This can’t cost more than {dollars(RUN_LIMIT_USD)}. Games have cost {dollars(spentUsd)} of
          this month’s {dollars(limitUsd)} limit.
        </p>
      )}
      {!hasKey ? (
        <p>This version of the site is missing ANTHROPIC_API_KEY, so games can’t be made yet.</p>
      ) : !mayTry ? (
        <p>You’ve used up your goes. Ask whoever invited you if you need another.</p>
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

/** A finished game. Playing it is the only button; the story and any changes open underneath. */
export function MadeGame({
  gameId,
  storyTitle,
  costUsd,
  storyCostUsd,
  guest,
  children,
}: {
  gameId: string;
  /** The story it has now, if any. */
  storyTitle: string | null;
  costUsd: number;
  storyCostUsd: number | null;
  guest: boolean;
  /** Asking for a story, or how it's going. */
  children?: React.ReactNode;
}) {
  return (
    <section className="gb-panel flex flex-col gap-3">
      <h2 className="text-xl">
        {storyTitle ? 'Your game and story are ready' : 'Your game is ready'}
      </h2>
      {storyTitle && <p>{storyTitle}</p>}
      <p>Anyone with its link can play it, so only share it with your group.</p>
      <Link href={`/play/${gameId}`} className="gb-button gb-red self-start text-xl">
        Play
      </Link>
      {!guest && (
        <p className="text-slate">
          It cost {dollars(costUsd)} to make
          {storyCostUsd !== null && `, and ${dollars(storyCostUsd)} for the story`}.
        </p>
      )}
      {children}
      {!guest && (
        <details>
          <Opener>Change it or make it again</Opener>
          <p className="my-3">
            This takes the game offline until you make it again, everyone gets a new character, and
            it’ll need a new story. Making it again costs about the same.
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
