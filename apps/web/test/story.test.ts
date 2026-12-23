import { foesAt } from '@crewquest/engine';
import { CAST_MAX, CAST_MIN, parsePack, storyProblems, THINGS } from '@crewquest/pack-schema';
import demo from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import { describe, expect, it } from 'vitest';
import { ruleProblems } from '@/lib/make/check-lines';
import { assembleStory, storyRulesFor, textsOf, tidyPlan, tidyStop } from '@/lib/make/story-parts';
import {
  answer,
  begin,
  crewOf,
  finish,
  lookAt,
  lookoutsLeft,
  next,
  onStage,
  readStory,
  script,
  type Playing,
} from '@/lib/story/play';
import { THING_ART, THING_COLOURS, THING_SIZE } from '@/lib/story/things';
import { aPlan, aStop } from './a-story';

const parsed = parsePack(demo);
if (!parsed.ok || !parsed.pack.story) throw new Error('the demo has no story');
const { pack } = parsed;
const story = parsed.pack.story;

/** Plays the whole story, losing each battle once, and calls `see` at every moment. */
function playThrough(me: string, see: (p: Playing) => void = () => {}): Playing {
  let at = begin(me);
  for (let i = 0; i < 1000; i++) {
    see(at);
    const { moment: m, progress: p } = at;
    if (m.kind === 'epilogue') return at;
    const onwards = next(story, at);
    if (onwards) at = onwards;
    else if (m.kind === 'explore') {
      const unseen = story.stops[p.stop].things.findIndex((_, n) => !p.seen.includes(n));
      const [lookout] = lookoutsLeft(story, p);
      if (unseen >= 0) at = lookAt(at, unseen);
      else if (lookout !== undefined) at = { ...at, moment: { kind: 'challenge', index: lookout } };
      else at = { ...at, moment: { kind: 'entrance' } };
    } else if (m.kind === 'dare') {
      const right = story.stops[p.stop].boss.replies.findIndex((r) => r.works);
      at = answer(story, at, right);
    } else if (m.kind === 'crew') at = finish(story, at, m.fight, p.losses > 0);
    else throw new Error(`stuck at ${m.kind}`);
  }
  throw new Error('the story never ended');
}

describe('playing a story', () => {
  it('can be finished as anyone, with everybody back at the end', () => {
    for (const { id } of pack.cast) {
      const { progress } = playThrough(id);
      expect(new Set(crewOf(story, progress)).size).toBe(pack.cast.length);
      expect(progress).toMatchObject({ won: 7, lost: 7, nerves: 5, glowing: true });
    }
  });

  it('never has you speak as your own ego without saying whose it is', () => {
    const said: string[] = [];
    playThrough('dev', (p) => said.push(...script(story, p).map((s) => `${s.who}: ${s.text}`)));
    expect(said.some((s) => s.includes('It turns round, and it’s you'))).toBe(true);
    expect(said).not.toContain('dev: Oh. I didn’t like it.');
    const others: string[] = [];
    playThrough('tom', (p) => others.push(...script(story, p).map((s) => `${s.who}: ${s.text}`)));
    expect(others).toContain('dev: Oh. I didn’t like it.');
  });

  it('puts egos on the right, and lets two friends face each other', () => {
    const line = (who: string | null, ego = false) => ({ who, ego, text: '' });
    const talk = [line('priya'), line('tom', true), line('marcus'), line(null)];
    expect(onStage(talk, 1)).toMatchObject({ left: { who: 'priya' }, right: { who: 'tom' } });
    expect(onStage(talk, 2)).toMatchObject({ left: { who: 'marcus' }, talking: 'left' });
    expect(onStage(talk, 3).talking).toBeNull();
    const friends = [line('priya'), line('tom'), line('priya')];
    expect(onStage(friends, 1)).toMatchObject({ right: { who: 'tom' }, talking: 'right' });
    expect(onStage(friends, 2).talking).toBe('left');
  });

  it('comes back to any moment from a save, and ignores a bad one', () => {
    playThrough('jo', (p) => {
      expect(readStory(JSON.stringify({ story: story.id, ...p }), pack)).toEqual(p);
    });
    const save = { story: story.id, ...begin('jo') };
    const broken = [
      'nonsense',
      null,
      JSON.stringify({ ...save, story: 'another' }),
      JSON.stringify({ ...save, progress: { ...save.progress, stop: 99 } }),
      JSON.stringify({ ...save, progress: { ...save.progress, me: 'nobody' } }),
      JSON.stringify({ ...save, moment: { kind: 'thing', index: 9 } }),
    ];
    for (const b of broken) expect(readStory(b, pack)).toBeNull();
  });

  it('never puts one ego on a side twice', () => {
    story.stops.forEach((_, i) => {
      const foes = foesAt(story, i, { kind: 'boss' }, 3);
      expect(new Set(foes).size).toBe(foes.length);
    });
  });

  it('has a picture for every thing', () => {
    for (const icon of THINGS) {
      expect(THING_ART[icon]).toHaveLength(THING_SIZE);
      for (const row of THING_ART[icon]) {
        expect(row).toHaveLength(THING_SIZE);
        for (const letter of row) expect(letter === '.' || letter in THING_COLOURS).toBe(true);
      }
    }
  });
});

describe('putting a story together', () => {
  it('works for every size of group', () => {
    for (let friends = CAST_MIN; friends <= CAST_MAX; friends++) {
      const plan = tidyPlan(aPlan(friends), friends);
      const made = assembleStory(
        'a-story',
        plan,
        plan.stops.map((s) => tidyStop(aStop(), s)),
      );
      const cast = Array.from({ length: friends }, (_, i) => `friend-${i + 1}`);
      expect(storyProblems(made, cast)).toEqual([]);
      const texts = textsOf(made);
      const lines = new Map(texts.map((t) => [t.id, t.get()]));
      expect(lines.size).toBe(texts.length);
      expect(ruleProblems(lines, lines.keys(), storyRulesFor(texts))).toEqual([]);
    }
  });

  it('hands a line to the companion when its speaker isn’t there yet', () => {
    const plan = tidyPlan(
      aPlan(5, (p) => (p.opening[1].who = 3)),
      5,
    );
    const made = assembleStory(
      'a-story',
      plan,
      plan.stops.map((s) => tidyStop(aStop(), s)),
    );
    expect(made.opening[1].who).toBe('friend-1');
  });

  it('refuses a plan or a stop that can’t be played', () => {
    expect(() =>
      tidyPlan(
        aPlan(5, (p) => p.stops.pop()),
        5,
      ),
    ).toThrow(/stops/);
    expect(() =>
      tidyPlan(
        aPlan(5, (p) => (p.stops[1].boss = 1)),
        5,
      ),
    ).toThrow(/different/);
    const { stops } = tidyPlan(aPlan(5), 5);
    expect(() =>
      tidyStop(
        aStop((s) => (s.things[0].clue = true)),
        stops[0],
      ),
    ).toThrow(/clue/);
    expect(() =>
      tidyStop(
        aStop((s) => (s.boss.replies[2].works = false)),
        stops[0],
      ),
    ).toThrow();
  });

  it('has stand-in lines that pass every rule', () => {
    const texts = textsOf(structuredClone(story));
    const rules = storyRulesFor(texts);
    const lines = new Map(texts.map((t) => [t.id, rules.plain(t.id)]));
    expect(ruleProblems(lines, lines.keys(), rules)).toEqual([]);
  });
});
