'use server';

import {
  addFriend,
  confirmAdult,
  createGame,
  db,
  deleteGame,
  removeFriend,
  updateFriend,
  updateGame,
} from '@crewquest/db';
import { CAST_MAX } from '@crewquest/pack-schema';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireOrganiser, signedInOrganiser } from './organiser';
import { readFriend, readGame } from './studio-input';

/**
 * The studio's server actions. Anyone can post to an action, so each one identifies the
 * organiser first, and the database functions only match that organiser's own rows.
 */

/** `saved` changes on every success, so a form can tell two saves apart. */
export type FormState = { error?: string; saved?: number };

const LOCKED = 'This game can’t be changed right now. Refresh the page to see where it’s up to.';

function saved(gameId: string): FormState {
  revalidatePath(`/studio/games/${gameId}`);
  return { saved: Date.now() };
}

export async function confirmAdultAction(_prev: FormState, form: FormData): Promise<FormState> {
  const organiser = await signedInOrganiser();
  if (form.get('adult') !== 'on') return { error: 'Tick the box to carry on.' };
  await confirmAdult(db(), organiser.id);
  redirect('/studio');
}

export async function createGameAction(_prev: FormState, form: FormData): Promise<FormState> {
  const organiser = await requireOrganiser();
  const input = readGame(form);
  if (!input.ok) return { error: input.error };
  const id = await createGame(db(), organiser.id, input.value);
  redirect(`/studio/games/${id}`);
}

export async function updateGameAction(
  gameId: string,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const organiser = await requireOrganiser();
  const input = readGame(form);
  if (!input.ok) return { error: input.error };
  const done = await updateGame(db(), organiser.id, gameId, input.value);
  return done ? saved(gameId) : { error: LOCKED };
}

export async function deleteGameAction(gameId: string): Promise<void> {
  const organiser = await requireOrganiser();
  await deleteGame(db(), organiser.id, gameId);
  redirect('/studio');
}

export async function addFriendAction(
  gameId: string,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const organiser = await requireOrganiser();
  const input = readFriend(form);
  if (!input.ok) return { error: input.error };
  const result = await addFriend(db(), organiser.id, gameId, input.value);
  if (result === 'full') return { error: `A game holds up to ${CAST_MAX} friends.` };
  return result === 'added' ? saved(gameId) : { error: LOCKED };
}

export async function updateFriendAction(
  gameId: string,
  friendId: string,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const organiser = await requireOrganiser();
  const input = readFriend(form);
  if (!input.ok) return { error: input.error };
  const done = await updateFriend(db(), organiser.id, gameId, friendId, input.value);
  return done ? saved(gameId) : { error: LOCKED };
}

export async function removeFriendAction(gameId: string, friendId: string): Promise<void> {
  const organiser = await requireOrganiser();
  await removeFriend(db(), organiser.id, gameId, friendId);
  revalidatePath(`/studio/games/${gameId}`);
}
