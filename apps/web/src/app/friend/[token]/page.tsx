import { db, friendPhotos, isEditable, isQuarantined, shownVersion } from '@crewquest/db';
import type { Metadata } from 'next';
import { HomeLink } from '@/components/Handheld';
import { Form } from '@/components/studio/Form';
import { Opener } from '@/components/studio/Opener';
import { FriendFields } from '@/components/studio/fields';
import {
  approveAction,
  editSelfAction,
  refuseAction,
  removeOwnPhotoAction,
} from '@/lib/friend-actions';
import { findInvited } from '@/lib/friend-link';
import { PROMPTS, TONES } from '@/lib/studio-input';

// Always rendered per request: this page is private and must never be stored.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'CrewQuest: your part',
  // The link is the friend's key, so it's never passed on to another site.
  referrer: 'no-referrer',
};

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="flex flex-col gap-6 px-5 pt-8 pb-10">
      <HomeLink />
      <div className="gb-panel flex flex-col gap-3">
        <h1 className="text-2xl">{title}</h1>
        {children}
      </div>
    </main>
  );
}

export default async function FriendPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invited = await findInvited(token);
  if (!invited) {
    return (
      <Message title="This link doesn’t work">
        <p>It may have been replaced by a newer one. Ask whoever sent it for a new link.</p>
      </Message>
    );
  }

  const { friend, game } = invited;
  const photos = await friendPhotos(db(), friend.id);

  if (friend.consentStatus === 'declined' || friend.consentStatus === 'withdrawn') {
    const left = photos.some((p) => !isQuarantined(p));
    return (
      <Message title="You’re not in the game">
        {left ? (
          <>
            <p>We’ve recorded your no, but some photos are still being deleted.</p>
            <form action={refuseAction.bind(null, token)}>
              <button type="submit" className="gb-button gb-red">
                Finish deleting
              </button>
            </form>
          </>
        ) : (
          <p>
            What was written about you and the photos of you have been deleted. If you change your
            mind, ask {game.groupName} to add you again.
          </p>
        )}
      </Message>
    );
  }

  const approved = friend.consentStatus === 'approved';
  const canChange = isEditable(game);
  const ready = photos.filter((p) => p.check === 'passed');
  const waiting = photos.length > ready.length;
  const enough = friend.drawnOnly || photos.length > 0;
  const tone = TONES.find((t) => t.id === game.tone)!;
  const answers = PROMPTS.filter((p) => friend.profile[p.id]);

  return (
    <main className="flex flex-col gap-6 px-5 pt-8 pb-10">
      <HomeLink />
      <header>
        <p className="text-lilac">{game.groupName}</p>
        <h1 className="text-3xl break-words">
          {approved ? `You’re in, ${friend.displayName}` : `Hi ${friend.displayName}`}
        </h1>
      </header>
      <p>
        {approved
          ? 'You’ve said yes to what’s below. If anything changes, we’ll need you to say yes again. Keep this link: you can use it to leave at any time.'
          : `Your friends want to put you in a video game called “${game.title}”. Nothing gets made unless you say yes. This is everything it would use about you.`}
      </p>

      <section className="gb-panel flex flex-col gap-4">
        <h2 className="text-xl">Your part</h2>
        <dl className="flex flex-col gap-3">
          <div>
            <dt className="text-slate">Name</dt>
            <dd className="break-words">{friend.displayName}</dd>
          </div>
          {answers.map((p) => (
            <div key={p.id}>
              <dt className="text-slate">{p.you}</dt>
              <dd className="break-words whitespace-pre-line">{friend.profile[p.id]}</dd>
            </div>
          ))}
          <div>
            <dt className="text-slate">Off limits</dt>
            <dd className="break-words whitespace-pre-line">
              {friend.offLimits.join('\n') || 'Nothing yet. You can add things below.'}
            </dd>
          </div>
          <div>
            <dt className="text-slate">Tone of the jokes</dt>
            <dd>
              {tone.label}. {tone.hint}
            </dd>
          </div>
          <div>
            <dt className="text-slate">How you’ll look</dt>
            <dd>
              {friend.drawnOnly
                ? 'Drawn from the description, with no photo.'
                : 'A cartoon character based on your photos.'}
            </dd>
          </div>
        </dl>
        {ready.length > 0 && (
          <ul className="flex flex-col gap-4">
            {ready.map((p) => (
              <li key={p.id} className="flex items-end gap-3">
                <img
                  src={`/friend/${token}/photos/${p.id}`}
                  alt="You"
                  className="gb-frame max-h-60 min-w-0 flex-1 object-contain"
                />
                <form action={removeOwnPhotoAction.bind(null, token, p.id)}>
                  <button type="submit" className="gb-button gb-red">
                    Delete
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      {!approved && canChange && (
        <section className="gb-panel">
          {enough && !waiting ? (
            <Form
              action={approveAction.bind(null, token, shownVersion(friend))}
              submit="Yes, put me in"
            >
              <label className="flex items-start gap-3">
                <input type="checkbox" name="me" required className="gb-check" />
                <span>I’m the person described here, and I’m happy for the game to use this.</span>
              </label>
              <label className="flex items-start gap-3">
                <input type="checkbox" name="adult" required className="gb-check" />
                <span>I’m 18 or over.</span>
              </label>
            </Form>
          ) : (
            <p>
              {waiting
                ? 'You can’t say yes yet, because a photo of you is still being checked or needs replacing. Come back to this link later.'
                : 'You can’t say yes yet, because there’s no photo of you. Your friends can add one, or you can choose to be drawn instead, below.'}
            </p>
          )}
        </section>
      )}

      {canChange && (
        <details className="gb-panel">
          <Opener>Change something</Opener>
          <div className="mt-4">
            <Form action={editSelfAction.bind(null, token)} submit="Save" savedText="Saved">
              <FriendFields friend={friend} own />
            </Form>
          </div>
        </details>
      )}

      <details className="gb-panel">
        <Opener>{approved ? 'Leave the game' : 'Say no'}</Opener>
        <p className="my-4">
          We’ll delete your photos and everything written about you, and you won’t be in the game.
          Your friends will see that you said no. Only being added again undoes it.
        </p>
        <form action={refuseAction.bind(null, token)}>
          <button type="submit" className="gb-button gb-red">
            {approved ? 'Take me out' : 'No, leave me out'}
          </button>
        </form>
      </details>

      <p className="text-lilac">
        Photos are stored privately and checked automatically by Claude, an AI made by Anthropic. If
        a check isn’t sure, a person at CrewQuest looks too. We never use face recognition.
      </p>
    </main>
  );
}
