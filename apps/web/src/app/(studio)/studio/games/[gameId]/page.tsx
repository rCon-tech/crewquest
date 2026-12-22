import { db, gameWithFriends, isEditable } from '@crewquest/db';
import { CAST_MAX, CAST_MIN } from '@crewquest/pack-schema';
import { notFound } from 'next/navigation';
import { Form } from '@/components/studio/Form';
import { FriendFields, GameFields } from '@/components/studio/fields';
import { ConsentStatus, GameStatus } from '@/components/studio/Status';
import { requireOrganiser } from '@/lib/organiser';
import {
  addFriendAction,
  deleteGameAction,
  removeFriendAction,
  updateFriendAction,
  updateGameAction,
} from '@/lib/studio-actions';

const card = 'rounded-3xl border border-line bg-panel p-4';
const danger = 'rounded-full border border-coral px-4 py-2 text-sm font-bold text-coral';

export default async function GamePage({ params }: { params: Promise<{ gameId: string }> }) {
  const organiser = await requireOrganiser();
  const { gameId } = await params;
  const found = await gameWithFriends(db(), organiser.id, gameId);
  if (!found) notFound();
  const { game, friends } = found;
  const canEdit = isEditable(game);
  const missing = CAST_MIN - friends.length;

  return (
    <div className="flex flex-col gap-6 py-6">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-white/60">{game.groupName}</p>
          <h1 className="text-3xl font-black break-words">{game.title}</h1>
        </div>
        <GameStatus status={game.status} />
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-black">
          Friends{' '}
          <span className="font-normal text-white/60">
            {friends.length} of {CAST_MAX}
          </span>
        </h2>
        <p className="text-white/75">
          {missing > 0
            ? `Add at least ${missing} more. A game needs ${CAST_MIN} to ${CAST_MAX} friends.`
            : 'That’s enough for a game. Photos and approval links are the next part we’re building.'}
        </p>
        <ul className="flex flex-col gap-3">
          {friends.map((f) => (
            <li key={f.id} className={card}>
              <details>
                <summary className="flex cursor-pointer items-center justify-between gap-3">
                  <span className="truncate text-lg font-black">{f.displayName}</span>
                  <ConsentStatus status={f.consentStatus} />
                </summary>
                {canEdit && (
                  <div className="mt-4 flex flex-col gap-4">
                    <Form
                      action={updateFriendAction.bind(null, game.id, f.id)}
                      submit="Save"
                      savedText="Saved"
                    >
                      <FriendFields friend={f} />
                    </Form>
                    <form action={removeFriendAction.bind(null, game.id, f.id)}>
                      <button type="submit" className={danger}>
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
          <div className={card}>
            <h3 className="mb-3 text-lg font-black">Add a friend</h3>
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
        <details className={card}>
          <summary className="cursor-pointer text-lg font-black">Title, group and tone</summary>
          <div className="mt-4">
            <Form action={updateGameAction.bind(null, game.id)} submit="Save" savedText="Saved">
              <GameFields game={game} />
            </Form>
          </div>
        </details>
      )}

      <details className={card}>
        <summary className="cursor-pointer text-lg font-black">Delete this game</summary>
        <p className="my-3 text-white/75">
          This removes the game and everything you’ve written about your friends. It can’t be
          undone.
        </p>
        <form action={deleteGameAction.bind(null, game.id)}>
          <button type="submit" className={danger}>
            Delete for good
          </button>
        </form>
      </details>
    </div>
  );
}
