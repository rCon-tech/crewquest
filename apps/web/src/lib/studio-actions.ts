'use server';

import {
  addFriend,
  confirmAdult,
  createGame,
  db,
  decidePhoto,
  deleteDraft,
  deleteGame,
  flaggedPhoto,
  gamePhotos,
  gameWithFriends,
  generationBlockers,
  isDeletable,
  isEditable,
  isQuarantined,
  mayCreateGame,
  ownPhoto,
  removeFriend,
  reopenGame,
  saveStoryNotes,
  startReadRun,
  startRun,
  startStoryRun,
  updateFriend,
  updateGame,
  usePhotoCheck,
  waitingDraft,
  whyNotPaidGo,
  type FriendInput,
  type StartRunResult,
} from '@crewquest/db';
import { CAST_MAX } from '@crewquest/pack-schema';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { monthLimitUsd, READ_LIMIT_USD, RUN_LIMIT_USD, STORY_LIMIT_USD } from './make/cost';
import { readContext, type Draft, type Source } from './make/read';
import { makeGame } from './make/run';
import { makeStory } from './make/story';
import { siteUrl } from './invitations';
import { isReviewer, requireOrganiser, requireReviewer, signedInOrganiser } from './organiser';
import { cancelCheckout, checkoutFor, roomToSell, saleFor, sales, SOLD_OUT } from './payments';
import { hasPhotoChecks } from './photo-check';
import { deleteSprites } from './photo-store';
import { deletePhotos, deleteRejectedFile, photosReady, recheckPhoto, takePhoto } from './photos';
import { partOf, readFriend, readGame, readStoryNotes, sourceSchema } from './studio-input';

/**
 * The studio's server actions. Anyone can post to an action, so each one identifies the
 * organiser first, and the database functions only match that organiser's own rows.
 */

/** `saved` changes on every success, so a form can tell two saves apart. */
export type FormState = { error?: string; saved?: number };

const LOCKED = 'This game can’t be changed right now. Refresh the page to see where it’s up to.';

/** Why a go didn't start, for whichever thing it was. */
const notStarted = (
  why: Exclude<StartRunResult, { ok: true }>['why'],
  words: { noRoom: string; locked: string },
): FormState => ({
  error: {
    monthly_limit: `There isn’t room for ${words.noRoom} this month. The limit starts again on the 1st.`,
    not_editable: words.locked,
    used_up: 'You’ve used up your goes at this. Ask whoever invited you if you need another.',
    unpaid: 'This game hasn’t been paid for yet. Refresh the page to pay for it.',
  }[why],
});

function saved(gameId: string): FormState {
  revalidatePath(`/studio/games/${gameId}`);
  return { saved: Date.now() };
}

export async function confirmAdultAction(_prev: FormState, form: FormData): Promise<FormState> {
  const organiser = await signedInOrganiser();
  if (form.get('adult') !== 'on') return { error: 'Tick the box to carry on.' };
  await confirmAdult(db(), organiser.id);
  // They're new, so they have no games to look at yet.
  redirect('/studio/new');
}

export async function createGameAction(_prev: FormState, form: FormData): Promise<FormState> {
  const organiser = await requireOrganiser();
  const input = readGame(form);
  if (!input.ok) return { error: input.error };
  if (!(await mayCreateGame(db(), organiser.id))) {
    return { error: 'Your invite was for one game, and you’ve already started it.' };
  }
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
  const found = await gameWithFriends(db(), organiser.id, gameId);
  if (!found || !isDeletable(found.game)) redirect(`/studio/games/${gameId}`);
  const photos = await gamePhotos(db(), organiser.id, gameId);
  // A quarantined photo has frozen the game, so there's nothing here to delete.
  if (photos.some(isQuarantined)) redirect(`/studio/games/${gameId}`);
  const selling = sales();
  if (selling) {
    // If Stripe can't be reached, the checkout still runs out by itself within a day.
    await cancelCheckout(db(), gameId, selling.live).catch((error: unknown) =>
      console.error('Couldn’t shut a checkout', gameId, error),
    );
  }
  await deletePhotos(photos);
  await deleteSprites(gameId);
  await deleteGame(db(), organiser.id, gameId);
  redirect('/studio');
}

/** Sends the organiser to Stripe to pay for a game that's ready to make. */
export async function payAction(gameId: string): Promise<FormState> {
  const organiser = await requireOrganiser();
  const sale = saleFor(organiser, isReviewer(organiser));
  if (!sale) return saved(gameId);
  const found = await gameWithFriends(db(), organiser.id, gameId);
  if (!found) return { error: LOCKED };
  // Nobody pays for something we can't make.
  if (!hasPhotoChecks()) return { error: 'Games can’t be made at the moment.' };
  if (found.game.status !== 'ready') {
    const blocked = (await generationBlockers(db(), gameId)).length > 0;
    if (!isEditable(found.game) || blocked) return { error: LOCKED };
  }
  if (!(await roomToSell(db(), sale.live))) return { error: SOLD_OUT };
  let result;
  try {
    result = await checkoutFor(db(), found.game, sale.live, await siteUrl());
  } catch (error) {
    console.error('Checkout failed', gameId, error);
    return { error: 'The checkout didn’t open, and you haven’t been charged. Please try again.' };
  }
  if ('url' in result) redirect(result.url);
  return saved(gameId);
}

/** Starts making the game and answers at once. The page shows how it's getting on. */
export async function makeGameAction(gameId: string): Promise<FormState> {
  const startedAt = Date.now();
  const organiser = await requireOrganiser();
  if (!hasPhotoChecks()) return { error: 'The site is missing ANTHROPIC_API_KEY.' };
  if (!(await gameWithFriends(db(), organiser.id, gameId))) return { error: LOCKED };
  if ((await generationBlockers(db(), gameId)).length > 0) return { error: LOCKED };
  const run = await startRun(db(), organiser.id, gameId, {
    runUsd: RUN_LIMIT_USD,
    monthUsd: monthLimitUsd(),
    sale: saleFor(organiser, isReviewer(organiser)),
  });
  if (!run.ok) return notStarted(run.why, { noRoom: 'another game', locked: LOCKED });
  after(() => makeGame(db(), organiser.id, gameId, run.runId, startedAt));
  return saved(gameId);
}

/** Starts writing a live game's story. Nothing about the game changes until the story is ready. */
export async function makeStoryAction(
  gameId: string,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const startedAt = Date.now();
  const organiser = await requireOrganiser();
  if (!hasPhotoChecks()) return { error: 'The site is missing ANTHROPIC_API_KEY.' };
  const notes = readStoryNotes(form);
  if (!notes.ok) return { error: notes.error };
  const found = await gameWithFriends(db(), organiser.id, gameId);
  if (found?.game.status !== 'ready') return { error: LOCKED };
  await saveStoryNotes(db(), gameId, notes.value);
  const run = await startStoryRun(db(), organiser.id, gameId, {
    runUsd: STORY_LIMIT_USD,
    monthUsd: monthLimitUsd(),
    sale: saleFor(organiser, isReviewer(organiser)),
  });
  if (!run.ok)
    return notStarted(run.why, {
      noRoom: 'a story',
      locked: 'A story is already being written for this game. Refresh the page to see it.',
    });
  after(() => makeStory(db(), organiser.id, gameId, run.runId, startedAt));
  return saved(gameId);
}

/** Starts reading what's in a file about the group. The file never gets here, only its words, and they aren't saved. */
export async function readContextAction(gameId: string, input: Source): Promise<FormState> {
  const startedAt = Date.now();
  const organiser = await requireOrganiser();
  if (!hasPhotoChecks()) return { error: 'The site is missing ANTHROPIC_API_KEY.' };
  const source = sourceSchema.safeParse(input);
  if (!source.success) return { error: 'That didn’t work. Please add the file again.' };
  if (!(await gameWithFriends(db(), organiser.id, gameId))) return { error: LOCKED };
  if (await waitingDraft(db(), gameId)) {
    return { error: 'Look through what Claude found last time first. Refresh the page to see it.' };
  }
  const run = await startReadRun(db(), organiser.id, gameId, {
    runUsd: READ_LIMIT_USD,
    monthUsd: monthLimitUsd(),
    sale: saleFor(organiser, isReviewer(organiser)),
  });
  if (!run.ok) return notStarted(run.why, { noRoom: 'this', locked: LOCKED });
  after(() => readContext(db(), organiser.id, gameId, run.runId, source.data, startedAt));
  return saved(gameId);
}

/** Puts what Claude found into the game, as the organiser left it. */
export async function saveDraftAction(
  gameId: string,
  draftId: string,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const organiser = await requireOrganiser();
  const found = await gameWithFriends(db(), organiser.id, gameId);
  if (!found || !isEditable(found.game)) return { error: LOCKED };
  const waiting = await waitingDraft(db(), gameId);
  if (waiting?.id !== draftId) return { error: LOCKED };
  const draft = waiting.draft as Draft;

  // Everything is checked before anything is saved.
  const changes: { friendId: string | null; input: FriendInput }[] = [];
  for (const [i, { friendId, displayName }] of draft.friends.entries()) {
    const part = partOf(form, `friend${i}.`);
    if (part.get('use') !== 'on') continue;
    const now = found.friends.find((f) => f.id === friendId);
    // Removed from the game since.
    if (friendId && !now) continue;
    if (now?.drawnOnly) part.set('drawnOnly', 'on');
    const input = readFriend(part);
    if (!input.ok) return { error: `${displayName}: ${input.error}` };
    changes.push({ friendId, input: input.value });
  }
  const story = readStoryNotes(partOf(form, 'story.'));
  if (!story.ok) return { error: story.error };
  const total = found.friends.length + changes.filter((c) => !c.friendId).length;
  if (total > CAST_MAX) {
    return {
      error: `A game holds up to ${CAST_MAX} friends and that makes ${total}. Untick some of the new ones.`,
    };
  }

  // Goes first, so that a second tap can't add everyone twice.
  if (!(await deleteDraft(db(), gameId, draftId))) return { error: LOCKED };
  for (const { friendId, input } of changes) {
    if (friendId) await updateFriend(db(), organiser.id, gameId, friendId, input);
    else await addFriend(db(), organiser.id, gameId, input);
  }
  await saveStoryNotes(db(), gameId, story.value);
  return saved(gameId);
}

export async function dropDraftAction(gameId: string, draftId: string): Promise<void> {
  const organiser = await requireOrganiser();
  if (await gameWithFriends(db(), organiser.id, gameId)) {
    await deleteDraft(db(), gameId, draftId);
  }
  revalidatePath(`/studio/games/${gameId}`);
}

/** Takes a finished game offline so it can be changed and made again. */
export async function reopenGameAction(gameId: string): Promise<void> {
  const organiser = await requireOrganiser();
  // Making it again would be a second game, so for a guest there'd be no way back.
  if (organiser.guestId) return;
  // Nor for someone who has had every go they paid for.
  const sale = saleFor(organiser, isReviewer(organiser));
  if (sale && (await whyNotPaidGo(db(), gameId, 'game', sale.live)) === 'used_up') return;
  if (await reopenGame(db(), organiser.id, gameId)) await deleteSprites(gameId);
  revalidatePath(`/studio/games/${gameId}`);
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
  if (!done) return { error: LOCKED };
  if (input.value.drawnOnly) {
    const photos = await gamePhotos(db(), organiser.id, gameId);
    await deletePhotos(photos.filter((p) => p.friendId === friendId));
  }
  return saved(gameId);
}

export async function removeFriendAction(gameId: string, friendId: string): Promise<void> {
  const organiser = await requireOrganiser();
  const found = await gameWithFriends(db(), organiser.id, gameId);
  if (found && isEditable(found.game)) {
    const photos = await gamePhotos(db(), organiser.id, gameId);
    await deletePhotos(photos.filter((p) => p.friendId === friendId));
    await removeFriend(db(), organiser.id, gameId, friendId);
  }
  revalidatePath(`/studio/games/${gameId}`);
}

export async function uploadPhotoAction(
  gameId: string,
  friendId: string,
  form: FormData,
): Promise<FormState> {
  const organiser = await requireOrganiser();
  if (!photosReady()) return { error: 'Photo uploads aren’t switched on yet.' };
  const file = form.get('photo');
  if (!(file instanceof File) || file.size === 0) return { error: 'Pick a photo first.' };
  const upload = Buffer.from(await file.arrayBuffer());
  const error = await takePhoto(organiser.id, gameId, friendId, upload);
  return error ? { error } : saved(gameId);
}

export async function recheckPhotoAction(gameId: string, photoId: string): Promise<void> {
  const organiser = await requireOrganiser();
  const photo = await ownPhoto(db(), organiser.id, photoId, { editable: true });
  if (photo && photosReady() && (await usePhotoCheck(db(), organiser.id)))
    await recheckPhoto(photo);
  revalidatePath(`/studio/games/${gameId}`);
}

export async function removePhotoAction(gameId: string, photoId: string): Promise<void> {
  const organiser = await requireOrganiser();
  const photo = await ownPhoto(db(), organiser.id, photoId, { editable: true });
  if (photo) await deletePhotos([photo]);
  revalidatePath(`/studio/games/${gameId}`);
}

export async function decidePhotoAction(photoId: string, approve: boolean): Promise<void> {
  const reviewer = await requireReviewer();
  const photo = await flaggedPhoto(db(), photoId);
  if (photo && (await decidePhoto(db(), reviewer.id, photoId, approve)) && !approve) {
    await deleteRejectedFile(photo);
  }
  revalidatePath('/studio/review');
}
