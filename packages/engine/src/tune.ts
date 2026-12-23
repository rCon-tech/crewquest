import {
  BASE_MAX,
  BASE_MIN,
  LIBRARY_BY_ID,
  MOVE_LIBRARY,
  parsePack,
  type CastMember,
  type Pack,
  type StatKey,
} from '@crewquest/pack-schema';
import { balanceReport, type BalanceReport } from './balance';
import { Rng } from './rng';
import { buildRuleset } from './ruleset';

/**
 * Nudges a written cast until it passes the balance gate. It changes base stats and signature power,
 * and swaps a library move only when numbers alone won't do. Types and words never change, so
 * everyone stays who they were written as.
 */

const SHIFT = 5;
const POWER_RANGE = [30, 95];
/** Few enough battles to be quick, so aim well inside the gate to allow for luck. */
const QUICK_BATTLES = 300;
const CLOSE_ENOUGH = 0.09;
/** Rounds of nudging before each move swap. */
const ROUNDS_A_SWAP = 8;
const SWAPS_TRIED = 6;

export type TuneResult = { pack: Pack; report: BalanceReport };

/**
 * Returns null if no passing version was found in the time given. Pauses between rounds, because a
 * server may be answering other requests on the same thread.
 */
export async function tunePack(
  start: Pack,
  { timeMs = 60_000, now = Date.now }: { timeMs?: number; now?: () => number } = {},
): Promise<TuneResult | null> {
  const pack = structuredClone(start);
  const deadline = now() + timeMs;
  const rng = new Rng(2026);
  for (let round = 1; now() < deadline; round++) {
    await new Promise((resume) => setTimeout(resume));
    const quick = tryOut(pack, round * 1000);
    if (!quick) {
      if (!dropHeal(pack)) return null;
      continue;
    }
    if (quick.problems.length === 0 && unevenness(quick) < CLOSE_ENOUGH) {
      const report = tryOut(pack, 2026, 2000);
      if (report?.problems.length === 0 && parsePack(pack).ok) return { pack, report };
    }
    if (round % ROUNDS_A_SWAP === 0) swapMove(pack, quick, rng);
    else for (const member of pack.cast) nudge(member, strength(member, quick));
  }
  return null;
}

/** Null if a battle never ended, which happens when both sides can heal faster than they're hurt. */
function tryOut(pack: Pack, seed: number, battles = QUICK_BATTLES): BalanceReport | null {
  try {
    return balanceReport(buildRuleset(pack), battles, seed);
  } catch {
    return null;
  }
}

const unevenness = (report: BalanceReport) =>
  Math.max(...Object.values(report.members).map((m) => Math.abs(m.rate - 0.5)));

const heals = (id: string) => LIBRARY_BY_ID.get(id)!.effects.some((e) => e.kind === 'heal');

/** Swaps the healing move of whoever has the most Stamina to heal for an attack. */
function dropHeal(pack: Pack): boolean {
  const [healer] = pack.cast
    .filter((c) => c.moves.some(heals))
    .sort((a, b) => b.base.stamina - a.base.stamina);
  if (!healer) return false;
  healer.moves = withAttacks(healer, heals).moves;
  return true;
}

/** The same character with an attack in place of each library move that `swap` picks. */
export function withAttacks(member: CastMember, swap: (id: string) => boolean): CastMember {
  const moves = [...member.moves];
  moves.forEach((id, i) => {
    if (!swap(id)) return;
    const spare = MOVE_LIBRARY.filter((m) => m.power > 0 && m.power < 100 && !moves.includes(m.id));
    moves[i] = (
      spare.find((m) => m.cost > 0 && member.types.some((t) => t === m.type)) ?? spare[0]
    ).id;
  });
  return { ...member, moves };
}

/** Tries a few different library moves on whoever is furthest from even, and keeps the best. */
function swapMove(pack: Pack, quick: BalanceReport, rng: Rng): void {
  const index = pack.cast.reduce(
    (worst, c, i) =>
      Math.abs(strength(c, quick)) > Math.abs(strength(pack.cast[worst], quick)) ? i : worst,
    0,
  );
  const member = pack.cast[index];
  const original = member.moves;
  let best = { moves: original, uneven: unevenness(quick) };
  for (let i = 0; i < SWAPS_TRIED; i++) {
    const moves = [...original];
    moves[rng.int(0, moves.length - 1)] = MOVE_LIBRARY[rng.int(0, MOVE_LIBRARY.length - 1)].id;
    member.moves = moves;
    if (moves.filter((id) => LIBRARY_BY_ID.get(id)!.power === 0).length > 1) continue;
    if (!parsePack(pack).ok) continue;
    const report = tryOut(pack, i);
    if (report && unevenness(report) < best.uneven) best = { moves, uneven: unevenness(report) };
  }
  member.moves = best.moves;
}

/** How far above (or below) an even win rate someone is, blaming them for an over-strong type too. */
function strength(member: CastMember, report: BalanceReport): number {
  const own = report.members[member.id].rate - 0.5;
  const type = Math.max(...member.types.map((t) => (report.types[t]?.rate ?? 0.5) - 0.57));
  return type > 0 ? own + type : own;
}

function nudge(member: CastMember, over: number): void {
  const steps = Math.min(4, Math.round(Math.abs(over) * 25));
  for (let i = 0; i < steps; i++) {
    if (over > 0) weaken(member);
    else strengthen(member);
  }
}

const STRONG_STATS = ['banter', 'stamina', 'composure'] as const;

/** Initiative wins fewer battles than the other three, so points moved into it cost strength. */
function weaken(member: CastMember): void {
  const from = STRONG_STATS.reduce((a, b) => (member.base[b] > member.base[a] ? b : a));
  shift(member, from, 'initiative');
  power(member, -SHIFT);
}

function strengthen(member: CastMember): void {
  const to = STRONG_STATS.reduce((a, b) => (member.base[b] < member.base[a] ? b : a));
  shift(member, 'initiative', to);
  power(member, SHIFT);
}

function shift(member: CastMember, from: StatKey, to: StatKey): void {
  const by = Math.min(SHIFT, member.base[from] - BASE_MIN, BASE_MAX - member.base[to]);
  member.base[from] -= by;
  member.base[to] += by;
}

function power(member: CastMember, by: number): void {
  const { signature } = member;
  if (signature.power === 0) return;
  signature.power = Math.min(POWER_RANGE[1], Math.max(POWER_RANGE[0], signature.power + by));
}
