import { count, desc, eq, sql } from 'drizzle-orm';
import type { AnyDb } from './games';
import type { GenerationRun } from './generation';
import * as schema from './schema';
import type { Game } from './studio';

/**
 * What the owner sees: every organiser's games and what Claude cost for each. Unlike studio.ts,
 * nothing here is limited to one organiser, so only call it once `requireOwner()` has passed. It
 * leaves out anything about the friends in a game.
 */

const { games, friends, generationRuns, organisers } = schema;

/** What a run counts as: its whole limit until it ends, then what it cost. */
export const countedCost = sql<string>`coalesce(sum(case when ${generationRuns.status} = 'running' then ${generationRuns.limitUsd} else ${generationRuns.costUsd} end), 0)`;

type RunKind = GenerationRun['kind'];

/** Every go of one kind, including any that failed. */
export type Spent = { usd: number; goes: number; failed: number };

export type OwnerGame = {
  id: string;
  /** Null once the game has been deleted. What it cost is kept. */
  game: { title: string; groupName: string; status: Game['status']; friends: number } | null;
  /** Null if we no longer know. */
  maker: { email: string; guest: boolean } | null;
  startedAt: Date;
  spent: Record<RunKind, Spent>;
  totalUsd: number;
  /** Something is being made now, so its cost here is the most it could be. */
  running: boolean;
};

const nothing = (): Record<RunKind, Spent> => ({
  game: { usd: 0, goes: 0, failed: 0 },
  story: { usd: 0, goes: 0, failed: 0 },
  read: { usd: 0, goes: 0, failed: 0 },
});

/** Every game there is or has been, newest first. */
export async function everyGame(db: AnyDb): Promise<OwnerGame[]> {
  const kept = await db
    .select({
      id: games.id,
      title: games.title,
      groupName: games.groupName,
      status: games.status,
      organiserId: games.organiserId,
      createdAt: games.createdAt,
      friends: count(friends.id),
    })
    .from(games)
    .leftJoin(friends, eq(friends.gameId, games.id))
    .groupBy(games.id)
    .orderBy(desc(games.createdAt));
  const runs = await db
    .select({
      gameId: generationRuns.gameId,
      organiserId: generationRuns.organiserId,
      kind: generationRuns.kind,
      usd: countedCost,
      goes: count(),
      failed: sql<number>`(count(*) filter (where ${generationRuns.status} = 'failed'))::int`,
      running: sql<boolean>`bool_or(${generationRuns.status} = 'running')`,
      firstAt: sql`min(${generationRuns.createdAt})`.mapWith(generationRuns.createdAt),
    })
    .from(generationRuns)
    .groupBy(generationRuns.gameId, generationRuns.organiserId, generationRuns.kind);
  const people = await db
    .select({ id: organisers.id, email: organisers.email, guestId: organisers.guestId })
    .from(organisers);

  const makers = new Map(
    people.map((p) => [p.id, { email: p.email, guest: p.guestId !== null }] as const),
  );
  const all = new Map<string, OwnerGame>();
  for (const { id, organiserId, createdAt, ...game } of kept) {
    all.set(id, {
      id,
      game,
      maker: makers.get(organiserId) ?? null,
      startedAt: createdAt,
      spent: nothing(),
      totalUsd: 0,
      running: false,
    });
  }
  for (const run of runs) {
    const row = all.get(run.gameId) ?? {
      id: run.gameId,
      game: null,
      maker: makers.get(run.organiserId) ?? null,
      startedAt: run.firstAt,
      spent: nothing(),
      totalUsd: 0,
      running: false,
    };
    const usd = Number(run.usd);
    row.spent[run.kind] = { usd, goes: run.goes, failed: run.failed };
    row.totalUsd += usd;
    row.running ||= run.running;
    if (!row.game && run.firstAt < row.startedAt) row.startedAt = run.firstAt;
    all.set(run.gameId, row);
  }
  return [...all.values()].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
}

/** Photos Claude has been asked to check, for everyone. What these cost isn't recorded. */
export async function photoChecksMade(db: AnyDb): Promise<number> {
  const [row] = await db
    .select({ checks: sql<number>`coalesce(sum(${organisers.photoChecks}), 0)::int` })
    .from(organisers);
  return row.checks;
}
