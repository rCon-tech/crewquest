import { db, mayCreateGame } from '@crewquest/db';
import { redirect } from 'next/navigation';
import { Form } from '@/components/studio/Form';
import { GameFields } from '@/components/studio/fields';
import { requireOrganiser } from '@/lib/organiser';
import { createGameAction } from '@/lib/studio-actions';

export default async function NewGamePage() {
  const organiser = await requireOrganiser('/studio/new');
  if (!(await mayCreateGame(db(), organiser.id))) redirect('/studio');
  return (
    <>
      <h1 className="my-6 text-3xl">New game</h1>
      <div className="gb-panel">
        {organiser.guestId && (
          <p className="mb-4">Your invite is for one game, with a story to go with it.</p>
        )}
        <Form action={createGameAction} submit="Create game">
          <GameFields />
        </Form>
      </div>
    </>
  );
}
