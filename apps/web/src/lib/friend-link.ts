import { db, friendByToken, hasDatabase, type Invited } from '@crewquest/db';

/** Who a friend's private link belongs to. The link is all they need: they have no account. */
export async function findInvited(token: string): Promise<Invited | null> {
  if (!/^[\w-]{32}$/.test(token) || !hasDatabase()) return null;
  return friendByToken(db(), token);
}
