import Link from 'next/link';
import { STORY_LIMIT_USD } from '@/lib/make/cost';
import { dollars } from '@/lib/make/progress';
import { makeStoryAction } from '@/lib/studio-actions';
import { readNotes, STORY_PROMPTS } from '@/lib/studio-input';
import { Form } from './Form';
import { BeingMade } from './MakeGame';
import { Opener } from './Opener';

/** A live game's story: asking for one, waiting for it, and playing it. */
export function MakeStory({
  gameId,
  title,
  notes,
  run,
  spentUsd,
  limitUsd,
  hasKey,
}: {
  gameId: string;
  /** The story it has now, if any. */
  title: string | null;
  notes: string;
  /** The latest go at writing one. */
  run: { status: string; step: string | null; error: string | null; costUsd: number } | null;
  spentUsd: number;
  limitUsd: number;
  hasKey: boolean;
}) {
  if (run?.status === 'running') return <BeingMade title="Writing your story" step={run.step} />;
  const problem = run?.status === 'failed' ? run.error : null;
  const answers = readNotes(notes);
  const ask = !hasKey ? (
    <p>This version of the site is missing ANTHROPIC_API_KEY, so stories can’t be written yet.</p>
  ) : spentUsd + STORY_LIMIT_USD > limitUsd ? (
    <p>There isn’t room for a story this month. The limit starts again on the 1st.</p>
  ) : (
    <Form
      action={makeStoryAction.bind(null, gameId)}
      submit={problem ? 'Try again' : title ? 'Write a new story' : 'Write the story'}
      pendingText="Starting…"
    >
      {STORY_PROMPTS.map(({ id, label, hint, example, max }) => (
        <label key={id} className="flex flex-col gap-1">
          <span className="font-bold">{label}</span>
          <span className="text-slate">{hint}</span>
          <textarea
            name={id}
            rows={id === 'guide' ? 1 : 3}
            maxLength={max}
            defaultValue={answers[id]}
            placeholder={example}
            className="gb-input"
          />
        </label>
      ))}
      <p className="text-slate">
        Leave out surnames and what company it is. Anything you skip, Claude makes up.
      </p>
      <p className="text-slate">
        This can’t cost more than {dollars(STORY_LIMIT_USD)}. Games and stories have cost{' '}
        {dollars(spentUsd)} of this month’s {dollars(limitUsd)} limit.
      </p>
    </Form>
  );
  return (
    <section className="gb-panel flex flex-col gap-3">
      <h2 className="text-xl">
        {problem ? 'The story didn’t work' : title ? 'Your story is ready' : 'Give it a story'}
      </h2>
      {problem && <p>{problem}</p>}
      {title ? (
        <>
          <p>{title}</p>
          <Link href={`/play/${gameId}#story`} className="gb-button gb-red self-start text-xl">
            Play the story
          </Link>
          {!problem && run && (
            <p className="text-slate">It cost {dollars(run.costUsd)} to write.</p>
          )}
          <details open={problem !== null}>
            <Opener>Write a different one</Opener>
            <p className="my-3">
              The new story takes the place of this one, and anyone part-way through starts again.
            </p>
            {ask}
          </details>
        </>
      ) : (
        <>
          <p>
            Claude writes an adventure for your group: five towns, someone to beat in each, and your
            friends to find along the way. It takes about five minutes, and the game can be played
            meanwhile.
          </p>
          {ask}
        </>
      )}
    </section>
  );
}
