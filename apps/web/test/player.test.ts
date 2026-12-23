import { buildRuleset, simulateBattle, startBattle, type BattleEvent } from '@crewquest/engine';
import { parsePack } from '@crewquest/pack-schema';
import demo from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pickFoes } from '@/lib/foes';
import { narrate } from '@/lib/narrate';
import { findPack, loadPack } from '@/lib/packs';

const parsed = parsePack(demo);
if (!parsed.ok) throw new Error('fixture invalid');
const pack = parsed.pack;
const rules = buildRuleset(pack);

const fakeFetch = (status: number, body: unknown) =>
  (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('loading a game', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('has the test game everywhere but the live site', async () => {
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(await findPack('demo')).not.toBeNull();
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(await findPack('demo')).toBeNull();
  });

  it('serves the test game and nothing else without a database', async () => {
    expect(await findPack('demo')).not.toBeNull();
    expect(await findPack('someone-elses-game')).toBeNull();
    expect(await findPack('../../etc/passwd')).toBeNull();
  });

  it('validates a pack before playing it', async () => {
    expect((await loadPack('demo', fakeFetch(200, demo))).kind).toBe('ok');
    const broken = { ...demo, cast: demo.cast.slice(0, 2) };
    expect((await loadPack('demo', fakeFetch(200, broken))).kind).toBe('invalid');
    expect((await loadPack('nope', fakeFetch(404, {}))).kind).toBe('missing');
  });
});

describe('the CPU team', () => {
  it('is 3 friends the player did not pick, and the same for the same seed', () => {
    const team = ['priya', 'dev', 'jo'];
    const foes = pickFoes(pack, team, 99);
    expect(foes).toHaveLength(3);
    expect(foes.some((id) => team.includes(id))).toBe(false);
    expect(pickFoes(pack, team, 99)).toEqual(foes);
  });
});

describe('battle text', () => {
  it('has a line for the start and the end of a battle, and never throws', () => {
    const start = startBattle(rules, [['priya'], ['tom']], 1);
    expect(narrate(start.events[0], start.state, rules)).toBe('Their Tomelier steps up!');
    const { state } = simulateBattle(
      rules,
      [
        ['priya', 'dev', 'jo'],
        ['sam', 'tom', 'ade'],
      ],
      4,
    );
    const win: BattleEvent = { kind: 'win', winner: 0 };
    expect(narrate(win, state, rules)).toBe('You win!');
  });

  it('uses no franchise words', () => {
    const start = startBattle(
      rules,
      [
        ['marcus', 'niamh'],
        ['tom', 'sam'],
      ],
      1,
    );
    const all: BattleEvent[] = [
      { kind: 'move', side: 0, moveId: 'leg-day-legend' },
      { kind: 'damage', side: 1, amount: 9, hp: 1, effectiveness: 2, streak: 0 },
      { kind: 'status', side: 1, status: 'asleep' },
      { kind: 'faint', side: 1 },
    ];
    for (const e of all)
      expect(narrate(e, start.state, rules) ?? '').not.toMatch(/pok|faint|trainer|wild/i);
  });
});
