import { and, asc, count, eq, inArray, ne, sql } from 'drizzle-orm';
import type { AnyDb } from './games';
import * as schema from './schema';
import { EDITABLE_STATUSES } from './studio';

/**
 * Photos of friends. This only records them: the bytes live in object storage, and
 * apps/web/src/lib/photos.ts keeps the two in step. An empty storage key means the file has been
 * deleted. A quarantined photo may be evidence of a crime: nobody may be shown it and nothing may
 * delete it (docs/content-policy.md).
 */

export type Photo = typeof schema.photos.$inferSelect;
export type CheckStatus = Photo['check'];

export const PHOTOS_MAX = 3;

/** What a check concluded. `reason` is shown to the organiser. */
export type PhotoVerdict = {
  check: Exclude<CheckStatus, 'pending'>;
  reason?: string;
  /** Kept as evidence, shown to nobody, and the game is frozen. */
  quarantine?: boolean;
  /** What the checks saw. Never image data. */
  detail?: unknown;
};

const { friends, games, photos, reviewFlags } = schema;

export const isQuarantined = (photo: Pick<Photo, 'checkResult'>) =>
  (photo.checkResult as { quarantine?: unknown } | null)?.quarantine === true;

/** The reason a check gave, if it gave one. */
export function photoReason(photo: Pick<Photo, 'checkResult'>): string | undefined {
  const reason = (photo.checkResult as { reason?: unknown } | null)?.reason;
  return typeof reason === 'string' ? reason : undefined;
}

const ownedGames = (db: AnyDb, organiserId: string, editable: boolean) =>
  db
    .select({ id: games.id })
    .from(games)
    .where(
      and(
        eq(games.organiserId, organiserId),
        editable ? inArray(games.status, EDITABLE_STATUSES) : undefined,
      ),
    );

export type AddPhotoResult =
  { ok: true; photo: Photo } | { ok: false; why: 'full' | 'drawn' | 'not_found' };

/**
 * Records an uploaded photo as unchecked. The friend approved exactly what they were shown, so a
 * new photo sends an approval back to pending.
 */
export async function addPhoto(
  db: AnyDb,
  organiserId: string,
  gameId: string,
  friendId: string,
  storageKey: string,
): Promise<AddPhotoResult> {
  const [friend] = await db
    .select({ drawnOnly: friends.drawnOnly, photos: count(photos.id) })
    .from(friends)
    .leftJoin(photos, eq(photos.friendId, friends.id))
    .where(
      and(
        eq(friends.id, friendId),
        eq(friends.gameId, gameId),
        inArray(friends.gameId, ownedGames(db, organiserId, true)),
        // Nothing more is collected about someone who said no.
        inArray(friends.consentStatus, ['pending', 'approved']),
      ),
    )
    .groupBy(friends.id);
  if (!friend) return { ok: false, why: 'not_found' };
  if (friend.drawnOnly) return { ok: false, why: 'drawn' };
  if (friend.photos >= PHOTOS_MAX) return { ok: false, why: 'full' };
  // The photo goes in first: approving is refused while a photo is unchecked, so an approval
  // can't slip in between these two steps.
  const [photo] = await db.insert(photos).values({ friendId, storageKey }).returning();
  const asked = await db
    .update(friends)
    .set({ consentStatus: 'pending', consentedAt: null })
    .where(and(eq(friends.id, friendId), inArray(friends.consentStatus, ['pending', 'approved'])))
    .returning({ id: friends.id });
  if (asked.length === 0) {
    // They said no while this was uploading.
    await db.delete(photos).where(eq(photos.id, photo.id));
    return { ok: false, why: 'not_found' };
  }
  return { ok: true, photo };
}

/** Every photo in one of the organiser's games. */
export async function gamePhotos(db: AnyDb, organiserId: string, gameId: string): Promise<Photo[]> {
  const rows = await db
    .select({ photo: photos })
    .from(photos)
    .innerJoin(friends, eq(friends.id, photos.friendId))
    .where(
      and(eq(friends.gameId, gameId), inArray(friends.gameId, ownedGames(db, organiserId, false))),
    )
    .orderBy(asc(photos.createdAt), asc(photos.id));
  return rows.map((r) => r.photo);
}

/** One of the organiser's photos. With `editable`, only while its game can be changed. */
export async function ownPhoto(
  db: AnyDb,
  organiserId: string,
  photoId: string,
  { editable = false } = {},
): Promise<Photo | null> {
  const [row] = await db
    .select({ photo: photos })
    .from(photos)
    .innerJoin(friends, eq(friends.id, photos.friendId))
    .where(
      and(eq(photos.id, photoId), inArray(friends.gameId, ownedGames(db, organiserId, editable))),
    )
    .limit(1);
  return row?.photo ?? null;
}

export async function friendPhotos(db: AnyDb, friendId: string): Promise<Photo[]> {
  return db
    .select()
    .from(photos)
    .where(eq(photos.friendId, friendId))
    .orderBy(asc(photos.createdAt), asc(photos.id));
}

/** Forgets photos whose files are already deleted. Quarantined photos stay. */
export async function forgetPhotos(db: AnyDb, photoIds: string[]): Promise<void> {
  if (photoIds.length === 0) return;
  await db
    .delete(photos)
    .where(
      and(
        inArray(photos.id, photoIds),
        sql`${photos.checkResult} ->> 'quarantine' is distinct from 'true'`,
      ),
    );
  await db
    .delete(reviewFlags)
    .where(
      and(
        eq(reviewFlags.subject, 'photo'),
        eq(reviewFlags.status, 'open'),
        inArray(reviewFlags.subjectId, photoIds),
        sql`not exists (select 1 from ${photos} where ${photos.id}::text = ${reviewFlags.subjectId})`,
      ),
    );
}

/** Notes that a photo's file is gone while keeping why it was refused. */
export async function photoFileDeleted(db: AnyDb, photoId: string): Promise<void> {
  await db.update(photos).set({ storageKey: '' }).where(eq(photos.id, photoId));
}

/**
 * Saves a verdict on an unchecked photo. False if the photo has gone or was already decided, so a
 * slow check never overrides a later decision.
 */
export async function savePhotoVerdict(
  db: AnyDb,
  photoId: string,
  verdict: PhotoVerdict,
): Promise<boolean> {
  const [owner] = await db
    .select({ gameId: friends.gameId })
    .from(photos)
    .innerJoin(friends, eq(friends.id, photos.friendId))
    .where(and(eq(photos.id, photoId), eq(photos.check, 'pending')))
    .limit(1);
  if (!owner) return false;
  const reason = verdict.reason ?? 'Needs a person to look at it.';
  // Frozen and flagged before the verdict is saved: if this stops part-way the photo is still
  // unchecked, and checking it again repeats these steps.
  if (verdict.quarantine) {
    await db.update(games).set({ status: 'hidden' }).where(eq(games.id, owner.gameId));
  }
  if (verdict.check === 'flagged' || verdict.quarantine) {
    await db
      .delete(reviewFlags)
      .where(
        and(
          eq(reviewFlags.subject, 'photo'),
          eq(reviewFlags.subjectId, photoId),
          eq(reviewFlags.status, 'open'),
        ),
      );
    await db.insert(reviewFlags).values({
      gameId: owner.gameId,
      subject: 'photo',
      subjectId: photoId,
      reason,
      detail: verdict.detail ?? null,
    });
  }
  const rows = await db
    .update(photos)
    .set({
      check: verdict.check,
      checkResult: {
        reason: verdict.reason,
        detail: verdict.detail,
        quarantine: verdict.quarantine,
      },
    })
    .where(and(eq(photos.id, photoId), eq(photos.check, 'pending')))
    .returning({ id: photos.id });
  return rows.length > 0;
}

export type ReviewItem = {
  flagId: string;
  photo: Photo;
  reason: string;
  groupName: string;
  createdAt: Date;
};

/** Photos waiting for a person, oldest first. */
export async function photosToReview(db: AnyDb): Promise<ReviewItem[]> {
  return db
    .select({
      flagId: reviewFlags.id,
      photo: photos,
      reason: reviewFlags.reason,
      groupName: games.groupName,
      createdAt: reviewFlags.createdAt,
    })
    .from(reviewFlags)
    .innerJoin(photos, sql`${photos.id}::text = ${reviewFlags.subjectId}`)
    .innerJoin(games, eq(games.id, reviewFlags.gameId))
    .where(
      and(
        eq(reviewFlags.subject, 'photo'),
        eq(reviewFlags.status, 'open'),
        ne(photos.check, 'pending'),
      ),
    )
    .orderBy(asc(reviewFlags.createdAt));
}

/** A photo a reviewer may look at: flagged, and not quarantined. */
export async function flaggedPhoto(db: AnyDb, photoId: string): Promise<Photo | null> {
  const [row] = await db
    .select()
    .from(photos)
    .where(and(eq(photos.id, photoId), eq(photos.check, 'flagged')))
    .limit(1);
  return row ?? null;
}

/** Records a reviewer's decision on a flagged photo. False if there is nothing left to decide. */
export async function decidePhoto(
  db: AnyDb,
  reviewerId: string,
  photoId: string,
  approve: boolean,
): Promise<boolean> {
  const rows = await db
    .update(photos)
    .set({
      check: approve ? 'passed' : 'rejected',
      checkResult: approve
        ? { detail: 'Approved by a person' }
        : { reason: 'We looked at this one and can’t use it. Please pick another photo.' },
    })
    .where(and(eq(photos.id, photoId), eq(photos.check, 'flagged')))
    .returning({ id: photos.id });
  if (rows.length === 0) return false;
  await db
    .update(reviewFlags)
    .set({
      status: approve ? 'approved' : 'rejected',
      decidedBy: reviewerId,
      decidedAt: new Date(),
    })
    .where(
      and(
        eq(reviewFlags.subject, 'photo'),
        eq(reviewFlags.subjectId, photoId),
        eq(reviewFlags.status, 'open'),
      ),
    );
  return true;
}
