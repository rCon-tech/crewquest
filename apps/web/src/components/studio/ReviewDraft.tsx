import type { Friend } from '@crewquest/db';
import type { Draft } from '@/lib/make/read';
import { dropDraftAction, saveDraftAction } from '@/lib/studio-actions';
import { PROMPTS } from '@/lib/studio-input';
import { Form } from './Form';
import { Opener } from './Opener';
import { FriendAnswers, StoryFields } from './fields';

/** What Claude found in a file, for the organiser to put right before any of it is used. */
export function ReviewDraft({
  gameId,
  draftId,
  draft,
  friends,
}: {
  gameId: string;
  draftId: string;
  draft: Draft;
  friends: Friend[];
}) {
  return (
    <section className="gb-panel flex flex-col gap-3">
      <h2 className="text-xl">Here’s what Claude found</h2>
      <p>Tap each one to read it and change anything you like. Nothing is used until you save.</p>
      <Form action={saveDraftAction.bind(null, gameId, draftId)} submit="Save to the game">
        {draft.friends.map((f, i) => {
          const now = friends.find((g) => g.id === f.friendId);
          // Removed from the game since.
          if (f.friendId && !now) return null;
          return (
            <details key={i} className="gb-frame p-3">
              <Opener>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{f.displayName}</span>
                  <span className="block truncate text-base font-normal text-slate">
                    {PROMPTS.map((p) => f.profile[p.id]).find(Boolean) ?? 'Nothing much yet'}
                  </span>
                </span>
                {!now && <span className="gb-tag shrink-0">New</span>}
              </Opener>
              <div className="mt-4 flex flex-col gap-4">
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    name={`friend${i}.use`}
                    defaultChecked
                    className="gb-check"
                  />
                  <span className="font-bold">
                    {now ? 'Use these answers' : 'Add them to the game'}
                  </span>
                </label>
                <FriendAnswers friend={f} before={now?.profile} prefix={`friend${i}.`} />
              </div>
            </details>
          );
        })}
        <details className="gb-frame p-3">
          <Opener>For the story</Opener>
          <div className="mt-4 flex flex-col gap-4">
            <p className="text-slate">
              These are saved for when you write the story, after the game is made.
            </p>
            <StoryFields answers={draft.story} prefix="story." />
          </div>
        </details>
      </Form>
      <form action={dropDraftAction.bind(null, gameId, draftId)}>
        <button type="submit" className="gb-button gb-red">
          Throw it all away
        </button>
      </form>
    </section>
  );
}
