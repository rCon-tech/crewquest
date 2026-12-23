import { expect, it } from 'vitest';
import { friendsAt, parsePack } from '@crewquest/pack-schema';
import fixture from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import { buildRuleset, simulateBattle, storyBattle, storyRules, type Fight } from '../src';

/** For each friend at each battle, which comes to over 20,000 in all. */
const BATTLES = 200;

/**
 * Plays every battle of the demo story as every friend, picking a crew at random from whoever is back
 * by then. The Normal CPU slips up half the time, so a person should do better than it does here.
 */
it('every battle in a story can be won, and is worth fighting', async () => {
  const parsed = parsePack(fixture);
  if (!parsed.ok || !parsed.pack.story) throw new Error('no story');
  const { pack } = parsed;
  const story = parsed.pack.story;
  const base = buildRuleset(pack);
  const table: Record<string, Record<string, string>> = {};
  const all: { rate: number; second: number }[] = [];
  let turns = 0;
  let played = 0;
  for (const { id: me } of pack.cast) {
    // Vitest gives up on a test that never lets it get a word in.
    await new Promise((done) => setImmediate(done));
    const crew = [...new Set([me, story.companion])];
    story.stops.forEach((stop, at) => {
      const glowing = at === story.stops.length - 1;
      const rules = storyRules(base, me, glowing);
      const fights: Fight[] = [
        ...stop.lookouts.map((_, index) => ({ kind: 'lookout' as const, index })),
        { kind: 'boss' },
      ];
      fights.forEach((fight, n) => {
        const rate = (losses: number) => {
          let won = 0;
          for (let i = 0; i < BATTLES; i++) {
            const others = crew.filter((id) => id !== me);
            const team = [me];
            while (team.length < 3 && others.length > 0) {
              team.push(others.splice((i * 7 + team.length * 3) % others.length, 1)[0]);
            }
            const sides = storyBattle(story, at, fight, {
              me,
              team,
              glowing,
              losses,
              rattled: fight.kind === 'boss' && i % 2 === 0,
            });
            const end = simulateBattle(rules, [sides.team, sides.foes], i * 31 + at);
            turns += end.turns;
            played++;
            if (end.state.phase.kind === 'over' && end.state.phase.winner === 0) won++;
          }
          return won / BATTLES;
        };
        const result = { rate: rate(0), second: rate(2) };
        all.push(result);
        (table[me] ??= {})[`${at + 1}${fight.kind === 'boss' ? ' boss' : `.${n + 1}`}`] =
          `${Math.round(result.rate * 100)} / ${Math.round(result.second * 100)}`;
        const friend = friendsAt(stop)[n];
        if (!crew.includes(friend)) crew.push(friend);
      });
    });
  }
  console.log('% won at the first try / after losing twice');
  console.table(table);
  console.log(`average turns ${(turns / played).toFixed(1)}`);
  const average = all.reduce((sum, r) => sum + r.rate, 0) / all.length;
  expect(average).toBeGreaterThan(0.6);
  expect(average).toBeLessThan(0.85);
  expect(Math.min(...all.map((r) => r.rate))).toBeGreaterThan(0.15);
  expect(Math.min(...all.map((r) => r.second))).toBeGreaterThan(0.75);
});
