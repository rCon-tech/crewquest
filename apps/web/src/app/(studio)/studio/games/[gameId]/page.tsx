import {
  db,
  endDeadRuns,
  gamePhotos,
  gameWithFriends,
  generationBlockers,
  isDeletable,
  isEditable,
  latestRun,
  mayStart,
  monthSpend,
  storyNotes,
  waitingDraft,
  whyNotPaidGo,
  type Friend,
  type Photo,
} from '@crewquest/db';
import { CAST_MAX, CAST_MIN, readPack } from '@crewquest/pack-schema';
import { notFound } from 'next/navigation';
import { AddContext } from '@/components/studio/AddContext';
import { Checklist } from '@/components/studio/Checklist';
import { Form } from '@/components/studio/Form';
import { FriendPhotos } from '@/components/studio/FriendPhotos';
import { BeingMade, MadeGame, MakeGame } from '@/components/studio/MakeGame';
import { MakeStory } from '@/components/studio/MakeStory';
import { PayForGame, PaymentOnItsWay } from '@/components/studio/PayForGame';
import { Opener } from '@/components/studio/Opener';
import { ReviewDraft } from '@/components/studio/ReviewDraft';
import { FriendFields, GameFields } from '@/components/studio/fields';
import { nextStep } from '@/lib/next-step';
import { FriendReady, GameStatus } from '@/components/studio/Status';
import { monthLimitUsd, READ_LIMIT_USD, RUN_LIMIT_USD, STORY_LIMIT_USD } from '@/lib/make/cost';
import type { Draft } from '@/lib/make/read';
import { isReviewer, requireOrganiser } from '@/lib/organiser';
import { paymentNow, priceText, roomToSell, saleFor, sales, SOLD_OUT } from '@/lib/payments';
import { hasPhotoChecks } from '@/lib/photo-check';
import { missingPhotoSettings } from '@/lib/photos';
import {
  addFriendAction,
  deleteGameAction,
  readContextAction,
  removeFriendAction,
  updateFriendAction,
  updateGameAction,
} from '@/lib/studio-actions';

// Making a game carries on after the page has answered, for up to this long (src/lib/make/run.ts).
export const maxDuration = 300;

/** Drawn, or has photos that have all passed: the same rule as generationBlockers. */
function isReady(friend: Friend, photos: Photo[]) {
  const theirs = photos.filter((p) => p.friendId === friend.id);
  return theirs.every((p) => p.check === 'passed') && (friend.drawnOnly || theirs.length > 0);
}

/**
 * Each stage has one main button: add friends, save what was read, make the game, then play it.
 * Anything else on the page waits behind an Opener.
 */
export default async function GamePage({ params }: { params: Promise<{ gameId: string }> }) {
  const organiser = await requireOrganiser();
  const { gameId } = await params;
  await endDeadRuns(db());
  const found = await gameWithFriends(db(), organiser.id, gameId);
  if (!found) notFound();
  const { game, friends } = found;
  const canEdit = isEditable(game);
  const guest = organiser.guestId !== null;
  const sale = saleFor(organiser, isReviewer(organiser));
  // If Stripe can't be reached the page still works, and shows what we last knew.
  const payment =
    sale &&
    (await paymentNow(db(), gameId, sale.live).catch((error: unknown) => {
      console.error('Couldn’t check a payment', gameId, error);
      return null;
    }));
  const unpaid = sale !== undefined && payment?.payment.status !== 'paid';
  const mayTry = async (kind: 'game' | 'story' | 'read') =>
    sale
      ? (await whyNotPaidGo(db(), gameId, kind, sale.live)) === null
      : mayStart(db(), organiser.id, kind);
  const photos = await gamePhotos(db(), organiser.id, gameId);
  const missing = missingPhotoSettings();
  const blockers = canEdit ? await generationBlockers(db(), game.id) : [];
  const latest = await latestRun(db(), game.id);
  const live = game.status === 'ready' ? readPack(game.pack) : null;
  const story = live && (await latestRun(db(), game.id, 'story'));
  const storyTitle = live?.ok ? (live.pack.story?.title ?? null) : null;
  const draft = canEdit ? await waitingDraft(db(), game.id) : null;
  const read = canEdit ? await latestRun(db(), game.id, 'read') : null;
  const canRead = canEdit && !draft && read?.run.status !== 'running';
  const left = monthLimitUsd() - (await monthSpend(db()));

  const pay =
    sale &&
    unpaid &&
    (payment?.session?.status === 'complete' ? (
      <PaymentOnItsWay />
    ) : (
      <PayForGame
        gameId={game.id}
        live={sale.live}
        closed={
          !hasPhotoChecks()
            ? 'Games can’t be made at the moment.'
            : !(await roomToSell(db(), sale.live))
              ? SOLD_OUT
              : null
        }
      />
    ));

  return (
    <div className="flex flex-col gap-6 py-6">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-lilac">{game.groupName}</p>
          <h1 className="text-3xl break-words">{game.title}</h1>
        </div>
        <GameStatus status={game.status} />
      </header>

      {game.status === 'hidden' && (
        <p className="gb-panel">
          This game is on hold while we look into something in it. Nothing in it can be changed.
        </p>
      )}
      {canEdit && blockers.length > 0 && <Checklist blockers={blockers} />}
      {canEdit && blockers.length === 0 && pay}
      {canEdit && blockers.length === 0 && !unpaid && (
        <MakeGame
          gameId={game.id}
          problem={latest?.run.status === 'failed' ? latest.run.error : null}
          room={left >= RUN_LIMIT_USD}
          hasKey={hasPhotoChecks()}
          guest={guest}
          paid={sale !== undefined}
          freeForNow={sales() ? null : priceText}
          mayTry={await mayTry('game')}
        />
      )}
      {game.status === 'generating' && <BeingMade step={latest?.step ?? null} />}
      {game.status === 'ready' && (
        <MadeGame
          gameId={game.id}
          storyTitle={storyTitle}
          mayRemake={!guest && (!sale || (await mayTry('game')))}
          onlyOnce={sale !== undefined}
        >
          {live?.ok && unpaid && !storyTitle && (
            <details>
              <Opener>Give it a story</Opener>
              {pay}
            </details>
          )}
          {live?.ok && !unpaid && (
            <MakeStory
              gameId={game.id}
              title={storyTitle}
              notes={await storyNotes(db(), game.id)}
              run={story && { status: story.run.status, step: story.step, error: story.run.error }}
              room={left >= STORY_LIMIT_USD}
              hasKey={hasPhotoChecks()}
              guest={guest}
              paid={sale !== undefined}
              mayTry={await mayTry('story')}
            />
          )}
        </MadeGame>
      )}

      {draft && (
        <ReviewDraft
          gameId={game.id}
          draftId={draft.id}
          draft={draft.draft as Draft}
          friends={friends}
        />
      )}
      {read?.run.status === 'running' && <BeingMade title="Reading your file" step={read.step} />}
      {canRead && (
        <AddContext
          action={readContextAction.bind(null, game.id)}
          friends={friends.map((f) => ({ id: f.id, name: f.displayName }))}
          problem={read?.run.status === 'failed' ? read.run.error : null}
          closed={
            !hasPhotoChecks()
              ? 'This version of the site is missing ANTHROPIC_API_KEY, so files can’t be read yet.'
              : unpaid
                ? 'Once your game is paid for, Claude can read a Word file or your WhatsApp chat and fill in more about everyone.'
                : !(await mayTry('read'))
                  ? 'You can add one file, and yours has been read. Fill in the rest below.'
                  : left < READ_LIMIT_USD
                    ? 'There isn’t room to read a file this month. The limit starts again on the 1st.'
                    : null
          }
          once={guest || sale !== undefined}
        />
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl">
          Friends{' '}
          <span className="text-lilac">
            {friends.length} of {CAST_MAX}
          </span>
        </h2>
        <p>
          A game needs {CAST_MIN} to {CAST_MAX} friends.
          {canEdit && ' Tap a friend to add their photos.'}
        </p>
        <ul className="flex flex-col gap-3">
          {friends.map((f) => (
            <li key={f.id} className="gb-panel">
              <details>
                <Opener>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{f.displayName}</span>
                    {canEdit && (
                      <span className="block text-base font-normal text-indigo underline">
                        {nextStep(
                          f,
                          photos.filter((p) => p.friendId === f.id),
                          missing.length === 0,
                        )}
                      </span>
                    )}
                  </span>
                  {canEdit && isReady(f, photos) && <FriendReady />}
                </Opener>
                {canEdit && (
                  <div className="mt-4 flex flex-col gap-6">
                    <FriendPhotos
                      gameId={game.id}
                      friend={f}
                      photos={photos.filter((p) => p.friendId === f.id)}
                      missing={missing}
                      reviewer={isReviewer(organiser)}
                    />
                    <Form
                      action={updateFriendAction.bind(null, game.id, f.id)}
                      submit="Save"
                      savedText="Saved"
                    >
                      <FriendFields friend={f} />
                    </Form>
                    <form action={removeFriendAction.bind(null, game.id, f.id)}>
                      <button type="submit" className="gb-quiet">
                        Remove {f.displayName}
                      </button>
                    </form>
                  </div>
                )}
              </details>
            </li>
          ))}
        </ul>
        {canEdit && friends.length < CAST_MAX && (
          <details className="gb-panel" open={blockers.length > 0 && !draft}>
            <Opener>Add a friend</Opener>
            <p className="mt-3 mb-4 text-slate">You’ll add their photos after this.</p>
            <Form
              action={addFriendAction.bind(null, game.id)}
              submit="Add friend"
              savedText="Added"
              resetOnSave
            >
              <FriendFields />
            </Form>
          </details>
        )}
      </section>

      {canEdit && (
        <details className="gb-panel">
          <Opener>Title, group and tone</Opener>
          <div className="mt-4">
            <Form action={updateGameAction.bind(null, game.id)} submit="Save" savedText="Saved">
              <GameFields game={game} />
            </Form>
          </div>
        </details>
      )}

      {isDeletable(game) && (
        <details className="gb-panel">
          <Opener>Delete this game</Opener>
          <p className="my-4">
            This removes the game and everything about your friends, photos included. It can’t be
            undone.{guest && !canEdit && ' You won’t be able to make another.'}
            {sale &&
              !unpaid &&
              ' You’ve paid for it, and what you paid doesn’t move to a new game.'}
          </p>
          <form action={deleteGameAction.bind(null, game.id)}>
            <button type="submit" className="gb-button gb-red">
              Delete for good
            </button>
          </form>
        </details>
      )}
    </div>
  );
}
