import { parsePack, type Pack } from '@crewquest/pack-schema';
import fixture from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import { buildRuleset } from '../src';

export function fixturePack(edit?: (pack: Pack) => void): Pack {
  const raw = structuredClone(fixture) as unknown as Pack;
  edit?.(raw);
  const parsed = parsePack(raw);
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
  return parsed.pack;
}

export const rules = (edit?: (pack: Pack) => void) => buildRuleset(fixturePack(edit));
