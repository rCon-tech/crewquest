import { db, gamePhotos, gameWithFriends, generationBlockers, isEditable } from '@crewquest/db';
import { CAST_MAX, CAST_MIN } from '@crewquest/pack-schema';
import { notFound } from 'next/navigation';
import { Checklist } from '@/components/studio/Checklist';
import { Form } from '@/components/studio/Form';
import { FriendLink } from '@/components/studio/FriendLink';
import { FriendPhotos } from '@/components/studio/FriendPhotos';
import { Opener } from '@/components/studio/Opener';
import { FriendFields, GameFields } from '@/components/studio/fields';
import { nextStep } from '@/lib/next-step';
import { ConsentStatus, GameStatus } from '@/components/studio/Status';
import { requireOrganiser } from '@/lib/organiser';
import { missingPhotoSettings } from '@/lib/photos';
import {
  addFriendAction,
  deleteGameAction,
  makeLinkAction,
  removeFriendAction,
  updateFriendAction,
  updateGameAction,
} from '@/lib/studio-actions';

// Uploading a photo waits for its check. Two tries fit (src/lib/photo-check.ts).
export const maxDuration = 60;

export default async function GamePage({ params }: { params: Promise<{ gameId: string }> }) {
  const organiser = await requireOrganiser();
  const { gameId } = await params;
  const found = await gameWithFriends(db(), organiser.id, gameId);
  if (!found) notFound();
  const { game, friends } = found;
  const canEdit = isEditable(game);
  const photos = await gamePhotos(db(), organiser.id, gameId);
  const missing = missingPhotoSettings();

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
      {canEdit && <Checklist blockers={await generationBlockers(db(), game.id)} />}

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl">
          Friends{' '}
          <span className="text-lilac">
            {friends.length} of {CAST_MAX}
          </span>
        </h2>
        <p>
          A game needs {CAST_MIN} to {CAST_MAX} friends. Tap a friend to add their photos and get
          the link where they say yes or no.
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
                  <ConsentStatus status={f.consentStatus} />
                </Opener>
                {canEdit && (
                  <div className="mt-4 flex flex-col gap-6">
                    {f.consentStatus === 'declined' || f.consentStatus === 'withdrawn' ? (
                      <p>
                        {f.displayName} doesn’t want to be in the game, so we’ve deleted what you
                        added about them. Remove them to carry on without them.
                      </p>
                    ) : (
                      <>
                        <FriendPhotos
                          gameId={game.id}
                          friend={f}
                          photos={photos.filter((p) => p.friendId === f.id)}
                          missing={missing}
                        />
                        {f.consentStatus === 'pending' ? (
                          <FriendLink
                            action={makeLinkAction.bind(null, game.id, f.id)}
                            friendName={f.displayName}
                            groupName={game.groupName}
                          />
                        ) : (
                          <p>
                            {f.displayName} said yes. If you change anything below or add a photo,
                            they’ll need to open their link and say yes again.
                          </p>
                        )}
                        <Form
                          action={updateFriendAction.bind(null, game.id, f.id)}
                          submit="Save"
                          savedText="Saved"
                        >
                          <FriendFields friend={f} />
                        </Form>
                      </>
                    )}
                    <form action={removeFriendAction.bind(null, game.id, f.id)}>
                      <button type="submit" className="gb-button gb-red">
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
          <div className="gb-panel">
            <h3 className="text-xl">Add a friend</h3>
            <p className="mb-4 text-slate">You’ll add their photos after this.</p>
            <Form
              action={addFriendAction.bind(null, game.id)}
              submit="Add friend"
              savedText="Added"
              resetOnSave
            >
              <FriendFields />
            </Form>
          </div>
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

      {game.status !== 'hidden' && (
        <details className="gb-panel">
          <Opener>Delete this game</Opener>
          <p className="my-4">
            This removes the game and everything about your friends, photos included. It can’t be
            undone.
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
