import { parsePack, type Pack, type Story } from '@crewquest/pack-schema';
import { and, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import type { AnyDb } from './games';
import { mayStart } from './invites';
import { whyNotPaidGo } from './payments';
import * as schema from './schema';
import { EDITABLE_STATUSES, type Game } from './studio';

/**
 * Runs that make a game, and what they cost. A run counts as its whole limit until it ends, and a
 * step as the most it could cost until it finishes, so a run that dies never looks cheaper than it
 * was.
 */

export type GenerationRun = typeof schema.generationRuns.$inferSelect;

/** Vercel stops a run after 5 minutes. One still going after this long has died. */
export const RUN_DEAD_AFTER_MS = 6 * 60_000;

const { contextDocs, games, generationRuns, generationSteps } = schema;

const stepsCost = sql`(select coalesce(sum(${generationSteps.costUsd}), 0) from ${generationSteps} where ${generationSteps.runId} = ${generationRuns.id}::text)`;

/** What Claude has cost since the 1st of the month (UTC), counting unfinished runs in full. */
export async function monthSpend(db: AnyDb): Promise<number> {
  const [row] = await db
    .select({
      usd: sql<string>`coalesce(sum(case when ${generationRuns.status} = 'running' then ${generationRuns.limitUsd} else ${generationRuns.costUsd} end), 0)`,
    })
    .from(generationRuns)
    .where(
      sql`${generationRuns.createdAt} >= date_trunc('month', now() at time zone 'utc') at time zone 'utc'`,
    );
  return Number(row.usd);
}

export type StartRunResult =
  | { ok: true; runId: string }
  | { ok: false; why: 'monthly_limit' | 'not_editable' | 'used_up' | 'unpaid' };

/**
 * What a run may spend. `sale` is set when the organiser has to have paid for the game, and says
 * whether that's with real money.
 */
export type RunLimits = { runUsd: number; monthUsd: number; sale?: { live: boolean } };

/** Why the organiser may not have this go, if they may not. */
async function refusal(
  db: AnyDb,
  organiserId: string,
  gameId: string,
  kind: GenerationRun['kind'],
  runId: string,
  sale: RunLimits['sale'],
): Promise<'used_up' | 'unpaid' | null> {
  if (sale) return whyNotPaidGo(db, gameId, kind, sale.live, runId);
  return (await mayStart(db, organiserId, kind, runId)) ? null : 'used_up';
}

/** Locks the game and opens a run, if this month has room for the most it could cost. */
export async function startRun(
  db: AnyDb,
  organiserId: string,
  gameId: string,
  limits: RunLimits,
): Promise<StartRunResult> {
  // Recorded before the total is read, so two runs starting together each see the other.
  const [run] = await db
    .insert(generationRuns)
    .values({ gameId, organiserId, limitUsd: String(limits.runUsd) })
    .returning({ id: generationRuns.id });
  const undo = () => db.delete(generationRuns).where(eq(generationRuns.id, run.id));
  const why = await refusal(db, organiserId, gameId, 'game', run.id, limits.sale);
  if (why) {
    await undo();
    return { ok: false, why };
  }
  if ((await monthSpend(db)) > limits.monthUsd) {
    await undo();
    return { ok: false, why: 'monthly_limit' };
  }
  const locked = await db
    .update(games)
    .set({ status: 'generating' })
    .where(
      and(
        eq(games.id, gameId),
        eq(games.organiserId, organiserId),
        inArray(games.status, EDITABLE_STATUSES),
      ),
    )
    .returning({ id: games.id });
  if (locked.length === 0) {
    await undo();
    return { ok: false, why: 'not_editable' };
  }
  return { ok: true, runId: run.id };
}

async function endRun(
  db: AnyDb,
  runId: string,
  status: 'succeeded' | 'failed',
  error: string | null,
): Promise<void> {
  await db
    .update(generationRuns)
    .set({ status, error, costUsd: stepsCost, finishedAt: new Date() })
    .where(and(eq(generationRuns.id, runId), eq(generationRuns.status, 'running')));
}

/** Unlocks the game after a run that didn't work. `rejected` means the organiser must change something. */
export async function failRun(
  db: AnyDb,
  runId: string,
  gameId: string,
  status: 'failed' | 'rejected',
  error: string,
): Promise<void> {
  await db
    .update(games)
    .set({ status })
    .where(and(eq(games.id, gameId), eq(games.status, 'generating')));
  await endRun(db, runId, 'failed', error);
}

/** Puts a finished pack live. Throws rather than publish one that doesn't validate. */
export async function publishRun(
  db: AnyDb,
  runId: string,
  gameId: string,
  pack: Pack,
): Promise<void> {
  const parsed = parsePack(pack);
  if (!parsed.ok) throw new Error(`Invalid pack: ${JSON.stringify(parsed.errors)}`);
  const rows = await db
    .update(games)
    .set({
      status: 'ready',
      pack: parsed.pack,
      packVersion: sql`${games.packVersion} + 1`,
      publishedAt: new Date(),
    })
    .where(and(eq(games.id, gameId), eq(games.status, 'generating')))
    .returning({ id: games.id });
  if (rows.length === 0) throw new Error('The game is no longer being made');
  await endRun(db, runId, 'succeeded', null);
}

/** Opens a run to write a live game's story. The game isn't locked, so people can go on playing it. */
export const startStoryRun = (db: AnyDb, organiserId: string, gameId: string, limits: RunLimits) =>
  startSideRun(db, organiserId, gameId, 'story', ['ready'], limits);

/** Opens a run to read a file about the group, while the game can still be changed. */
export const startReadRun = (db: AnyDb, organiserId: string, gameId: string, limits: RunLimits) =>
  startSideRun(db, organiserId, gameId, 'read', EDITABLE_STATUSES, limits);

/** Opens a run that doesn't lock the game. Only one of a kind goes at a time. */
async function startSideRun(
  db: AnyDb,
  organiserId: string,
  gameId: string,
  kind: 'story' | 'read',
  statuses: Game['status'][],
  limits: RunLimits,
): Promise<StartRunResult> {
  const [run] = await db
    .insert(generationRuns)
    .values({ gameId, organiserId, kind, limitUsd: String(limits.runUsd) })
    .returning({ id: generationRuns.id });
  const undo = () => db.delete(generationRuns).where(eq(generationRuns.id, run.id));
  const live = await db
    .select({ id: games.id })
    .from(games)
    .where(
      and(
        eq(games.id, gameId),
        eq(games.organiserId, organiserId),
        inArray(games.status, statuses),
      ),
    );
  // Counted with this one already in, so of two presses at once at most one goes ahead.
  const going = await db
    .select({ id: generationRuns.id })
    .from(generationRuns)
    .where(
      and(
        eq(generationRuns.gameId, gameId),
        eq(generationRuns.kind, kind),
        eq(generationRuns.status, 'running'),
      ),
    );
  if (live.length === 0 || going.length > 1) {
    await undo();
    return { ok: false, why: 'not_editable' };
  }
  const why = await refusal(db, organiserId, gameId, kind, run.id, limits.sale);
  if (why) {
    await undo();
    return { ok: false, why };
  }
  if ((await monthSpend(db)) > limits.monthUsd) {
    await undo();
    return { ok: false, why: 'monthly_limit' };
  }
  return { ok: true, runId: run.id };
}

/** Ends a run that didn't lock the game and didn't work. The game is as it was. */
export const failSideRun = (db: AnyDb, runId: string, error: string) =>
  endRun(db, runId, 'failed', error);

/** Adds a story to the version of the game it was written for, replacing any it had. */
export async function publishStory(
  db: AnyDb,
  runId: string,
  game: { id: string; packVersion: number; pack: Pack },
  story: Story,
): Promise<void> {
  const parsed = parsePack({ ...game.pack, story });
  if (!parsed.ok) throw new Error(`Invalid story: ${JSON.stringify(parsed.errors)}`);
  const rows = await db
    .update(games)
    .set({ pack: parsed.pack, packVersion: sql`${games.packVersion} + 1` })
    .where(
      and(
        eq(games.id, game.id),
        eq(games.status, 'ready'),
        eq(games.packVersion, game.packVersion),
      ),
    )
    .returning({ id: games.id });
  if (rows.length === 0) throw new Error('The game changed while its story was being written');
  await endRun(db, runId, 'succeeded', null);
}

const STORY_NOTES = 'questionnaire' as const;

/** What the organiser said the story should have in it. The caller has checked who owns the game. */
export async function storyNotes(db: AnyDb, gameId: string): Promise<string> {
  const [row] = await db
    .select({ body: contextDocs.body })
    .from(contextDocs)
    .where(and(eq(contextDocs.gameId, gameId), eq(contextDocs.kind, STORY_NOTES)))
    .orderBy(desc(contextDocs.createdAt))
    .limit(1);
  return row?.body ?? '';
}

export async function saveStoryNotes(db: AnyDb, gameId: string, body: string): Promise<void> {
  await db
    .delete(contextDocs)
    .where(and(eq(contextDocs.gameId, gameId), eq(contextDocs.kind, STORY_NOTES)));
  if (body) await db.insert(contextDocs).values({ gameId, kind: STORY_NOTES, body });
}

const DRAFT = 'draft' as const;
const isDraft = (gameId: string) =>
  and(eq(contextDocs.gameId, gameId), eq(contextDocs.kind, DRAFT));

/** Ends a run that read a file, keeping what Claude found for the organiser to look through. */
export async function saveDraft(
  db: AnyDb,
  runId: string,
  gameId: string,
  draft: unknown,
): Promise<void> {
  await db.delete(contextDocs).where(isDraft(gameId));
  await db.insert(contextDocs).values({ gameId, kind: DRAFT, body: JSON.stringify(draft) });
  await endRun(db, runId, 'succeeded', null);
}

/** What Claude found, if it's still waiting to be looked at. The caller has checked who owns the game. */
export async function waitingDraft(
  db: AnyDb,
  gameId: string,
): Promise<{ id: string; draft: unknown } | null> {
  const [row] = await db
    .select({ id: contextDocs.id, body: contextDocs.body })
    .from(contextDocs)
    .where(isDraft(gameId))
    .limit(1);
  return row ? { id: row.id, draft: JSON.parse(row.body ?? 'null') } : null;
}

/** Deletes a draft. False if it had already gone, so that it can't be used twice. */
export async function deleteDraft(db: AnyDb, gameId: string, draftId: string): Promise<boolean> {
  const rows = await db
    .delete(contextDocs)
    .where(and(isDraft(gameId), eq(contextDocs.id, draftId)))
    .returning({ id: contextDocs.id });
  return rows.length > 0;
}

/** Closes runs that died part-way, so their games can be tried again. */
export async function endDeadRuns(db: AnyDb, now = new Date()): Promise<void> {
  const dead = await db
    .select({
      id: generationRuns.id,
      gameId: generationRuns.gameId,
      kind: generationRuns.kind,
    })
    .from(generationRuns)
    .where(
      and(
        eq(generationRuns.status, 'running'),
        lt(generationRuns.createdAt, new Date(now.getTime() - RUN_DEAD_AFTER_MS)),
      ),
    );
  const error = 'It took too long and stopped. Try again: it carries on from what it had finished.';
  for (const run of dead) {
    if (run.kind === 'read') {
      await failSideRun(db, run.id, 'It took too long and stopped. Please add the file again.');
    } else if (run.kind === 'story') await failSideRun(db, run.id, error);
    else await failRun(db, run.id, run.gameId, 'failed', error);
  }
}

/** Takes a finished game offline so it can be changed or made again. */
export async function reopenGame(db: AnyDb, organiserId: string, gameId: string): Promise<boolean> {
  const rows = await db
    .update(games)
    .set({ status: 'draft', pack: null, publishedAt: null })
    .where(and(eq(games.id, gameId), eq(games.organiserId, organiserId), eq(games.status, 'ready')))
    .returning({ id: games.id });
  return rows.length > 0;
}

/** The latest run of a kind for a game, and the step it's on. The caller has checked who owns the game. */
export async function latestRun(
  db: AnyDb,
  gameId: string,
  kind: GenerationRun['kind'] = 'game',
): Promise<{ run: GenerationRun; step: string | null } | null> {
  const [run] = await db
    .select()
    .from(generationRuns)
    .where(and(eq(generationRuns.gameId, gameId), eq(generationRuns.kind, kind)))
    .orderBy(desc(generationRuns.createdAt))
    .limit(1);
  if (!run) return null;
  const [step] = await db
    .select({ step: generationSteps.step })
    .from(generationSteps)
    .where(eq(generationSteps.runId, run.id))
    .orderBy(desc(generationSteps.createdAt))
    .limit(1);
  return { run, step: step?.step ?? null };
}

export type StepResult = {
  status: 'succeeded' | 'failed';
  costUsd: number;
  inputTokens?: number;
  outputTokens?: number;
  output?: { key: string; value: unknown };
  error?: string;
};

export async function startStep(
  db: AnyDb,
  values: { gameId: string; runId: string; step: string; model?: string; mostUsd: number },
): Promise<string> {
  const { mostUsd, ...rest } = values;
  const [row] = await db
    .insert(generationSteps)
    .values({ ...rest, costUsd: mostUsd.toFixed(4) })
    .returning({ id: generationSteps.id });
  return row.id;
}

export async function finishStep(db: AnyDb, stepId: string, result: StepResult): Promise<void> {
  await db
    .update(generationSteps)
    .set({ ...result, costUsd: result.costUsd.toFixed(4), finishedAt: new Date() })
    .where(eq(generationSteps.id, stepId));
}

/** What a step already produced from the same inputs, so trying again doesn't pay for it twice. */
export async function savedStep(
  db: AnyDb,
  gameId: string,
  step: string,
  key: string,
): Promise<unknown> {
  const [row] = await db
    .select({ output: generationSteps.output })
    .from(generationSteps)
    .where(
      and(
        eq(generationSteps.gameId, gameId),
        eq(generationSteps.step, step),
        eq(generationSteps.status, 'succeeded'),
        sql`${generationSteps.output} ->> 'key' = ${key}`,
      ),
    )
    .orderBy(desc(generationSteps.createdAt))
    .limit(1);
  return (row?.output as { value?: unknown } | undefined)?.value;
}
