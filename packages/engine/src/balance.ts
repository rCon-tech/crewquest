import { CREW_TYPES, type CrewType } from '@crewquest/pack-schema';
import { TEAM_SIZE } from './engine';
import { Rng } from './rng';
import type { Ruleset } from './ruleset';
import { simulateBattle } from './simulate';

/** The balance gate every generated cast must pass (design doc, generation step 5). */
export const MAX_TYPE_WIN_RATE = 0.6;
export const MEMBER_WIN_RANGE: [number, number] = [0.35, 0.65];

export interface BalanceReport {
  battles: number;
  draws: number;
  averageTurns: number;
  /** Win rate of each type, counting only battles where exactly one side has it. */
  types: Partial<Record<CrewType, { won: number; played: number; rate: number }>>;
  members: Record<string, { won: number; played: number; rate: number }>;
  /** Plain-language reasons the cast fails the gate. Empty means it passes. */
  problems: string[];
}

/** Plays `battles` random 3v3 CPU battles from the cast and reports win rates. */
export function balanceReport(rules: Ruleset, battles = 2000, seed = 2026): BalanceReport {
  const ids = [...rules.cast.keys()];
  const rng = new Rng(seed);
  const size = Math.min(TEAM_SIZE, Math.floor(ids.length / 2));
  const types = new Map<CrewType, { won: number; played: number }>(
    CREW_TYPES.map((t) => [t, { won: 0, played: 0 }]),
  );
  const members = new Map(ids.map((id) => [id, { won: 0, played: 0 }]));
  let draws = 0;
  let turns = 0;

  for (let i = 0; i < battles; i++) {
    const pool = [...ids];
    const pick = () => pool.splice(rng.int(0, pool.length - 1), 1)[0];
    const teams: [string[], string[]] = [
      Array.from({ length: size }, pick),
      Array.from({ length: size }, pick),
    ];
    const { state, turns: t } = simulateBattle(rules, teams, seed + i);
    turns += t;
    if (state.phase.kind !== 'over' || state.phase.winner === 'draw') {
      draws++;
      continue;
    }
    const winner = state.phase.winner;
    const typesOf = (side: 0 | 1) =>
      new Set(teams[side].flatMap((id) => rules.cast.get(id)!.types));
    const sides = [typesOf(0), typesOf(1)];
    for (const t of CREW_TYPES) {
      const on = [sides[0].has(t), sides[1].has(t)];
      if (on[0] === on[1]) continue;
      const tally = types.get(t)!;
      tally.played++;
      if (on[winner]) tally.won++;
    }
    teams.forEach((team, side) =>
      team.forEach((id) => {
        const tally = members.get(id)!;
        tally.played++;
        if (side === winner) tally.won++;
      }),
    );
  }

  const withRate = (t: { won: number; played: number }) => ({
    ...t,
    rate: t.played ? t.won / t.played : 0,
  });
  const report: BalanceReport = {
    battles,
    draws,
    averageTurns: turns / battles,
    types: Object.fromEntries(
      [...types].filter(([, v]) => v.played > 0).map(([k, v]) => [k, withRate(v)]),
    ),
    members: Object.fromEntries([...members].map(([k, v]) => [k, withRate(v)])),
    problems: [],
  };
  for (const [t, v] of Object.entries(report.types)) {
    if (v.played >= 50 && v.rate > MAX_TYPE_WIN_RATE) {
      report.problems.push(`${t} wins ${Math.round(v.rate * 100)}% of its battles`);
    }
  }
  for (const [id, v] of Object.entries(report.members)) {
    if (v.rate < MEMBER_WIN_RANGE[0] || v.rate > MEMBER_WIN_RANGE[1]) {
      report.problems.push(`${id} wins ${Math.round(v.rate * 100)}% of its battles`);
    }
  }
  return report;
}
