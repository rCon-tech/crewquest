import { Form } from '@/components/studio/Form';
import { GameFields } from '@/components/studio/fields';
import { requireOrganiser } from '@/lib/organiser';
import { createGameAction } from '@/lib/studio-actions';

export default async function NewGamePage() {
  await requireOrganiser();
  return (
    <>
      <h1 className="my-6 text-3xl font-black">New game</h1>
      <Form action={createGameAction} submit="Create game">
        <GameFields />
      </Form>
    </>
  );
}
