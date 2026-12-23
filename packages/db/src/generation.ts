import { parsePack, type Pack } from '@crewquest/pack-schema';
import { and, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import type { AnyDb } from './games';
import * as schema from './schema';
import { EDITABLE_STATUSES } from './studio';

/**
 * Runs that make a game, and what they cost. A run counts as its whole limit until it ends, and a
 * step as the most it could cost until it finishes, so a run that dies never looks cheaper than it
 * was.
 */

export type GenerationRun = typeof schema.generationRuns.$inferSelect;

/** Vercel stops a run after 5 minutes. One still going after this long has died. */
export const RUN_DEAD_AFTER_MS = 6 * 60_000;

const { games, generationRuns, generationSteps } = schema;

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
  { ok: true; runId: string } | { ok: false; why: 'monthly_limit' | 'not_editable' };

/** Locks the game and opens a run, if this month has room for the most it could cost. */
export async function startRun(
  db: AnyDb,
  organiserId: string,
  gameId: string,
  limits: { runUsd: number; monthUsd: number },
): Promise<StartRunResult> {
  // Recorded before the total is read, so two runs starting together each see the other.
  const [run] = await db
    .insert(generationRuns)
    .values({ gameId, organiserId, limitUsd: String(limits.runUsd) })
    .returning({ id: generationRuns.id });
  const undo = () => db.delete(generationRuns).where(eq(generationRuns.id, run.id));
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

/** Closes runs that died part-way, so their games can be tried again. */
export async function endDeadRuns(db: AnyDb, now = new Date()): Promise<void> {
  const dead = await db
    .select({ id: generationRuns.id, gameId: generationRuns.gameId })
    .from(generationRuns)
    .where(
      and(
        eq(generationRuns.status, 'running'),
        lt(generationRuns.createdAt, new Date(now.getTime() - RUN_DEAD_AFTER_MS)),
      ),
    );
  for (const run of dead) {
    await failRun(
      db,
      run.id,
      run.gameId,
      'failed',
      'It took too long and stopped. Try again: it carries on from what it had finished.',
    );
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

/** The latest run for a game, and the step it's on. The caller has checked who owns the game. */
export async function latestRun(
  db: AnyDb,
  gameId: string,
): Promise<{ run: GenerationRun; step: string | null } | null> {
  const [run] = await db
    .select()
    .from(generationRuns)
    .where(eq(generationRuns.gameId, gameId))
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
