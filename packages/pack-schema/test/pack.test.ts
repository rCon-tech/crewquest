import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/thursday-lot.pack.json';
import {
  DEFAULT_CHART,
  CREW_TYPES,
  MOVE_LIBRARY,
  moveSchema,
  nameProblems,
  parsePack,
  textProblems,
} from '../src';

const clone = () => structuredClone(fixture) as any;
const errorsOf = (value: unknown) => {
  const result = parsePack(value);
  return result.ok ? [] : result.errors.map((e) => `${e.path}: ${e.message}`);
};

describe('fixture pack', () => {
  it('passes the schema', () => {
    expect(errorsOf(fixture)).toEqual([]);
  });

  it('has 8 invented friends', () => {
    expect(fixture.cast).toHaveLength(8);
  });
});

describe('pack rules', () => {
  it('rejects base stats off the budget', () => {
    const pack = clone();
    pack.cast[0].base.stamina += 10;
    expect(errorsOf(pack).join()).toMatch(/add up to 320/);
  });

  it('rejects an unknown library move', () => {
    const pack = clone();
    pack.cast[0].moves[1] = 'not-a-move';
    expect(errorsOf(pack).join()).toMatch(/unknown library move/);
  });

  it('needs a free damaging move', () => {
    const pack = clone();
    pack.cast[1].moves = ['lie-in', 'slow-burn', 'group-hug'];
    expect(errorsOf(pack).join()).toMatch(/free \(cost 0\)/);
  });

  it('rejects a partner who is not in the cast', () => {
    const pack = clone();
    pack.cast[2].signature.effects[0].partner = 'nobody';
    expect(errorsOf(pack).join()).toMatch(/not another castmate/);
  });

  it('rejects a combo with an unknown friend', () => {
    const pack = clone();
    pack.combos[0].members[1] = 'nobody';
    expect(errorsOf(pack).join()).toMatch(/unknown cast id/);
  });

  it('rejects fewer than 4 friends', () => {
    const pack = clone();
    pack.cast = pack.cast.slice(0, 3);
    pack.combos = [];
    expect(errorsOf(pack).length).toBeGreaterThan(0);
  });

  it('rejects a signature move that reuses a library id', () => {
    const pack = clone();
    pack.cast[0].signature.id = 'fun-fact';
    expect(errorsOf(pack).join()).toMatch(/is taken/);
  });
});

describe('names stay clear of the franchise', () => {
  it.each([
    'Bobmon',
    'Big Daymon',
    'Crewdex',
    'Pokéfriend',
    'Bobizard',
    'Tedakazam',
    'Pikachu Pete',
    'Shiny Sam',
  ])('rejects %s', (name) => {
    expect(nameProblems(name)).not.toEqual([]);
  });

  it.each(['Priya Planwell', 'Dev Duvetstorm', 'Abrahams', 'Tom Topshelf', 'Jo Wildcard'])(
    'allows %s',
    (name) => {
      expect(nameProblems(name)).toEqual([]);
    },
  );

  it('rejects a banned term in a bio', () => {
    expect(textProblems('Her Pokédex entry says it all')).not.toEqual([]);
    expect(textProblems('She evolved her plan over time')).toEqual([]);
  });

  it('applies to the pack title', () => {
    const pack = clone();
    pack.meta.title = 'Crewmon';
    expect(errorsOf(pack).join()).toMatch(/mon/);
  });
});

describe('move library', () => {
  it('every library move passes the move schema and has a unique id', () => {
    for (const move of MOVE_LIBRARY) expect(moveSchema.safeParse(move).success, move.id).toBe(true);
    expect(new Set(MOVE_LIBRARY.map((m) => m.id)).size).toBe(MOVE_LIBRARY.length);
  });

  it('every type has a free damaging move', () => {
    for (const t of CREW_TYPES) {
      expect(
        MOVE_LIBRARY.some((m) => m.type === t && m.cost === 0 && m.power > 0),
        t,
      ).toBe(true);
    }
  });
});

describe('default type chart', () => {
  it('every type is strong against 3, resisted by 3, weak to 3 and resists 3', () => {
    for (const t of CREW_TYPES) {
      expect(DEFAULT_CHART.strong[t]).toHaveLength(3);
      expect(DEFAULT_CHART.weak[t]).toHaveLength(3);
      const weakTo = CREW_TYPES.filter((a) => DEFAULT_CHART.strong[a].includes(t));
      const resists = CREW_TYPES.filter((a) => DEFAULT_CHART.weak[a].includes(t));
      expect(weakTo, `${t} weak to`).toHaveLength(3);
      expect(resists, `${t} resists`).toHaveLength(3);
      expect(DEFAULT_CHART.strong[t].some((d) => DEFAULT_CHART.weak[t].includes(d))).toBe(false);
    }
  });
});
