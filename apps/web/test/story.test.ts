import { GLOW_UP_LEVEL, type Fight } from '@crewquest/engine';
import {
  CAST_MAX,
  CAST_MIN,
  parsePack,
  readPack,
  storyProblems,
  storySchema,
  THINGS,
  TOWNS,
} from '@crewquest/pack-schema';
import demo from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import { describe, expect, it } from 'vitest';
import { ruleProblems } from '@/lib/make/check-lines';
import {
  assembleStory,
  readyText,
  storyRulesFor,
  textsOf,
  tidyFinale,
  tidyPlan,
  tidyStart,
  tidyTown,
} from '@/lib/make/story-parts';
import {
  afterBattle,
  begin,
  fill,
  finished,
  gate,
  goal,
  inTheGrass,
  onEntering,
  onFinding,
  onMeeting,
  peopleHere,
  pickFirst,
  readSave,
  sceneOf,
  starterOf,
  tidyName,
  type Happening,
  type Save,
  type You,
} from '@/lib/story/play';
import { lookFor } from '@/lib/story/you';
import { THING_ART, THING_COLOURS, THING_SIZE } from '@/lib/story/things';
import { readNotes, readStoryNotes } from '@/lib/studio-input';
import { mapOf, type MapId } from '@/lib/world/maps';
import { aFinale, aPlan, aStart, aTown } from './a-story';

const parsed = parsePack(demo);
if (!parsed.ok || !parsed.pack.story) throw new Error('the demo has no story');
const { pack } = parsed;
const story = parsed.pack.story;

const you: You = { name: 'Rowan', they: 'she', look: lookFor('she'), guide: 'Nana Pat' };

/** Plays the whole story, losing each battle once, and calls `see` with everything that happens. */
function playThrough(starter: string, see: (save: Save, h: Happening) => void): Save {
  let save = begin(story, you);
  const lost = new Set<string>();
  const run = (queue: Happening[]): void => {
    while (queue.length > 0) {
      const [h, ...rest] = queue;
      see(save, h);
      queue = rest;
      if (h.kind === 'did') save = { ...save, did: [...save.did, h.what] };
      if (h.kind === 'pick') [save, queue] = pickFirst(story, save, starter);
      if (h.kind === 'battle') {
        const id = JSON.stringify(h.fight);
        const won = lost.has(id);
        lost.add(id);
        [save, queue] = afterBattle(story, save, h.fight, won);
      }
      if (h.kind === 'ending') save = { ...save, did: [...save.did, 'ended'] };
    }
  };
  /** Does something until it changes nothing, which takes two goes at a battle. */
  const twice = (what: () => Happening[]) => {
    run(what());
    run(what());
  };
  const go = (to: MapId) => {
    const exit = [...mapOf(story, save.map).exits.values()].find((e) => e.to === to)!;
    expect(gate(story, save, exit), `${save.map} to ${to}`).toBeNull();
    save = { ...save, map: to, spot: exit.at, facing: exit.facing };
    run(onEntering(story, save));
  };

  run(onEntering(story, save));
  go('home');
  go('guide');
  run(onMeeting(story, save, 'rival'));
  go('home');
  for (let n = 0; n <= story.towns.length; n++) {
    go(`road-${n}`);
    while (inTheGrass(story, save).length > 0) {
      const [friend] = inTheGrass(story, save);
      twice(() => (save.crew.some((c) => c.id === friend) ? [] : onFinding(save, friend)));
    }
    if (n === story.towns.length) break;
    twice(() => onMeeting(story, save, 'challenger'));
    go(`town-${n}`);
    for (const { role } of peopleHere(story, save)) run(onMeeting(story, save, role));
    go(`hall-${n}`);
    twice(() => onMeeting(story, save, 'leader'));
    go(`town-${n}`);
  }
  twice(() => onMeeting(story, save, 'rival'));
  go('final');
  for (let n = 0; n < 5; n++) {
    go(`room-${n}`);
    twice(() => (finished(save) ? [] : onMeeting(story, save, 'finalist')));
  }
  return save;
}

describe('playing a story', () => {
  it('can be finished whoever you start with, with everyone in the crew', () => {
    for (const { id } of pack.cast) {
      const fights: Fight[] = [];
      const save = playThrough(id, (_, h) => h.kind === 'battle' && fights.push(h.fight));
      expect(finished(save)).toBe(true);
      expect(starterOf(save)).toBe(id);
      expect(save.crew.map((c) => c.id).sort()).toEqual(pack.cast.map((c) => c.id).sort());
      expect(save.crew.every((c) => c.level > GLOW_UP_LEVEL)).toBe(true);
      expect(save.won).toBe(save.lost);
      expect(save.losses).toEqual({});
      // Two goes at each: the friends, a leader and a challenger a town, the rival twice, the final.
      expect(fights).toHaveLength(2 * (pack.cast.length - 1 + story.towns.length * 2 + 2 + 5));
    }
  });

  it('says every line of the script, with the names filled in', () => {
    const heard = new Set<string>();
    playThrough('jo', (_, h) => {
      if (h.kind === 'talk') h.lines.forEach((l) => heard.add(l.text));
    });
    const read = ['name', 'role', 'joins', 'epilogue', 'sign'];
    for (const { id, get } of textsOf(structuredClone(story))) {
      const elsewhere =
        id.startsWith('story.') ||
        id.startsWith('ending.') ||
        id === 'guide.place' ||
        id === 'final.four' ||
        id === 'final.road' ||
        read.some((r) => id.endsWith(`.${r}`));
      if (!elsewhere) expect(heard, id).toContain(get());
      expect(fill(get(), you)).not.toMatch(/[{}]/);
    }
    expect(fill('{player} lost {their} hat. Tell {them}, {guide}.', you)).toBe(
      'Rowan lost her hat. Tell her, Nana Pat.',
    );
  });

  it('can be closed and picked up at any moment', () => {
    const goals = new Set<string>();
    playThrough('dev', (save) => {
      expect(readSave(JSON.stringify(save), pack)).toEqual(save);
      goals.add(goal(story, save));
    });
    expect(goals.size).toBeGreaterThan(story.towns.length);
    const save = begin(story, you);
    for (const bad of [
      null,
      'not json',
      '{}',
      JSON.stringify({ ...save, story: 'another' }),
      JSON.stringify({ ...save, map: 'town-99' }),
      JSON.stringify({ ...save, spot: { x: 0, y: 0 } }),
      JSON.stringify({ ...save, crew: [{ id: 'nobody', level: 5 }] }),
    ]) {
      expect(readSave(bad, pack)).toBeNull();
    }
  });

  it('draws she, he and they differently, and keeps what you picked for yourself', () => {
    const looks = (['she', 'he', 'they'] as const).map((they) => lookFor(they, { hair: 'curly' }));
    expect(new Set(looks.map((l) => l.build)).size).toBe(3);
    for (const look of looks) expect(look.hair).toBe('curly');
    expect(new Set((['she', 'he', 'they'] as const).map((they) => lookFor(they).hair)).size).toBe(
      3,
    );
  });

  it('gives a player from an older save the build that goes with what they’re called', () => {
    const { build: _, ...look } = lookFor('he');
    const old = { ...begin(story, you), you: { ...you, they: 'he', look } };
    expect(readSave(JSON.stringify(old), pack)?.you.look).toEqual(lookFor('he'));
  });

  it('keeps every way on shut until it’s been earned', () => {
    let save: Save = { ...begin(story, you), map: 'home' };
    const way = (from: MapId, to: MapId) =>
      [...mapOf(story, from).exits.values()].find((e) => e.to === to)!;
    expect(gate(story, save, way('home', 'road-0'))).toContain('Nana Pat');
    save = { ...save, map: 'town-2' };
    expect(gate(story, save, way('town-2', 'road-3'))).toContain(story.towns[2].prize.name);
    expect(gate(story, save, way('town-2', 'road-2'))).toBeNull();
    save = { ...save, map: 'room-1' };
    expect(gate(story, save, way('room-1', 'room-2'))).toContain(story.final.finalists[1].name);
  });

  it('fights each battle in the sort of place it starts in', () => {
    const { towns, final, home } = story;
    const last = towns.length;
    const places: [Fight, string][] = [
      [{ kind: 'rival', again: false }, `home-${home.look}`],
      [{ kind: 'rival', again: true }, `road-${final.look}`],
      [{ kind: 'found', road: last, friend: 'sam' }, `grass-${final.look}`],
      [{ kind: 'champion' }, `final-${final.look}`],
      ...final.finalists.map((_, index): [Fight, string] => [
        { kind: 'finalist', index },
        `final-${final.look}`,
      ]),
      ...towns.flatMap(({ look }, n): [Fight, string][] => [
        [{ kind: 'found', road: n, friend: 'sam' }, `grass-${look}`],
        [{ kind: 'challenger', road: n }, `road-${look}`],
        [{ kind: 'leader', town: n }, `hall-${look}`],
      ]),
    ];
    for (const [fight, place] of places) expect(sceneOf(story, fight)).toBe(place);
  });

  it('keeps names short and free of placeholders', () => {
    expect(tidyName('  {player} the Extremely Long ')).toBe('player the Extre');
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
      const made = assembleStory('a-story', tidyPlan(aPlan(), friends), {
        start: tidyStart(aStart(friends), friends),
        towns: Array.from({ length: TOWNS }, () => tidyTown(aTown())),
        finale: tidyFinale(aFinale(friends), friends),
      });
      const cast = Array.from({ length: friends }, (_, i) => `friend-${i + 1}`);
      expect(storySchema.safeParse(made).error).toBeUndefined();
      expect(storyProblems(made, cast)).toEqual([]);
      expect(made.crew[1].epilogue).toContain('friend 2');
      const texts = textsOf(made);
      const lines = new Map(texts.map((t) => [t.id, t.get()]));
      expect(lines.size).toBe(texts.length);
      expect(ruleProblems(lines, lines.keys(), storyRulesFor(texts))).toEqual([]);
    }
  });

  it('refuses parts that can’t be played, and mends what it can', () => {
    expect(() =>
      tidyPlan(
        aPlan((p) => p.towns.pop()),
        5,
      ),
    ).toThrow(/towns/);
    expect(() =>
      tidyPlan(
        aPlan((p) => p.final.finalists.pop()),
        5,
      ),
    ).toThrow(/finalists/);
    expect(() =>
      tidyStart(
        aStart(5, (s) => s.joins.pop()),
        5,
      ),
    ).toThrow(/left out/);
    expect(() => tidyTown(aTown((t) => t.locals.pop()))).toThrow(/locals/);
    expect(() => tidyTown(aTown((t) => (t.leader.before = [])))).toThrow(/short/);
    expect(() =>
      tidyFinale(
        aFinale(5, (f) => f.finalists.pop()),
        5,
      ),
    ).toThrow(/finalists/);
    const { towns } = tidyPlan(
      aPlan((p) => (p.towns[0].leader.ace = 99)),
      5,
    );
    expect(towns[0].leader.ace).toBeLessThanOrEqual(5);
  });

  it('never prints a placeholder it can’t fill', () => {
    expect(readyText('line', 'Oh, {player}. {rival} and {guide}  left.')).toBe(
      'Oh, {player}. and {guide} left.',
    );
    expect(readyText('hook', 'Can {player} do it?')).toBe('Can you do it?');
  });

  it('has stand-in lines that pass every rule', () => {
    const texts = textsOf(structuredClone(story));
    const rules = storyRulesFor(texts);
    const lines = new Map(texts.map((t) => [t.id, rules.plain(t.id)]));
    expect(ruleProblems(lines, lines.keys(), rules)).toEqual([]);
  });
});

describe('what the organiser asks for', () => {
  it('comes back as it was typed', () => {
    const form = new FormData();
    form.set('setting', ' Galway, then Athlone ');
    form.set('more', '“The photocopier”');
    const saved = readStoryNotes(form);
    if (!saved.ok) throw new Error(saved.error);
    expect(readNotes(saved.value)).toEqual({
      setting: 'Galway, then Athlone',
      leaders: '',
      guide: '',
      more: '“The photocopier”',
    });
    form.set('guide', 'x'.repeat(500));
    expect(readStoryNotes(form).ok).toBe(false);
  });

  it('understands notes from before there were separate questions', () => {
    expect(readNotes('The tent. Always the tent.').more).toBe('The tent. Always the tent.');
    expect(readNotes('').more).toBe('');
  });
});

describe('a story from before the format changed', () => {
  it('is left out, and the game still opens', () => {
    const old = readPack({ ...demo, story: { id: 'old-story', stops: [] } });
    expect(old.ok && old.pack.story).toBeUndefined();
    expect(old.ok).toBe(true);
    expect(readPack({ ...demo, cast: [], story: { stops: [] } }).ok).toBe(false);
  });
});
