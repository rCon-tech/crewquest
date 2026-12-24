import { auth, currentUser } from '@clerk/nextjs/server';
import { db, ensureOrganiser, findOrganiser, guestFor, type Organiser } from '@crewquest/db';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { guestIdOn } from './invitations';
import { studioReady } from './studio-config';

/**
 * The signed-in organiser, creating their row on a first visit. Sends anyone else to sign in, and
 * then on to `next`.
 */
export const signedInOrganiser = cache(async (next = '/studio'): Promise<Organiser> => {
  if (!studioReady()) notFound();
  const { userId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn({ returnBackUrl: next });
  const existing = await findOrganiser(db(), userId);
  if (existing) return existing;
  const user = await currentUser();
  const email = user?.primaryEmailAddress?.emailAddress;
  if (!email) throw new Error('This account has no email address');
  const guestId = guestIdOn(user.publicMetadata);
  const guest = await guestFor(db(), guestId, email);
  if (guestId && !guest) notFound();
  // Its page says the link has been switched off.
  if (guest && !guest.open) redirect(`/join/${guest.linkId}`);
  return ensureOrganiser(db(), userId, email, guest?.id);
});

/**
 * The organiser, once they've declared they are 18 or over. Every studio page and every studio
 * action starts with this call; it is the only thing standing between a request and the data.
 */
export async function requireOrganiser(next?: string): Promise<Organiser> {
  const organiser = await signedInOrganiser(next);
  if (!organiser.adultConfirmedAt) redirect('/studio/welcome');
  return organiser;
}

/**
 * Whether this is the person who runs CrewQuest, named by REVIEWER_EMAIL in Vercel. Clerk has
 * confirmed the address belongs to them. Only they see everyone's games and what those cost.
 */
export function isOwner(organiser: Organiser): boolean {
  const named = process.env.REVIEWER_EMAIL?.trim().toLowerCase();
  return Boolean(named) && organiser.email.toLowerCase() === named;
}

/** Whether someone works the review queue: the owner, or anyone the database says does. */
export const isReviewer = (organiser: Organiser): boolean =>
  organiser.isReviewer || isOwner(organiser);

/** Anyone else is told the page doesn't exist. */
export async function requireOwner(): Promise<Organiser> {
  const organiser = await requireOrganiser('/studio/god');
  if (!isOwner(organiser)) notFound();
  return organiser;
}

export async function requireReviewer(): Promise<Organiser> {
  const organiser = await requireOrganiser();
  if (!isReviewer(organiser)) notFound();
  return organiser;
}
