import { STORY_LIMIT_USD } from '@/lib/make/cost';
import { dollars, progressText } from '@/lib/make/progress';
import { makeStoryAction } from '@/lib/studio-actions';
import { readNotes } from '@/lib/studio-input';
import { Form } from './Form';
import { KeepFresh } from './KeepFresh';
import { Opener } from './Opener';
import { StoryFields } from './fields';

/** A live game's story: asking for one, and waiting for it. Goes inside the finished game's card. */
export function MakeStory({
  gameId,
  title,
  notes,
  run,
  spentUsd,
  limitUsd,
  hasKey,
  guest,
  mayTry,
}: {
  gameId: string;
  /** The story it has now, if any. */
  title: string | null;
  notes: string;
  /** The latest go at writing one. */
  run: { status: string; step: string | null; error: string | null } | null;
  spentUsd: number;
  limitUsd: number;
  hasKey: boolean;
  /** They joined through an invite link: one story, on somebody else's money. */
  guest: boolean;
  mayTry: boolean;
}) {
  if (run?.status === 'running') {
    return (
      <div>
        <h3 className="text-xl">Writing your story</h3>
        <p role="status">{progressText(run.step)}</p>
        <p className="text-slate">
          This takes about five minutes. You can close this page and come back to it.
        </p>
        <KeepFresh />
      </div>
    );
  }
  const problem = run?.status === 'failed' ? run.error : null;
  const ask = !hasKey ? (
    <p>This version of the site is missing ANTHROPIC_API_KEY, so stories can’t be written yet.</p>
  ) : !mayTry ? (
    <p>You’ve used up your goes. Ask whoever invited you if you need another.</p>
  ) : spentUsd + STORY_LIMIT_USD > limitUsd ? (
    <p>There isn’t room for a story this month. The limit starts again on the 1st.</p>
  ) : (
    <Form
      action={makeStoryAction.bind(null, gameId)}
      submit={problem ? 'Try again' : title ? 'Write a new story' : 'Write the story'}
      pendingText="Starting…"
    >
      <StoryFields answers={readNotes(notes)} />
      <p className="text-slate">
        Leave out surnames and what company it is. Anything you skip, Claude makes up.
      </p>
      {guest ? (
        <p className="font-bold">You can have one story, so say everything you want in it.</p>
      ) : (
        <p className="text-slate">
          This can’t cost more than {dollars(STORY_LIMIT_USD)}. Games and stories have cost{' '}
          {dollars(spentUsd)} of this month’s {dollars(limitUsd)} limit.
        </p>
      )}
    </Form>
  );
  // A guest with their one story has nothing more to ask for.
  if (title && guest && !mayTry) return null;
  return (
    <>
      {problem && (
        <p>
          <b>The story didn’t work.</b> {problem}
        </p>
      )}
      {!title && !problem && <p>It’s battles only until you give it a story.</p>}
      <details>
        <Opener>
          {problem ? 'Try the story again' : title ? 'Write a different story' : 'Give it a story'}
        </Opener>
        <p className="my-3">
          {title
            ? 'The new story takes the place of this one, and anyone part-way through starts again.'
            : 'Claude writes an adventure for your group: five towns, someone to beat in each, and your friends to find along the way. It takes about five minutes, and the game can be played meanwhile.'}
        </p>
        {ask}
      </details>
    </>
  );
}
