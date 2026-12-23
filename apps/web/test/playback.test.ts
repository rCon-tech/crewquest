import {
  buildRuleset,
  chooseAction,
  chooseReplacement,
  playTurn,
  replaceFainted,
  Rng,
  startBattle,
  type BattleEvent,
  type BattleState,
} from '@crewquest/engine';
import { parsePack } from '@crewquest/pack-schema';
import demo from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import { describe, expect, it } from 'vitest';
import { applyEvent, emptyStage, playback, viewOf, type View } from '@/lib/playback';

const parsed = parsePack(demo);
if (!parsed.ok) throw new Error('fixture invalid');
const rules = buildRuleset(parsed.pack);
const TEAMS: [string[], string[]] = [
  ['marcus', 'niamh', 'jo'],
  ['priya', 'dev', 'sam'],
];

/** Everything the bars show. The turns left on a status aren't an event, so they catch up after. */
const bars = (v: View) => ({
  ...v,
  battlers: v.battlers.map((team, side) =>
    team.map((b, i) => ({
      hp: b.hp,
      status: b.hp > 0 ? b.status : null,
      // A streak or raised stat means nothing once someone is out or on the bench.
      ...(b.hp > 0 && v.active[side] === i ? { streak: b.streak, stages: b.stages } : {}),
    })),
  ),
});

function* battle(seed: number) {
  const rng = new Rng(seed);
  const random = () => rng.next();
  let { state } = startBattle(rules, TEAMS, seed);
  while (state.phase.kind !== 'over') {
    const before: BattleState = state;
    let events: BattleEvent[];
    if (before.phase.kind === 'replace') {
      const side = before.phase.sides[0];
      const pick = chooseReplacement(rules, before, side, 'normal', random);
      ({ state, events } = replaceFainted(rules, before, side, pick));
    } else {
      ({ state, events } = playTurn(rules, before, [
        chooseAction(rules, before, 0, 'normal', random),
        chooseAction(rules, before, 1, 'normal', random),
      ]));
    }
    yield { before, after: state, events };
  }
}

describe('playing a turn back', () => {
  it('always ends with the bars where the engine says they are', () => {
    for (let seed = 0; seed < 60; seed++) {
      for (const { before, after, events } of battle(seed)) {
        const end = events.reduce(applyEvent, viewOf(before));
        expect(bars(end)).toEqual(bars(viewOf(after)));
        const steps = playback(rules, viewOf(before), after, events);
        expect(steps.length).toBeGreaterThan(0);
        for (const s of steps) expect(s.ms).toBeGreaterThan(0);
        for (const s of steps) expect(s.text ?? '').not.toMatch(/undefined|null|NaN/);
      }
    }
  });

  it('brings each side on in turn at the start', () => {
    const { state, events } = startBattle(rules, TEAMS, 1);
    const steps = playback(rules, emptyStage(state), state, events);
    expect(steps.map((s) => s.view.up)).toEqual([
      [false, true],
      [true, true],
    ]);
  });

  it('reads out the move, then lands it, and only then takes the stamina', () => {
    const { state } = startBattle(rules, TEAMS, 1);
    const before = viewOf(state);
    const steps = playback(rules, before, state, [
      { kind: 'energy', side: 0, change: -2, energy: 0 },
      { kind: 'move', side: 0, moveId: rules.cast.get('marcus')!.signature.id },
      { kind: 'damage', side: 1, amount: 60, hp: 40, effectiveness: 1, streak: 0 },
    ]);
    expect(steps.map((s) => s.cue?.kind)).toEqual(['close-up', 'attack', 'hit']);
    expect(steps[0].text).toContain('Marcus Maxlift uses');
    expect(steps[1].view.battlers[1][0].hp).toBe(before.battlers[1][0].hp);
    expect(steps[2].view.battlers[1][0].hp).toBe(40);
  });

  it('names whoever was out at the time, not who is out by the end', () => {
    const { state } = startBattle(rules, TEAMS, 1);
    const after = structuredClone(state);
    after.teams[0].active = 1;
    const [out, on] = playback(rules, viewOf(state), after, [
      { kind: 'withdraw', side: 0, index: 0 },
      { kind: 'send-out', side: 0, index: 1 },
    ]);
    expect(out.text).toContain('Marcus');
    expect(out.view.up[0]).toBe(false);
    expect(on.text).toContain('Niamh');
  });
});
