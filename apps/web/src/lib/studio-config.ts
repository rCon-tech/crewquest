import { hasDatabase } from '@crewquest/db';

/**
 * Whether sign-in is set up. Vercel's Clerk integration sets both keys. CI and a fresh checkout
 * have neither, and there the studio stays shut while the player works as normal.
 */
export function hasClerk(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);
}

export const studioReady = () => hasClerk() && hasDatabase();
