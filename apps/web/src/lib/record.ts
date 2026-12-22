import type { Side } from '@crewquest/engine';

/** Finished battles on this phone. Nothing here is sent anywhere. */
export type BattleRecord = { won: number; lost: number; drawn: number };

export const RECORD_KEY = 'crewquest.record.v1';

const count = (v: unknown) => (Number.isSafeInteger(v) && (v as number) > 0 ? (v as number) : 0);

/** Reads a saved record. Anything missing or damaged counts as 0. */
export function parseRecord(saved: string | null): BattleRecord {
  let data: Partial<Record<keyof BattleRecord, unknown>> | null = null;
  try {
    data = JSON.parse(saved ?? 'null');
  } catch {
    // Damaged: start again from 0.
  }
  return { won: count(data?.won), lost: count(data?.lost), drawn: count(data?.drawn) };
}

/** The saved text, or null if there's none or the browser blocks storage. */
export function savedRecord(): string | null {
  try {
    return localStorage.getItem(RECORD_KEY);
  } catch {
    return null;
  }
}

/** Adds one finished battle. The player is always side 0. */
export function saveResult(winner: Side | 'draw') {
  const record = parseRecord(savedRecord());
  record[winner === 0 ? 'won' : winner === 1 ? 'lost' : 'drawn'] += 1;
  try {
    localStorage.setItem(RECORD_KEY, JSON.stringify(record));
  } catch {
    // Storage is full or blocked. The battle still finishes, it just isn't counted.
  }
}
