import Link from 'next/link';
import { progressText } from '@/lib/make/progress';
import { makeGameAction, reopenGameAction } from '@/lib/studio-actions';
import { Form } from './Form';
import { KeepFresh } from './KeepFresh';
import { Opener } from './Opener';

export const usedUp = (paid: boolean) =>
  paid
    ? 'You’ve had all the goes that come with this game.'
    : 'You’ve used up your goes. Ask whoever invited you if you need another.';

/** Everything is ready: the button that spends money. What it costs is only for the owner, in God Mode. */
export function MakeGame({
  gameId,
  problem,
  room,
  hasKey,
  guest,
  paid,
  freeForNow,
  mayTry,
}: {
  gameId: string;
  /** Why the last go didn't work. */
  problem: string | null;
  /** This month's limit has space for another. */
  room: boolean;
  hasKey: boolean;
  /** They joined through an invite link: one game, on somebody else's money. */
  guest: boolean;
  /** They've bought this game. */
  paid: boolean;
  /** What it'll be sold for, while nobody is asked to pay yet. */
  freeForNow: string | null;
  mayTry: boolean;
}) {
  return (
    <section className="gb-panel flex flex-col gap-3">
      <h2 className="text-xl">{problem ? 'That didn’t work' : 'Ready to make'}</h2>
      {problem && <p>{problem}</p>}
      <p>
        Claude looks at your friends’ photos and what you’ve said about them, then writes everyone a
        character. It takes a few minutes.
      </p>
      {guest && (
        <p className="font-bold">
          You can make one game and can’t change it afterwards, so check everyone first.
        </p>
      )}
      {paid && <p className="font-bold">It’s paid for. Check everyone first, then make it.</p>}
      {freeForNow && (
        <p>
          <s className="text-slate">{freeForNow}</s> <b>Free while we’re testing</b>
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

/** A finished game. Playing it is the only button; the story and any changes open underneath. */
export function MadeGame({
  gameId,
  storyTitle,
  mayRemake,
  onlyOnce,
  children,
}: {
  gameId: string;
  /** The story it has now, if any. */
  storyTitle: string | null;
  /** Guests can't, and customers only once. */
  mayRemake: boolean;
  onlyOnce: boolean;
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
      {children}
      {mayRemake && (
        <details>
          <Opener>Change it or make it again</Opener>
          <p className="my-3">
            This takes the game offline until you make it again, everyone gets a new character, and
            it’ll need a new story.{onlyOnce && ' You can do this once, at no extra charge.'}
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
