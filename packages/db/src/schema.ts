import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * The studio's database. Everything personal (photos, context docs, chat-derived traits) has a
 * delete_after time so retention jobs can remove it (design doc, section 8). Photo and document
 * bytes live in object storage; this database holds keys to them, never the bytes.
 */

const created = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updated = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const toneEnum = pgEnum('tone', ['gentle', 'cheeky', 'roast']);

export const gameStatusEnum = pgEnum('game_status', [
  'draft',
  'awaiting_consent',
  'checking',
  'generating',
  /** Something was flagged and waits for a human (up to 3 days). */
  'in_review',
  'ready',
  'rejected',
  'failed',
  'hidden',
]);

export const consentStatusEnum = pgEnum('consent_status', [
  'pending',
  'approved',
  'declined',
  'withdrawn',
]);

export const checkStatusEnum = pgEnum('check_status', ['pending', 'passed', 'flagged', 'rejected']);

export const flagStatusEnum = pgEnum('flag_status', ['open', 'approved', 'rejected']);

export const runStatusEnum = pgEnum('run_status', ['running', 'succeeded', 'failed']);

/** The person who builds games. Sign-in is Clerk; this row links to it. */
export const organisers = pgTable('organisers', {
  id: uuid('id').primaryKey().defaultRandom(),
  clerkUserId: text('clerk_user_id').notNull().unique(),
  email: text('email').notNull(),
  /** When they declared they are 18 or over. Required before creating a game. */
  adultConfirmedAt: timestamp('adult_confirmed_at', { withTimezone: true }),
  /** Can work the review queue. */
  isReviewer: boolean('is_reviewer').notNull().default(false),
  /** Set for someone who joined through an invite link. They get one game and one story. */
  guestId: uuid('guest_id').references(() => inviteGuests.id),
  /** How many times Claude has been asked to check a photo of theirs. */
  photoChecks: integer('photo_checks').notNull().default(0),
  createdAt: created(),
});

/** A link that lets people into the studio. The id is the unguessable token in it. */
export const inviteLinks = pgTable('invite_links', {
  id: text('id').primaryKey(),
  /** Who it's for, in the words of whoever made it. */
  label: text('label').notNull(),
  maxPeople: integer('max_people').notNull(),
  /** Places taken. Kept here, not counted, so two people can't both take the last one. */
  taken: integer('taken').notNull().default(0),
  switchedOffAt: timestamp('switched_off_at', { withTimezone: true }),
  createdAt: created(),
});

/** Someone who gave their email on an invite link. They've joined once an organiser has their id. */
export const inviteGuests = pgTable('invite_guests', {
  id: uuid('id').primaryKey().defaultRandom(),
  linkId: text('link_id')
    .notNull()
    .references(() => inviteLinks.id),
  /** Lower case. */
  email: text('email').notNull().unique(),
  /** Clerk's invitation, which is what lets them sign up. */
  clerkInvitationId: text('clerk_invitation_id'),
  emailsSent: integer('emails_sent').notNull().default(0),
  lastSentAt: timestamp('last_sent_at', { withTimezone: true }),
  createdAt: created(),
});

/** One generated game. The id is the unguessable token in its share link. */
export const games = pgTable(
  'games',
  {
    id: text('id').primaryKey(),
    organiserId: uuid('organiser_id')
      .notNull()
      .references(() => organisers.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    groupName: text('group_name').notNull(),
    tone: toneEnum('tone').notNull().default('cheeky'),
    status: gameStatusEnum('status').notNull().default('draft'),
    /** Optional passcode for players, stored hashed. */
    passcodeHash: text('passcode_hash'),
    /** The published content pack, valid against @crewquest/pack-schema. */
    pack: jsonb('pack'),
    packVersion: integer('pack_version').notNull().default(0),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    lastPlayedAt: timestamp('last_played_at', { withTimezone: true }),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index('games_organiser_idx').on(t.organiserId)],
);

/**
 * A friend in a game. The consent columns and adult_declared are left over from when friends approved
 * their own part; nothing reads them now.
 */
export const friends = pgTable(
  'friends',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gameId: text('game_id')
      .notNull()
      .references(() => games.id, { onDelete: 'cascade' }),
    displayName: text('display_name').notNull(),
    /** Answers to the optional prompts: known for, catchphrases, and so on. */
    profile: jsonb('profile').$type<Record<string, string>>().notNull().default({}),
    /** Things the game must never joke about for this friend. Always respected. */
    offLimits: text('off_limits')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** A drawn look instead of photos. */
    drawnOnly: boolean('drawn_only').notNull().default(false),
    consentStatus: consentStatusEnum('consent_status').notNull().default('pending'),
    consentTokenHash: text('consent_token_hash').notNull(),
    consentedAt: timestamp('consented_at', { withTimezone: true }),
    adultDeclared: boolean('adult_declared').notNull().default(false),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [
    index('friends_game_idx').on(t.gameId),
    uniqueIndex('friends_consent_token_idx').on(t.consentTokenHash),
  ],
);

export const photos = pgTable(
  'photos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    friendId: uuid('friend_id')
      .notNull()
      .references(() => friends.id, { onDelete: 'cascade' }),
    /** Where the file is. Empty once the file has been deleted. */
    storageKey: text('storage_key').notNull(),
    check: checkStatusEnum('check').notNull().default('pending'),
    /** What the checks returned: labels, face count, age range. No image data. */
    checkResult: jsonb('check_result'),
    deleteAfter: timestamp('delete_after', { withTimezone: true }),
    createdAt: created(),
  },
  (t) => [index('photos_friend_idx').on(t.friendId)],
);

/**
 * What we know about a group besides its friends. `questionnaire` is what the organiser wants in the
 * story. `draft` is what Claude found in a file they added, waiting for them to look through it. The
 * file itself is never kept.
 */
export const contextDocs = pgTable('context_docs', {
  id: uuid('id').primaryKey().defaultRandom(),
  gameId: text('game_id')
    .notNull()
    .references(() => games.id, { onDelete: 'cascade' }),
  kind: text('kind', { enum: ['text', 'file', 'questionnaire', 'draft'] }).notNull(),
  /** The answers, or the draft, as JSON. */
  body: text('body'),
  storageKey: text('storage_key'),
  check: checkStatusEnum('check').notNull().default('pending'),
  checkResult: jsonb('check_result'),
  deleteAfter: timestamp('delete_after', { withTimezone: true }),
  createdAt: created(),
});

/**
 * Something a check flagged as borderline, waiting for a human. Rich reviews these; hard blocks
 * never land here because they are rejected at once.
 */
export const reviewFlags = pgTable(
  'review_flags',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gameId: text('game_id')
      .notNull()
      .references(() => games.id, { onDelete: 'cascade' }),
    subject: text('subject', {
      enum: ['photo', 'context_doc', 'generated_text', 'edit', 'report'],
    }).notNull(),
    subjectId: text('subject_id'),
    reason: text('reason').notNull(),
    detail: jsonb('detail'),
    status: flagStatusEnum('status').notNull().default('open'),
    decidedBy: uuid('decided_by').references(() => organisers.id),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    note: text('note'),
    createdAt: created(),
  },
  (t) => [index('review_flags_open_idx').on(t.status, t.createdAt)],
);

/**
 * One go at making a game or its story, or at reading a file about the group. Kept when the game is deleted, so what Claude has cost this month stays
 * right, which is why the ids here aren't foreign keys. Holds nothing about anyone in the game.
 */
export const generationRuns = pgTable(
  'generation_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gameId: text('game_id').notNull(),
    organiserId: uuid('organiser_id').notNull(),
    /** A story is written after its game is live, and the game stays live meanwhile. */
    kind: text('kind', { enum: ['game', 'story', 'read'] })
      .notNull()
      .default('game'),
    status: runStatusEnum('status').notNull().default('running'),
    /** The most this run may spend. Counted in full until the run ends. */
    limitUsd: numeric('limit_usd', { precision: 10, scale: 4 }).notNull(),
    costUsd: numeric('cost_usd', { precision: 10, scale: 4 }).notNull().default('0'),
    /** Why it stopped, in words for the organiser. */
    error: text('error'),
    createdAt: created(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (t) => [
    index('generation_runs_game_idx').on(t.gameId, t.createdAt),
    index('generation_runs_created_idx').on(t.createdAt),
  ],
);

/**
 * One checkout for one game. Kept when the game is deleted, as a record of the sale, which is why the
 * ids here aren't foreign keys. Card details never come near us: Stripe has them.
 */
export const payments = pgTable(
  'payments',
  {
    /** Stripe carries this as the checkout's client_reference_id. */
    id: uuid('id').primaryKey().defaultRandom(),
    gameId: text('game_id').notNull(),
    organiserId: uuid('organiser_id').notNull(),
    /** `closed`: the checkout ran out or its payment failed, so nothing was paid. */
    status: text('status', { enum: ['pending', 'paid', 'refunded', 'closed'] })
      .notNull()
      .default('pending'),
    /** Real money, not Stripe's test mode. The two never count for each other. */
    live: boolean('live').notNull(),
    amountCents: integer('amount_cents').notNull(),
    currency: text('currency').notNull(),
    stripeSessionId: text('stripe_session_id').unique(),
    stripePaymentIntentId: text('stripe_payment_intent_id'),
    createdAt: created(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
  },
  (t) => [
    // So that two taps, or two tabs, can't pay for the same game twice.
    uniqueIndex('payments_one_open_idx')
      .on(t.gameId, t.live)
      .where(sql`${t.status} in ('pending', 'paid')`),
    index('payments_intent_idx').on(t.stripePaymentIntentId),
  ],
);

/** One step of a generation run, with its token use and cost, so cost per game is measured. */
export const generationSteps = pgTable(
  'generation_steps',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gameId: text('game_id')
      .notNull()
      .references(() => games.id, { onDelete: 'cascade' }),
    runId: text('run_id').notNull(),
    step: text('step').notNull(),
    status: runStatusEnum('status').notNull().default('running'),
    model: text('model'),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    cacheReadTokens: integer('cache_read_tokens').notNull().default(0),
    /** The most the step could cost until it finishes, then what it did cost. */
    costUsd: numeric('cost_usd', { precision: 10, scale: 4 }).notNull().default('0'),
    output: jsonb('output'),
    error: text('error'),
    createdAt: created(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (t) => [index('generation_steps_game_idx').on(t.gameId, t.runId)],
);
