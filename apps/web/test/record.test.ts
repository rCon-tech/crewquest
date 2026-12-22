import { afterEach, describe, expect, it, vi } from 'vitest';
import { RECORD_KEY, parseRecord, saveResult, savedRecord } from '@/lib/record';

afterEach(() => vi.unstubAllGlobals());

describe('the win/loss record', () => {
  it('counts wins, losses and draws from the player’s side', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
    expect(parseRecord(savedRecord())).toEqual({ won: 0, lost: 0, drawn: 0 });
    for (const winner of [0, 0, 1, 'draw'] as const) saveResult(winner);
    expect(parseRecord(savedRecord())).toEqual({ won: 2, lost: 1, drawn: 1 });
    expect([...store.keys()]).toEqual([RECORD_KEY]);
  });

  it('treats damaged data as 0', () => {
    for (const bad of ['{', '[]', '7', '"x"', '{"won":-2,"lost":"9","drawn":1.5}'])
      expect(parseRecord(bad)).toEqual({ won: 0, lost: 0, drawn: 0 });
    expect(parseRecord('{"won":3}')).toEqual({ won: 3, lost: 0, drawn: 0 });
  });

  it('never breaks a battle when storage is blocked', () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
    expect(() => saveResult(0)).not.toThrow();
    expect(savedRecord()).toBeNull();
  });
});
