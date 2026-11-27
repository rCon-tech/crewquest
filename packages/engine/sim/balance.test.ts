import { expect, it } from 'vitest';
import { parsePack } from '@crewquest/pack-schema';
import fixture from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import { balanceReport, buildRuleset } from '../src';

const BATTLES = Number(process.env.SIM_BATTLES ?? 4000);

/** The balance gate on the fixture pack: no type over 60%, every friend between 35% and 65%. */
it(`the fixture cast passes the balance gate over ${BATTLES} battles`, () => {
  const parsed = parsePack(fixture);
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
  const report = balanceReport(buildRuleset(parsed.pack), BATTLES);
  const pct = (r: number) => `${Math.round(r * 100)}%`;
  console.table(Object.fromEntries(Object.entries(report.types).map(([k, v]) => [k, pct(v.rate)])));
  console.table(
    Object.fromEntries(Object.entries(report.members).map(([k, v]) => [k, pct(v.rate)])),
  );
  console.log(`average turns ${report.averageTurns.toFixed(1)}, draws ${report.draws}`);
  expect(report.problems).toEqual([]);
});
