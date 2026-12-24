import { db, mayCreateGame } from '@crewquest/db';
import { redirect } from 'next/navigation';
import { Form } from '@/components/studio/Form';
import { GameFields } from '@/components/studio/fields';
import { isReviewer, requireOrganiser } from '@/lib/organiser';
import { priceText, saleFor } from '@/lib/payments';
import { createGameAction } from '@/lib/studio-actions';

export default async function NewGamePage() {
  const organiser = await requireOrganiser('/studio/new');
  if (!(await mayCreateGame(db(), organiser.id))) redirect('/studio');
  const sale = saleFor(organiser, isReviewer(organiser));
  return (
    <>
      <h1 className="my-6 text-3xl">New game</h1>
      <div className="gb-panel">
        {organiser.guestId && (
          <p className="mb-4">Your invite is for one game, with a story to go with it.</p>
        )}
        {sale && (
          <p className="mb-4">
            Setting it up is free. It’s {priceText} to make the game once you’re happy with it, and
            your friends play for free.
          </p>
        )}
        <Form action={createGameAction} submit="Create game">
          <GameFields />
        </Form>
      </div>
    </>
  );
}
