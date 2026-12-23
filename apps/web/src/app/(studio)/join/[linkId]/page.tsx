import { auth } from '@clerk/nextjs/server';
import { db, findInviteLink, findOrganiser } from '@crewquest/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Handheld } from '@/components/Handheld';
import { Form } from '@/components/studio/Form';
import { Field } from '@/components/studio/fields';
import { joinAction } from '@/lib/invite-actions';
import { studioReady } from '@/lib/studio-config';

const title = 'You’re invited to make a CrewQuest game';
const description = 'Turn your friends into the characters of their own game.';

// What WhatsApp shows under the link.
export const metadata: Metadata = { title, description, openGraph: { title, description } };

/** Where an invite link goes. Opening it uses nothing up: a place is taken when an email is sent. */
export default async function JoinPage({ params }: { params: Promise<{ linkId: string }> }) {
  // The layout says the studio isn't open.
  if (!studioReady()) return null;
  const { linkId } = await params;
  const { userId } = await auth();
  if (userId && (await findOrganiser(db(), userId))) {
    return (
      <Handheld>
        <section className="gb-panel flex flex-col gap-3">
          <h2 className="text-2xl">You’re already in</h2>
          <Link href="/studio" className="gb-button gb-green self-start">
            Your games
          </Link>
        </section>
      </Handheld>
    );
  }
  const link = await findInviteLink(db(), linkId);
  if (!link || link.switchedOffAt) {
    return (
      <Handheld>
        <section className="gb-panel flex flex-col gap-3">
          <h2 className="text-2xl">This link isn’t working</h2>
          <p>It’s been switched off or it’s incomplete. Ask whoever sent it for a new one.</p>
        </section>
      </Handheld>
    );
  }
  return (
    <Handheld>
      <section className="gb-panel flex flex-col gap-4">
        <h2 className="text-2xl">You’re invited</h2>
        <p>
          Make a game starring your own friends: battles, and a story written just for your group.
          You’ll need 4 to 12 friends, all 18 or over and happy to be in it.
        </p>
        {link.taken >= link.maxPeople && (
          <p>
            All the places on this link are taken. If one of them is yours, type the same email to
            be sent your invite again.
          </p>
        )}
        <Form
          action={joinAction.bind(null, link.id)}
          submit="Email me my invite"
          pendingText="Sending…"
          savedText="Sent! Open the email and tap the button in it to sign up."
        >
          <Field label="Your email">
            <input name="email" type="email" required autoComplete="email" className="gb-input" />
          </Field>
        </Form>
        <p>
          Joined already?{' '}
          <Link href="/sign-in" className="underline">
            Sign in
          </Link>
        </p>
      </section>
    </Handheld>
  );
}
