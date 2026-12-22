import { NextRequest, type NextFetchEvent } from 'next/server';
import { describe, expect, it } from 'vitest';
import { readFriend, readGame } from '@/lib/studio-input';
import proxy from '@/proxy';

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
}

const game = { title: ' Big Night ', groupName: 'The Lot', tone: 'roast' };

describe('game details', () => {
  it('are trimmed and accepted', () => {
    expect(readGame(form(game))).toEqual({
      ok: true,
      value: { title: 'Big Night', groupName: 'The Lot', tone: 'roast' },
    });
  });

  it.each([
    ['an empty title', { title: ' ' }],
    ['a long title', { title: 'x'.repeat(41) }],
    ['a banned title', { title: 'Lotmon' }],
    ['no group', { groupName: '' }],
    ['an unknown tone', { tone: 'savage' }],
  ])('are refused with %s', (_name, change) => {
    expect(readGame(form({ ...game, ...change })).ok).toBe(false);
  });
});

describe('a friend', () => {
  it('keeps answered prompts and one off-limits topic per line', () => {
    const read = readFriend(
      form({ displayName: 'Ash', knownFor: 'late', jokes: ' ', offLimits: 'work\n\n ex \nwork' }),
    );
    expect(read).toEqual({
      ok: true,
      value: {
        displayName: 'Ash',
        profile: { knownFor: 'late' },
        offLimits: ['work', 'ex'],
        drawnOnly: false,
      },
    });
  });

  it('is refused rather than losing part of an off-limits list', () => {
    const lines = Array.from({ length: 11 }, (_, i) => `topic ${i}`).join('\n');
    expect(readFriend(form({ displayName: 'Ash', offLimits: lines })).ok).toBe(false);
    expect(readFriend(form({ displayName: 'Ash', offLimits: 'x'.repeat(81) })).ok).toBe(false);
  });

  it('needs a description to be drawn from', () => {
    const drawn = { displayName: 'Ash', drawnOnly: 'on' };
    expect(readFriend(form(drawn)).ok).toBe(false);
    expect(readFriend(form({ ...drawn, look: 'red hair' })).ok).toBe(true);
  });
});

describe('without Clerk keys', () => {
  it('requests pass through instead of crashing', async () => {
    const res = await proxy(new NextRequest('http://localhost/studio'), {} as NextFetchEvent);
    expect(res?.headers.get('x-middleware-next')).toBe('1');
  });
});
