import { expect, it } from 'vitest';
import { FINALISTS, parsePack } from '@crewquest/pack-schema';
import fixture from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import {
  buildRuleset,
  foundOn,
  levelCap,
  levelUp,
  simulateBattle,
  START_LEVEL,
  storyBattle,
  type CrewMember,
  type Fight,
} from '../src';

/** Whole stories played for each friend you can start with. */
const STORIES = 40;

/**
 * Plays the demo story from start to finish as someone who never picks a crew with care. The Normal
 * CPU slips up half the time, so a person should do better than it does here.
 */
it('every battle in a story can be won, and is worth fighting', async () => {
  const parsed = parsePack(fixture);
  if (!parsed.ok || !parsed.pack.story) throw new Error('no story');
  const { pack } = parsed;
  const story = parsed.pack.story;
  const rules = buildRuleset(pack);
  const towns = story.towns.length;
  const tally = new Map<string, { won: number; tries: number; most: number; turns: number[]; level: number }>(); // prettier-ignore
  const starts: number[] = [];

  for (const { id: starter } of pack.cast) {
    // Vitest gives up on a test that never lets it get a word in.
    await new Promise((done) => setImmediate(done));
    let firsts = 0;
    let fights = 0;
    for (let run = 0; run < STORIES; run++) {
      let crew: CrewMember[] = [{ id: starter, level: START_LEVEL }];
      let beaten = 0;
      const play = (fight: Fight, called: string) => {
        const t = tally.get(called) ?? { won: 0, tries: 0, most: 0, turns: [], level: 0 };
        tally.set(called, t);
        // The three highest, as a player would have it.
        const team = [...crew].sort((a, b) => b.level - a.level).slice(0, 3);
        for (let losses = 0; ; losses++) {
          const b = storyBattle(rules, story, fight, { team, starter, losses });
          const end = simulateBattle(b.rules, [b.team, b.foes], run * 977 + losses * 31 + fights);
          t.turns.push(end.turns);
          if (losses === 0) {
            t.tries++;
            fights++;
            t.level += team[0].level;
          }
          t.most = Math.max(t.most, losses);
          if (end.state.phase.kind === 'over' && end.state.phase.winner === 0) {
            if (losses === 0) {
              t.won++;
              firsts++;
            }
            break;
          }
          if (losses > 30) throw new Error(`${called} can’t be won with ${starter}`);
        }
        const cap = levelCap(towns, beaten);
        crew = crew.map((c) => ({ ...c, level: levelUp(c.level, cap, team.includes(c)) }));
      };
      play({ kind: 'rival', again: false }, 'rival');
      for (let road = 0; road < towns; road++) {
        for (const friend of foundOn(
          story,
          road,
          crew.map((c) => c.id),
        )) {
          play({ kind: 'found', road, friend }, `${road + 1} found`);
          const level = Math.max(START_LEVEL, Math.min(...crew.map((c) => c.level)));
          crew.push({ id: friend, level });
        }
        play({ kind: 'challenger', road }, `${road + 1} road`);
        play({ kind: 'leader', town: road }, `${road + 1} leader`);
        beaten++;
      }
      play({ kind: 'rival', again: true }, 'rival again');
      for (let index = 0; index < FINALISTS; index++) {
        play({ kind: 'finalist', index }, `final ${index + 1}`);
      }
      play({ kind: 'champion' }, 'champion');
      expect(crew).toHaveLength(pack.cast.length);
    }
    starts.push(firsts / fights);
  }
  const rows = [...tally].map(([called, t]) => ({
    battle: called,
    'your level': Math.round(t.level / t.tries),
    'won first time': Math.round((100 * t.won) / t.tries),
    'most losses': t.most,
    'usual turns': t.turns.sort((a, b) => a - b)[Math.floor(t.turns.length / 2)],
    'long ones': `${Math.round((100 * t.turns.filter((n) => n > 40).length) / t.turns.length)}%`,
  }));
  console.table(rows);
  console.log('won first time, by first pick', starts.map((s) => Math.round(s * 100)).join(' '));
  for (const row of rows) {
    expect(row['won first time'], row.battle).toBeGreaterThan(35);
    expect(row['most losses'], row.battle).toBeLessThan(8);
  }
  for (const s of starts) expect(s).toBeGreaterThan(0.55);
  const leaders = rows.filter((r) => /leader|final|champion/.test(r.battle));
  const average = leaders.reduce((sum, r) => sum + r['won first time'], 0) / leaders.length;
  expect(average).toBeLessThan(85);
});
