import { redirect } from 'next/navigation';
import { Form } from '@/components/studio/Form';
import { signedInOrganiser } from '@/lib/organiser';
import { confirmAdultAction } from '@/lib/studio-actions';

export default async function WelcomePage() {
  const organiser = await signedInOrganiser();
  if (organiser.adultConfirmedAt) redirect('/studio');
  return (
    <div className="mx-auto my-10 flex max-w-md flex-col gap-5">
      <h1 className="text-3xl font-black">Before you start</h1>
      <p className="text-white/75">
        You’re about to put real people in a game. Everyone in it must be 18 or over, and each
        friend has to approve their own part before the game gets made.
      </p>
      <Form action={confirmAdultAction} submit="Carry on">
        <label className="flex items-start gap-2">
          <input type="checkbox" name="adult" required className="mt-1 size-4 accent-glow" />
          <span>I’m 18 or over, and so is everyone I’ll add.</span>
        </label>
      </Form>
    </div>
  );
}
