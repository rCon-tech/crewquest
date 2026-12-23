import { clerkClient } from '@clerk/nextjs/server';
import { isClerkAPIResponseError } from '@clerk/nextjs/errors';
import type { InviteGuest } from '@crewquest/db';
import { headers } from 'next/headers';

/** The Clerk invitations that invite links hand out. */

/** Where on an account Clerk keeps the guest's id. Only our server can set it. */
const GUEST_KEY = 'crewquestGuest';

export function guestIdOn(metadata: Record<string, unknown>): string | null {
  const id = metadata[GUEST_KEY];
  return typeof id === 'string' ? id : null;
}

/** This site's address, for links that leave it. */
export async function siteUrl(): Promise<string> {
  const live = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (process.env.VERCEL_ENV === 'production' && live) return `https://${live}`;
  const h = await headers();
  return `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}`;
}

export type Sent =
  { ok: true; invitationId: string } | { ok: false; why: 'has_account' | 'already_invited' };

/**
 * Has Clerk email someone their invitation. It's emailed, never handed over on the page, because
 * opening it is what proves the address is theirs. Throws if Clerk can't be reached.
 */
export async function sendInvitation(guest: InviteGuest): Promise<Sent> {
  const { invitations } = await clerkClient();
  if (guest.clerkInvitationId) {
    // Clerk won't invite an address twice. This fails if it was already used or revoked, which is fine.
    await invitations.revokeInvitation(guest.clerkInvitationId).catch(() => {});
  }
  try {
    const { id } = await invitations.createInvitation({
      emailAddress: guest.email,
      redirectUrl: `${await siteUrl()}/sign-up`,
      publicMetadata: { [GUEST_KEY]: guest.id },
    });
    return { ok: true, invitationId: id };
  } catch (error) {
    const codes = isClerkAPIResponseError(error) ? error.errors.map((e) => e.code) : [];
    if (codes.includes('form_identifier_exists')) return { ok: false, why: 'has_account' };
    if (codes.includes('duplicate_record')) return { ok: false, why: 'already_invited' };
    throw error;
  }
}
