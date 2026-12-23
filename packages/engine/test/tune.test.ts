import { parsePack } from '@crewquest/pack-schema';
import { expect, it } from 'vitest';
import { balanceReport, buildRuleset, tunePack } from '../src';
import { fixturePack } from './helpers';

const lopsided = () =>
  fixturePack((pack) => {
    pack.cast = pack.cast.slice(0, 5);
    pack.combos = [];
    delete pack.story; // It needs the whole crew.
    pack.cast[2].signature.effects = [];
    pack.cast[0].base = { stamina: 120, banter: 120, composure: 40, initiative: 40 };
    pack.cast[0].signature.power = 95;
    pack.cast[1].base = { stamina: 40, banter: 40, composure: 120, initiative: 120 };
  });

it('makes a lopsided cast fair without rewriting anyone', { timeout: 60_000 }, async () => {
  const pack = lopsided();
  expect(balanceReport(buildRuleset(pack), 500).problems).not.toEqual([]);
  const tuned = await tunePack(pack);
  expect(tuned?.report.problems).toEqual([]);
  expect(parsePack(tuned!.pack).ok).toBe(true);
  const words = (p: typeof pack) =>
    p.cast.map((c) => [c.name, c.bio, c.types, c.signature.name, c.signature.effects]);
  expect(words(tuned!.pack)).toEqual(words(pack));
});

it('gives up when its time runs out', async () => {
  expect(await tunePack(lopsided(), { timeMs: 0 })).toBeNull();
});
