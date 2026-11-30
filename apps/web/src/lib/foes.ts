import type { Pack } from '@crewquest/pack-schema';

/** The CPU's team: 3 friends you didn't pick, or any 3 if the cast is too small for that. */
export function pickFoes(pack: Pack, team: string[], seed: number): string[] {
  const ids = pack.cast.map((c) => c.id);
  const rest = ids.filter((id) => !team.includes(id));
  const pool = rest.length >= team.length ? rest : ids;
  const shuffled = [...pool];
  let s = seed;
  for (let i = shuffled.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1103515245) + 12345) | 0;
    const j = Math.abs(s) % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, team.length);
}
