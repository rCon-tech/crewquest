'use server';

import { approveByFriend, db, editByFriend, friendPhotos, refuseByFriend } from '@crewquest/db';
import { revalidatePath } from 'next/cache';
import { findInvited } from './friend-link';
import { deletePhotos } from './photos';
import type { FormState } from './studio-actions';
import { readFriend } from './studio-input';

/** What a friend can do from their private link. Each action finds them by its token first. */

const GONE = 'This can’t be changed right now. Refresh the page to see where things are.';

export async function approveAction(
  token: string,
  version: string,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  if (!(await findInvited(token))) return { error: GONE };
  if (form.get('adult') !== 'on' || form.get('me') !== 'on') {
    return { error: 'Tick both boxes to say yes.' };
  }
  const done = await approveByFriend(db(), token, version);
  revalidatePath(`/friend/${token}`);
  return done
    ? { saved: Date.now() }
    : { error: 'Something changed since you opened this page. Have another look, then say yes.' };
}

export async function editSelfAction(
  token: string,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const invited = await findInvited(token);
  if (!invited) return { error: GONE };
  const input = readFriend(form);
  if (!input.ok) return { error: input.error };
  if (!(await editByFriend(db(), token, input.value))) return { error: GONE };
  if (input.value.drawnOnly) await deletePhotos(await friendPhotos(db(), invited.friend.id));
  revalidatePath(`/friend/${token}`);
  return { saved: Date.now() };
}

export async function removeOwnPhotoAction(token: string, photoId: string): Promise<void> {
  const invited = await findInvited(token);
  if (invited) {
    const photos = await friendPhotos(db(), invited.friend.id);
    await deletePhotos(photos.filter((p) => p.id === photoId));
  }
  revalidatePath(`/friend/${token}`);
}

/** Says no, or takes back a yes. Can be repeated if deleting the photos failed the first time. */
export async function refuseAction(token: string): Promise<void> {
  const invited = await findInvited(token);
  if (invited) {
    await refuseByFriend(db(), token);
    await deletePhotos(await friendPhotos(db(), invited.friend.id));
  }
  revalidatePath(`/friend/${token}`);
}
