import {
  failRun,
  finishStep,
  gamePhotos,
  gameWithFriends,
  inputBlockers,
  publishRun,
  startStep,
  type AnyDb,
} from '@crewquest/db';
import { tunePack } from '@crewquest/engine';
import { deleteSprites } from '../photo-store';
import { assemble, linesOf } from './assemble';
import { checkLines } from './check-lines';
import { MakeError, type Run } from './claude';
import { Budget, RUN_LIMIT_USD } from './cost';
import { lookAt, type Seen } from './looks';
import { cutSprites } from './sprites';
import { writeCast } from './write';

/** Vercel stops the run at 300 seconds (maxDuration on the game page), so finish before that. */
const RUN_MS = 280_000;
const TUNE_MS = 45_000;
/** How many friends' photos are looked at together. */
const AT_ONCE = 4;

/** Makes a game that startRun has locked, and always leaves it ready, or unlocked with a reason. */
export async function makeGame(
  db: AnyDb,
  organiserId: string,
  gameId: string,
  runId: string,
  startedAt = Date.now(),
): Promise<void> {
  try {
    await make(
      { db, gameId, runId, budget: new Budget(RUN_LIMIT_USD), deadline: startedAt + RUN_MS },
      organiserId,
    );
  } catch (error) {
    const known = error instanceof MakeError;
    await deleteSprites(gameId).catch(console.error);
    if (!known) console.error('Making a game failed', gameId, error);
    await failRun(
      db,
      runId,
      gameId,
      known ? error.status : 'failed',
      known ? error.message : 'Something went wrong on our side. Please try again.',
    );
  }
}

async function make(run: Run, organiserId: string): Promise<void> {
  const { db, gameId, runId } = run;
  // Looked at again now that nothing can change: a photo may have been added at the last moment.
  if ((await inputBlockers(db, gameId)).length > 0) {
    throw new MakeError('Something changed just as it started. Check your friends and try again.');
  }
  const found = await gameWithFriends(db, organiserId, gameId);
  if (!found) throw new Error('The game has gone');
  const { game, friends } = found;
  const photos = await gamePhotos(db, organiserId, gameId);

  const seen: Seen[] = [];
  for (let i = 0; i < friends.length; i += AT_ONCE) {
    // Settled, not raced: a failure must wait for the others, or their cost would go unrecorded.
    const results = await Promise.allSettled(
      friends.slice(i, i + AT_ONCE).map((f) =>
        lookAt(
          run,
          f,
          photos.filter((p) => p.friendId === f.id),
        ),
      ),
    );
    for (const r of results) {
      if (r.status === 'rejected') throw r.reason;
      seen.push(r.value);
    }
  }

  // Cutting out and writing don't need each other. Both finish before anything can fail the run, so
  // a sprite is never stored after the clean-up.
  const [cut, wrote] = await Promise.allSettled([
    cutSprites(gameId, seen),
    writeCast(run, game, friends, seen),
  ]);
  if (wrote.status === 'rejected') throw wrote.reason;
  if (cut.status === 'rejected') throw cut.reason;
  const sprites = cut.value;
  const written = wrote.value;
  const lines = await checkLines(run, {
    tone: game.tone,
    friends,
    typed: new Map([
      ['title', game.title],
      ['group', game.groupName],
      ...friends.map((f, i) => [`friend${i + 1}`, f.displayName] as const),
    ]),
    written: linesOf(written),
    combos: new Map(written.combos.map((c, i) => [`combo${i + 1}`, c.friends])),
  });

  const looks = seen.map((s) => s.look);
  const draft = assemble(game, friends, looks, sprites, written, lines);
  const stepId = await startStep(db, { gameId, runId, step: 'balance', mostUsd: 0 });
  const tuned = await tunePack(draft, {
    timeMs: Math.min(TUNE_MS, run.deadline - Date.now()),
  });
  await finishStep(db, stepId, { status: tuned ? 'succeeded' : 'failed', costUsd: 0 });
  if (!tuned) {
    throw new MakeError('We couldn’t make the battles fair this time. Please try again.');
  }
  await publishRun(db, runId, gameId, tuned.pack);
  // Left over from an earlier go.
  await deleteSprites(
    gameId,
    sprites.filter((s) => s !== null),
  ).catch(console.error);
}
