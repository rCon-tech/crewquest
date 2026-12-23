import { parsePack, TOWN_LOOKS, type Story } from '@crewquest/pack-schema';
import demo from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import { describe, expect, it } from 'vitest';
import { at, mapIds, mapOf, route, solid } from '@/lib/world/maps';

const parsed = parsePack(demo);
if (!parsed.ok || !parsed.pack.story) throw new Error('the demo has no story');
const { story } = parsed.pack;

/** The demo with as many towns as asked for, all with one look, so every layout gets used. */
const stretched = (towns: number, look: (typeof TOWN_LOOKS)[number]): Story => ({
  ...story!,
  towns: Array.from({ length: towns }, (_, i) => ({ ...story!.towns[i % 5], look })),
});

describe('the map', () => {
  it('lets you reach every door, person, sign and way out', () => {
    for (const s of [story!, stretched(8, 'village'), stretched(8, 'seaside')]) {
      for (const id of mapIds(s)) {
        const map = mapOf(s, id);
        const people = new Set(map.people.map(at));
        const blocked = (spot: { x: number; y: number }) => people.has(at(spot));
        const ways = [...map.exits.keys()].map((k) => k.split(',').map(Number));
        const [startX, startY] = ways.at(-1)!;
        const inward = [[0, 1], [0, -1]].map(([x, y]) => ({ x: startX + x, y: startY + y })).find((p) => !solid(map, p))!; // prettier-ignore
        const goals = [
          ...map.people,
          ...map.buildings.map((b) => b.door),
          ...[...map.signs.keys(), ...map.exits.keys()].map((k) => {
            const [x, y] = k.split(',').map(Number);
            return { x, y };
          }),
        ];
        for (const goal of goals) {
          const steps = route(map, inward, goal, blocked);
          expect(steps.length > 0 || at(goal) === at(inward), `${id} ${at(goal)}`).toBe(true);
        }
        for (const p of map.people) expect(solid(map, p), `${id} ${p.role}`).toBe(false);
        for (const row of map.tiles) expect(row, id).toHaveLength(map.w);
      }
    }
  });

  it('brings you out somewhere you can stand, and back the way you came', () => {
    for (const id of mapIds(story!)) {
      for (const [from, exit] of mapOf(story!, id).exits) {
        const next = mapOf(story!, exit.to);
        expect(solid(next, exit.at), `${id} ${from} to ${exit.to}`).toBe(false);
        expect(next.exits.has(at(exit.at))).toBe(false);
        expect([...next.exits.values()].some((e) => e.to === id)).toBe(true);
      }
    }
  });

  it('makes you go through the long grass and past whoever is on the road', () => {
    for (let n = 0; n <= story!.towns.length; n++) {
      const map = mapOf(story!, `road-${n}`);
      const bottom = { x: map.tiles[map.h - 2].indexOf('='), y: map.h - 2 };
      const top = { x: map.tiles[1].indexOf('='), y: 1 };
      const grass = (s: { x: number; y: number }) => map.tiles[s.y][s.x] === '"';
      expect(route(map, bottom, top, grass)).toEqual([]);
      const [them] = map.people;
      const seen = (s: { x: number; y: number }) => s.y === them.y && s.x <= them.x;
      expect(route(map, bottom, top, seen)).toEqual([]);
    }
  });
});
