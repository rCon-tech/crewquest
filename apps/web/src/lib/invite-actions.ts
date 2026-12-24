'use server';

import {
  askToJoin,
  createInviteLink,
  db,
  invitationFailed,
  invitationSent,
  switchInviteLink,
  type AskResult,
} from '@crewquest/db';
import { revalidatePath } from 'next/cache';
import { sendInvitation } from './invitations';
import { requireReviewer } from './organiser';
import type { FormState } from './studio-actions';
import { studioReady } from './studio-config';
import { readEmail, readInvite } from './studio-input';

const NOT_NOW: Record<Exclude<AskResult, { ok: true }>['why'], string> = {
  closed: 'This link has been switched off. Ask whoever sent it for a new one.',
  full: 'All the places on this link are taken. Ask whoever sent it for a new one.',
  joined: 'You’ve already joined with that email. Tap Sign in below.',
  too_many: 'We’ve emailed you a few times now. Look in your junk folder for it.',
  waiting: 'We’ve just emailed you. Give it a minute, then look in your junk folder.',
};

/** Takes a place on an invite link and emails the invitation. Anyone with the link can do this. */
export async function joinAction(
  linkId: string,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  if (!studioReady()) return { error: NOT_NOW.closed };
  const email = readEmail(form);
  if (!email.ok) return { error: email.error };
  const asked = await askToJoin(db(), linkId, email.value);
  if (!asked.ok) return { error: NOT_NOW[asked.why] };
  const { guest, isNew } = asked;
  try {
    const sent = await sendInvitation(guest);
    if (sent.ok) {
      await invitationSent(db(), guest.id, sent.invitationId);
      return { saved: Date.now() };
    }
    await invitationFailed(db(), guest, isNew);
    return {
      error:
        sent.why === 'has_account'
          ? 'That email already has an account. Tap Sign in below.'
          : 'That email has already had an invite. Look for it in your inbox and junk folder.',
    };
  } catch (error) {
    console.error('Sending an invitation failed', guest.id, error);
    await invitationFailed(db(), guest, isNew);
    return { error: 'We couldn’t send that email. Check the address and try again.' };
  }
}

export async function createInviteAction(_prev: FormState, form: FormData): Promise<FormState> {
  await requireReviewer();
  const input = readInvite(form);
  if (!input.ok) return { error: input.error };
  await createInviteLink(db(), input.value);
  revalidatePath('/studio/invites');
  return { saved: Date.now() };
}

export async function switchInviteAction(linkId: string, on: boolean): Promise<void> {
  await requireReviewer();
  await switchInviteLink(db(), linkId, on);
  revalidatePath('/studio/invites');
}
