import {
  addFriend,
  createGame,
  ensureOrganiser,
  gameWithFriends,
  latestRun,
  schema,
  publishedPack,
  startReadRun,
  startRun,
  startStoryRun,
  waitingDraft,
} from '@crewquest/db';
import { memoryDb } from '@crewquest/db/test/memory';
import { buildRuleset, balanceReport } from '@crewquest/engine';
import { STAT_BUDGET, TOWNS } from '@crewquest/pack-schema';
import demo from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { movesFrom, statsFrom, tidyWritten, type Written } from '@/lib/make/assemble';
import { plainLine, ruleProblems } from '@/lib/make/check-lines';
import {
  Budget,
  costOf,
  monthLimitUsd,
  mostItCouldCost,
  READ_LIMIT_USD,
  RUN_LIMIT_USD,
  STORY_LIMIT_USD,
} from '@/lib/make/cost';
import { readContext, type Draft, type Source } from '@/lib/make/read';
import { makeGame } from '@/lib/make/run';
import { CONTEXT_MAX } from '@/lib/context/open';
import { makeStory } from '@/lib/make/story';
import { aFinale, aPlan, aStart, aTown } from './a-story';

const NAMES = ['Ash', 'Bo', 'Cy', 'Di', 'Ed'];
const TYPES = ['smarts', 'muscle', 'chaos', 'chill', 'charm'] as const;

function written(change: (w: Written) => void = () => {}): Written {
  const w: Written = {
    cast: NAMES.map((name, i) => ({
      friend: i + 1,
      name: `${name} Bravo`,
      bio: `The one who always turns up as ${name}.`,
      types: [TYPES[i]],
      ratings: { stamina: 5, banter: 9, composure: 3, initiative: 6 },
      library_moves: ['nudge', 'plot-twist', 'big-entrance'],
      signature: {
        name: `${name} Special`,
        flavour: 'Nobody else can.',
        type: TYPES[i],
        does: 'big_hit',
      },
      glow_up: { name: `Mighty ${name}`, bio: 'The same, but more so.' },
    })),
    combos: [{ friends: [1, 2], name: 'Double Act', flavour: 'Both at once.', type: 'hype' }],
  };
  change(w);
  return w;
}

describe('putting a pack together', () => {
  it('always gives legal stats and moves', () => {
    for (const ratings of [
      { stamina: 10, banter: 1, composure: 1, initiative: 1 },
      { stamina: 99, banter: -5, composure: 3, initiative: 7 },
      { stamina: 5, banter: 5, composure: 5, initiative: 5 },
    ]) {
      const stats = Object.values(statsFrom(ratings));
      expect(stats.reduce((a, b) => a + b, 0)).toBe(STAT_BUDGET);
      expect(Math.min(...stats)).toBeGreaterThanOrEqual(40);
      expect(Math.max(...stats)).toBeLessThanOrEqual(120);
    }
    expect(movesFrom(['wink', 'plot-twist', 'nudge'], ['charm'])).toEqual([
      'wink',
      'plot-twist',
      'nudge',
    ]);
    // No free attack, two that only heal, and a repeat.
    const mended = movesFrom(['lie-in', 'lie-in', 'group-hug'], ['chill']);
    expect(mended).toEqual(['shrug', 'lie-in', 'slow-burn']);
  });

  it('refuses a cast with someone missing, and drops impossible combos', () => {
    expect(() =>
      tidyWritten(
        written((w) => w.cast.pop()),
        5,
      ),
    ).toThrow(/Friend 5/);
    const w = written((w) => {
      w.combos.push({ ...w.combos[0], friends: [3, 3] }, { ...w.combos[0], friends: [1, 9] });
    });
    expect(tidyWritten(w, 5).combos).toHaveLength(1);
  });

  it('spots lines that break a rule a program can check', () => {
    const lines = new Map([
      ['1.name', 'Ashmon'],
      ['2.name', 'Same Name'],
      ['3.name', 'same name'],
      ['1.bio', 'Short'],
      ['combo1.name', 'Fine'],
    ]);
    const bad = (ids: string[]) => ruleProblems(lines, ids).map((p) => p.line);
    expect(bad([...lines.keys()])).toEqual(['1.name', '3.name', '1.bio']);
    // A rewrite that copies a later character's name is caught too.
    expect(bad(['2.name'])).toEqual(['2.name']);
  });

  it('has plain lines that pass every rule', () => {
    const parts = [
      'name',
      'bio',
      'signature.name',
      'signature.flavour',
      'glow_up.name',
      'glow_up.bio',
    ];
    const ids = Array.from({ length: 12 }, (_, i) => parts.map((p) => `${i + 1}.${p}`)).flat();
    ids.push('combo1.name', 'combo1.flavour');
    const lines = new Map(ids.map((id) => [id, plainLine(id)]));
    expect(ruleProblems(lines, ids)).toEqual([]);
  });
});

describe('the cost guard', () => {
  it('stops before a call that could pass the limit, and hands back what wasn’t used', () => {
    const budget = new Budget(3);
    expect(budget.hold(2)).toBe(true);
    expect(budget.hold(2)).toBe(false);
    budget.settle(2, 0.5);
    expect(budget.hold(2)).toBe(true);
  });

  it('counts an attempt another model took over from', () => {
    const tokens = { input_tokens: 1_000_000, output_tokens: 1_000_000 };
    const usage = (types: string[]) =>
      ({ ...tokens, iterations: types.map((type) => ({ type, ...tokens })) }) as never;
    expect(costOf(usage(['message']))).toBe(24);
    expect(costOf(usage(['message', 'fallback_message']))).toBe(54);
    expect(costOf({ ...tokens, iterations: null } as never)).toBe(24);
    expect(mostItCouldCost('x'.repeat(1_000_000), [], 1_000_000)).toBe(54);
  });

  it('keeps a monthly limit even if the setting is a typo', () => {
    expect(monthLimitUsd()).toBe(20);
    vi.stubEnv('GENERATION_MONTHLY_LIMIT_USD', '50');
    expect(monthLimitUsd()).toBe(50);
    vi.stubEnv('GENERATION_MONTHLY_LIMIT_USD', 'fifty');
    expect(monthLimitUsd()).toBe(20);
    vi.unstubAllEnvs();
  });
});

const nothing = { known_for: '', catchphrases: '', jokes: '', look: '', off_limits: [] };
const found = (people: object[], story: object = {}) => ({
  people,
  setting: '',
  leaders: '',
  guide: '',
  more: '',
  ...story,
});

describe('making a game', () => {
  let db: Awaited<ReturnType<typeof memoryDb>>;
  let server: Server;
  /** What was asked, by step, as Claude received it. */
  let asked: { step: string; body: string }[] = [];
  type Reply = object | { stop: string } | { status: number };
  let replies: Record<string, (n: number) => Reply> = {};

  const { props: _, ...look } = demo.cast[0].look;
  const good = {
    look: () => ({
      look: { ...look, hatColour: '#112233' },
      details: ['a very loud shirt'],
      pictures: [],
    }),
    write: () => written(),
    check: () => ({ problems: [] }),
    rewrite: () => ({ lines: [] }),
    plan: () => aPlan(),
    start: () => aStart(NAMES.length),
    town: () => aTown(),
    finale: () => aFinale(NAMES.length),
    read: () => found([]),
  };
  const stepOf = (system: string) =>
    system.startsWith('You turn photos')
      ? 'look'
      : system.startsWith('You help set up')
        ? 'read'
        : system.startsWith('You write story mode')
          ? system.includes('Plan the whole story')
            ? 'plan'
            : system.includes('how it starts')
              ? 'start'
              : system.includes('how it ends')
                ? 'finale'
                : 'town'
          : system.startsWith('You write')
            ? 'write'
            : system.startsWith('You check')
              ? 'check'
              : 'rewrite';

  beforeAll(async () => void (db = await memoryDb()), 60_000);

  /** Stands in for the Claude API, streaming included, so the real SDK is what's tested. */
  beforeEach(async () => {
    asked = [];
    replies = { ...good };
    server = createServer(async (req, res) => {
      let body = '';
      for await (const chunk of req) body += chunk;
      const step = stepOf(JSON.parse(body).system);
      const reply = replies[step](asked.filter((a) => a.step === step).length);
      asked.push({ step, body });
      if ('status' in reply) {
        res.writeHead(reply.status, {
          'content-type': 'application/json',
          'x-should-retry': 'false',
        });
        return res.end(JSON.stringify({ type: 'error', error: { type: 'x', message: 'no' } }));
      }
      const usage = { input_tokens: 5000, output_tokens: 1 };
      const events = [
        {
          type: 'message_start',
          message: {
            id: 'm',
            type: 'message',
            role: 'assistant',
            model: 'claude-opus-5-6',
            content: [],
            stop_reason: null,
            usage,
          },
        },
        { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
        {
          type: 'content_block_delta',
          index: 0,
          delta: { type: 'text_delta', text: 'stop' in reply ? '{"cut' : JSON.stringify(reply) },
        },
        { type: 'content_block_stop', index: 0 },
        {
          type: 'message_delta',
          delta: { stop_reason: 'stop' in reply ? reply.stop : 'end_turn' },
          usage: { output_tokens: 1000 },
        },
        { type: 'message_stop' },
      ];
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.end(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''));
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    vi.stubEnv('ANTHROPIC_API_KEY', 'test');
    vi.stubEnv('ANTHROPIC_BASE_URL', `http://127.0.0.1:${(server.address() as AddressInfo).port}`);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    server.close();
  });

  async function setUp() {
    const o = await ensureOrganiser(db, `user_${Math.random()}`, 'o@example.com');
    const gameId = await createGame(db, o.id, {
      title: 'Big Night',
      groupName: 'The Lot',
      tone: 'cheeky',
    });
    for (const displayName of NAMES) {
      await addFriend(db, o.id, gameId, {
        displayName,
        profile: { look: 'red hair', knownFor: 'being late' },
        offLimits: ['the ex'],
        drawnOnly: true,
      });
    }
    const make = async (startedAt?: number) => {
      const run = await startRun(db, o.id, gameId, { runUsd: RUN_LIMIT_USD, monthUsd: 1000 });
      if (!run.ok) throw new Error(run.why);
      await makeGame(db, o.id, gameId, run.runId, startedAt);
      const { game } = (await gameWithFriends(db, o.id, gameId))!;
      return { game, run: (await latestRun(db, gameId))!.run };
    };
    const tell = async () => {
      const run = await startStoryRun(db, o.id, gameId, {
        runUsd: STORY_LIMIT_USD,
        monthUsd: 1000,
      });
      if (!run.ok) throw new Error(run.why);
      await makeStory(db, o.id, gameId, run.runId);
      return (await latestRun(db, gameId, 'story'))!.run;
    };
    const read = async (source: Source) => {
      const run = await startReadRun(db, o.id, gameId, { runUsd: READ_LIMIT_USD, monthUsd: 1000 });
      if (!run.ok) throw new Error(run.why);
      await readContext(db, o.id, gameId, run.runId, source);
      const waiting = await waitingDraft(db, gameId);
      return {
        run: (await latestRun(db, gameId, 'read'))!.run,
        draft: waiting?.draft as Draft | undefined,
      };
    };
    const { friends } = (await gameWithFriends(db, o.id, gameId))!;
    return { gameId, make, tell, read, friends, organiserId: o.id };
  }
  const times = (step: string) => asked.filter((a) => a.step === step).length;

  it('turns friends into a fair, playable game and records what it cost', async () => {
    const { gameId, make } = await setUp();
    const { game, run } = await make();
    expect(game.status).toBe('ready');
    const pack = (await publishedPack(db, gameId))!;
    expect(pack.cast.map((c) => c.friend)).toEqual(NAMES);
    expect(pack.cast[0].look.hatColour).toBe('#112233');
    expect(balanceReport(buildRuleset(pack)).problems).toEqual([]);
    // 5 looks, the writing and a check, each 5,000 tokens in and 1,000 out.
    expect(Number(run.costUsd)).toBeCloseTo(7 * 0.04);
    // Photos and looks go without a name; the writer gets the boundaries and the photo notes.
    expect(asked[0].body).not.toContain('Ash');
    const brief = asked.find((a) => a.step === 'write')!.body;
    expect(brief).toContain('the ex');
    expect(brief).toContain('a very loud shirt');
  }, 60_000);

  it('rewrites a line that breaks the rules, then checks it again', async () => {
    replies.check = (n) => ({ problems: n === 0 ? [{ line: '1.bio', why: 'off limits' }] : [] });
    replies.rewrite = () => ({ lines: [{ line: '1.bio', text: 'A much kinder thing to say.' }] });
    const { gameId, make } = await setUp();
    await make();
    expect((await publishedPack(db, gameId))!.cast[0].bio).toBe('A much kinder thing to say.');
    expect(times('check')).toBe(2);
  }, 60_000);

  it('drops a line that keeps failing', async () => {
    replies.check = () => ({ problems: [{ line: '1.bio', why: 'off limits' }] });
    replies.rewrite = () => ({ lines: [{ line: '1.bio', text: 'Still a bad thing to say.' }] });
    const { gameId, make } = await setUp();
    await make();
    expect((await publishedPack(db, gameId))!.cast[0].bio).toBe(plainLine('1.bio'));
    expect(times('rewrite')).toBe(3);
  }, 60_000);

  it('never publishes without a check, and doesn’t pay twice for the writing', async () => {
    replies.check = () => ({ status: 529 });
    const { gameId, make } = await setUp();
    const first = await make();
    expect(first.game.status).toBe('failed');
    expect(first.run.error).toMatch(/busy/);
    expect(await publishedPack(db, gameId)).toBeNull();
    replies.check = good.check;
    expect((await make()).game.status).toBe('ready');
    expect(times('look')).toBe(5);
    expect(times('write')).toBe(1);
  }, 60_000);

  it('asks again once for an answer it can’t use', async () => {
    replies.write = (n) => (n === 0 ? { stop: 'max_tokens' } : written());
    const { make } = await setUp();
    expect((await make()).game.status).toBe('ready');
    replies.write = () => ({ stop: 'schema_enforcement_failed' });
    const again = await setUp();
    expect((await again.make()).run.error).toMatch(/didn’t work out/);
    expect(times('write')).toBe(4);
  }, 60_000);

  it('sends the game back when a name the organiser typed can’t be used', async () => {
    replies.check = () => ({ problems: [{ line: 'friend2', why: 'a slur' }] });
    const { make } = await setUp();
    const { game, run } = await make();
    expect(game.status).toBe('rejected');
    expect(run.error).toMatch(/“Bo”/);
  });

  it('explains a refused key without charging for it', async () => {
    replies.look = () => ({ status: 401 });
    const { make } = await setUp();
    const { run } = await make();
    expect(run.error).toMatch(/ANTHROPIC_API_KEY/);
    expect(Number(run.costUsd)).toBe(0);
  });

  it('stops in good time rather than being cut off', async () => {
    const { make } = await setUp();
    const { game } = await make(Date.now() - 275_000);
    expect(game.status).toBe('failed');
    expect(asked).toEqual([]);
  });

  it('adds a story to a live game, and writes a new one when asked again', async () => {
    const { gameId, make, tell, organiserId } = await setUp();
    const limits = { runUsd: STORY_LIMIT_USD, monthUsd: 1000 };
    expect((await startStoryRun(db, organiserId, gameId, limits)).ok).toBe(false);
    await make();
    const run = await tell();
    expect(run.error).toBeNull();
    const { story } = (await publishedPack(db, gameId))!;
    expect(story!.towns).toHaveLength(TOWNS);
    expect(asked.find((a) => a.step === 'plan')!.body).toContain('the ex');
    // The plan, the start, 5 towns, the finale and a check.
    expect(Number(run.costUsd)).toBeCloseTo((TOWNS + 4) * 0.04);
    await tell();
    expect((await publishedPack(db, gameId))!.story!.id).not.toBe(story!.id);
    expect(times('plan')).toBe(2);
  }, 60_000);

  it('leaves the game as it was when a story fails, and keeps what was finished', async () => {
    const { gameId, make, tell } = await setUp();
    await make();
    const before = await publishedPack(db, gameId);
    replies.check = () => ({ status: 529 });
    expect((await tell()).status).toBe('failed');
    expect(await publishedPack(db, gameId)).toEqual(before);
    replies.check = good.check;
    expect((await tell()).status).toBe('succeeded');
    expect(times('plan')).toBe(1);
    expect(times('town')).toBe(TOWNS);
  }, 60_000);

  it('fixes a story line that breaks the rules', async () => {
    const { gameId, make, tell } = await setUp();
    await make();
    replies.town = () => aTown((t) => (t.sign = 'x'.repeat(400)));
    replies.rewrite = () => ({ lines: [{ line: 'town1.sign', text: 'Mind {their} step.' }] });
    expect((await tell()).status).toBe('succeeded');
    const signs = (await publishedPack(db, gameId))!.story!.towns.map((t) => t.sign);
    expect(signs[0]).toBe('Mind {their} step.');
    // The others were never rewritten, so they became the plain line.
    expect(signs[1]).toBe('Right, then. Here we go.');
  }, 60_000);

  it('writes one story at a time', async () => {
    const { gameId, make, organiserId } = await setUp();
    await make();
    const limits = { runUsd: STORY_LIMIT_USD, monthUsd: 1000 };
    expect((await startStoryRun(db, organiserId, gameId, limits)).ok).toBe(true);
    expect((await startStoryRun(db, organiserId, gameId, limits)).ok).toBe(false);
  }, 60_000);

  it('reads a document into answers to look through, and keeps none of it', async () => {
    replies.read = () =>
      found(
        [
          {
            ...nothing,
            person: 1,
            name: 'Ash',
            jokes: 'The tent.',
            off_limits: ['The Ex', 'work'],
          },
          { ...nothing, person: null, name: 'Flo', known_for: 'Always has snacks.' },
          { ...nothing, person: null, name: 'bo', known_for: 'Bo, who is in it already.' },
          { ...nothing, person: 9, name: 'Nobody' },
          { ...nothing, person: 3, name: 'Cy' },
        ],
        { leaders: 'Deirdre who loves a spreadsheet' },
      );
    const { read, friends } = await setUp();
    const { run, draft } = await read({ kind: 'notes', text: 'SECRET words' });
    expect(run.status).toBe('succeeded');
    expect(asked[0].body).toContain('SECRET words');
    expect(draft!.story.leaders).toBe('Deirdre who loves a spreadsheet');
    // Cy had nothing new, and there's no friend 9.
    expect(draft!.friends.map((f) => f.displayName)).toEqual(['Ash', 'Flo', 'Bo']);
    expect(draft!.friends[0]).toEqual({
      friendId: friends[0].id,
      displayName: 'Ash',
      profile: { look: 'red hair', knownFor: 'being late', jokes: 'The tent.' },
      offLimits: ['the ex', 'work'],
    });
    expect(draft!.friends[1].friendId).toBeNull();
    expect(draft!.friends[2].friendId).toBe(friends[1].id);
    for (const table of [schema.contextDocs, schema.generationSteps, schema.generationRuns]) {
      const rows = await db.select().from(table);
      expect(rows.length).toBeGreaterThan(0);
      expect(JSON.stringify(rows)).not.toContain('SECRET');
    }
  }, 60_000);

  it('matches a chat’s people to friends, and never adds anybody else', async () => {
    replies.read = () =>
      found(
        [
          { ...nothing, person: 2, name: 'Bo', catchphrases: '“Five minutes”', off_limits: ['x'] },
          { ...nothing, person: null, name: 'Stranger', jokes: 'Not picked.' },
        ],
        { setting: 'Leeds', leaders: 'Somebody’s boss', guide: 'Somebody’s mum' },
      );
    const { read, friends } = await setUp();
    const { draft } = await read({
      kind: 'chat',
      text: '1: hello there\n2: five minutes\n…\n1: 2: not a speaker',
      people: [
        { friendId: null, name: 'Gil', often: [] },
        { friendId: friends[1].id, name: 'Bo', often: ['five minutes'] },
      ],
    });
    const sent = JSON.parse(asked[0].body).messages[0].content;
    expect(sent[1].text).toBe('6: hello there\n2: five minutes\n…\n6: 2: not a speaker');
    expect(JSON.parse(sent[0].text).people[5]).toEqual({ person: 6, name: 'Gil' });
    expect(draft!.friends.map((f) => f.displayName)).toEqual(['Bo', 'Gil']);
    expect(draft!.friends[0].offLimits).toEqual(['the ex']);
    expect(draft!.story).toEqual({ setting: 'Leeds', leaders: '', guide: '', more: '' });
  }, 60_000);

  it('says so when a file can’t be read or has nothing in it', async () => {
    const { read, gameId, organiserId } = await setUp();
    const empty = await read({ kind: 'notes', text: 'hm' });
    expect(empty.draft).toBeUndefined();
    expect(empty.run.error).toMatch(/anything new/);
    replies.read = () => ({ status: 529 });
    expect((await read({ kind: 'notes', text: 'hm' })).run.error).toMatch(/busy/);
    // The game itself is untouched.
    expect((await gameWithFriends(db, organiserId, gameId))!.game.status).toBe('draft');
  }, 60_000);

  it('can afford to read the longest file, and to ask again', async () => {
    replies.read = (n) => (n === 0 ? { stop: 'max_tokens' } : found([], { more: 'The tent.' }));
    const { read } = await setUp();
    const { draft } = await read({ kind: 'notes', text: 'x'.repeat(CONTEXT_MAX) });
    expect(draft!.story.more).toBe('The tent.');
    expect(times('read')).toBe(2);
  }, 60_000);
});
