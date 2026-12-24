'use client';

import { buildRuleset, storyBattle, theirs, type Fight, type Ruleset } from '@crewquest/engine';
import type { Pack, Story } from '@crewquest/pack-schema';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  afterBattle,
  begin,
  fill,
  gate,
  goal,
  inTheGrass,
  keepSave,
  keyOf,
  nobodyIn,
  onEntering,
  onFinding,
  onMeeting,
  opponentOf,
  peopleHere,
  pickFirst,
  readSave,
  savedGame,
  sceneOf,
  starterOf,
  watcher,
  type Happening,
  type Save,
} from '@/lib/story/play';
import { at, mapOf, type Exit, type Spot } from '@/lib/world/maps';
import { Battle } from '../Battle';
import { Designer } from './Designer';
import { Ending } from './Ending';
import { CrewMenu, MapMenu } from './Menus';
import { Joined, Levels, Prize } from './Moments';
import { NewGame } from './NewGame';
import { Overworld, type Controls } from './Overworld';
import { Pad } from './Pad';
import { PickFirst } from './PickFirst';
import { Talk } from './Talk';
import { Versus } from './Versus';

/** You find somebody within this many steps of long grass. */
const GRASS_STEPS = 3;

type Now = { save: Save; queue: Happening[] };

/** Deals with everything at the front of the queue that nobody needs to see. */
function settle({ save, queue }: Now): Now {
  let [head, ...rest] = queue;
  while (head?.kind === 'did') {
    save = { ...save, did: [...save.did, head.what] };
    [head, ...rest] = rest;
  }
  return { save, queue: head ? [head, ...rest] : [] };
}

/** Plays a game's story from waking up to the end, saving at every step. */
export function StoryMode({
  gameId,
  pack,
  story,
  onExit,
}: {
  gameId: string;
  pack: Pack;
  story: Story;
  onExit: () => void;
}) {
  const [now, setNow] = useState<Now | null>(() => {
    const save = readSave(savedGame(gameId), pack);
    return save && settle({ save, queue: onEntering(story, save) });
  });
  const [menu, setMenu] = useState<'crew' | 'map' | 'you' | null>(null);
  /** The battle whose introduction has been seen. */
  const [met, setMet] = useState<Happening | null>(null);
  const controls = useRef<Controls>(null);
  const box = useRef<HTMLButtonElement>(null);
  const rustles = useRef(0);
  const rules = useMemo(() => buildRuleset(pack), [pack]);
  const cast = useMemo(() => new Map(pack.cast.map((c) => [c.id, c])), [pack]);

  const save = now?.save ?? null;
  useEffect(() => {
    if (save) keepSave(gameId, save);
  }, [gameId, save]);

  const event = now?.queue[0];
  const talking = event?.kind === 'talk' || event?.kind === 'ending';
  useEffect(() => {
    if (!talking) return;
    const press = (e: KeyboardEvent) => {
      if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat || e.target instanceof HTMLButtonElement) return; // prettier-ignore
      e.preventDefault();
      box.current?.click();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [talking]);
  const page = event && event.kind !== 'talk' ? `${event.kind} ${now.queue.length}` : menu;
  // In braces because newer browsers return a promise here, which React would take for a clean-up.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  if (!now || !save) {
    return (
      <Page onExit={onExit} label="← Menu" title={story.title}>
        <NewGame
          story={story}
          onStart={(you) => {
            const fresh = begin(story, you);
            setNow(settle({ save: fresh, queue: onEntering(story, fresh) }));
          }}
        />
      </Page>
    );
  }

  const go = (to: Save, queue: Happening[] = []) => setNow(settle({ save: to, queue }));
  const next = () => go(save, now.queue.slice(1));
  const say = (text: string) => fill(text, save.you);
  const map = mapOf(story, save.map);

  if (event?.kind === 'battle') {
    const them = opponentOf(story, event.fight);
    if (them && met !== event) {
      return (
        <Page>
          <div className="gb-screen relative aspect-[13/14] overflow-hidden">
            <Versus
              you={save.you.look}
              name={save.you.name}
              them={them}
              onDone={() => setMet(event)}
            />{' '}
            {/* prettier-ignore */}
          </div>
        </Page>
      );
    }
    return (
      <StoryBattle
        key={`${keyOf(event.fight)} ${save.won + save.lost}`}
        pack={pack}
        rules={rules}
        story={story}
        save={save}
        fight={event.fight}
        onFinish={(won) => {
          const [to, queue] = afterBattle(story, save, event.fight, won);
          go(to, [...queue, ...now.queue.slice(1)]);
        }}
        onExit={() => go(save)}
      />
    );
  }
  if (event?.kind === 'pick') {
    return (
      <Page title="Who’s coming with you?">
        <PickFirst cast={pack.cast} onPick={(id) => go(...pickFirst(story, save, id))} />
      </Page>
    );
  }
  if (event?.kind === 'joined') {
    const { joins } = story.crew.find((c) => c.friend === event.friend)!;
    return (
      <Page>
        <Joined member={cast.get(event.friend)!} says={say(joins)} onDone={next} />
      </Page>
    );
  }
  if (event?.kind === 'levels') {
    return (
      <Page>
        <Levels cast={cast} before={event.before} after={event.after} onDone={next} />
      </Page>
    );
  }
  if (event?.kind === 'prize') {
    return (
      <Page>
        <Prize story={story} town={event.town} onDone={next} />
      </Page>
    );
  }
  if (event?.kind === 'ending') {
    const home = mapOf(story, 'bedroom').exits.values().next().value!;
    return (
      <Page>
        <Ending
          story={story}
          save={save}
          cast={cast}
          fill={say}
          box={box}
          onDone={() =>
            go({ ...save, map: home.to, spot: home.at, facing: home.facing }, [
              { kind: 'did', what: 'ended' },
            ])
          }
        />
      </Page>
    );
  }
  if (menu) {
    return (
      <Page onExit={() => setMenu(null)} label="← Back">
        {menu === 'you' ? (
          <Designer
            look={save.you.look}
            name={save.you.name}
            onChange={(look) => go({ ...save, you: { ...save.you, look } })}
          />
        ) : menu === 'crew' ? (
          <CrewMenu crew={save.crew} cast={cast} onChange={(crew) => go({ ...save, crew })} />
        ) : (
          <MapMenu
            story={story}
            save={save}
            onRestart={() => {
              keepSave(gameId, null);
              setMenu(null);
              setNow(null);
            }}
          />
        )}
      </Page>
    );
  }

  /** Keeps where you've got to, which can be a step ahead of what's on screen. */
  const start = (queue: Happening[]) => setNow((was) => was && settle({ save: was.save, queue }));
  const narrate = (text: string) =>
    start([{ kind: 'talk', who: null, lines: [{ by: 'narrator', text }] }]);
  const enter = (exit: Exit) => () => {
    const there = { ...save, map: exit.to, spot: exit.at, facing: exit.facing };
    rustles.current = 0;
    go(there, onEntering(story, there));
  };
  const leaveBy = (spot: Spot) => {
    const exit = map.exits.get(at(spot));
    if (!exit) {
      start(nobodyIn(spot));
      return null;
    }
    const why = gate(story, save, exit);
    if (why) {
      narrate(why);
      return null;
    }
    return enter(exit);
  };
  const lead = save.crew[0];
  return (
    <Page onExit={onExit} label="← Menu" title={map.name}>
      <div className="gb-screen relative overflow-hidden">
        <Overworld
          key={save.map}
          story={story}
          map={save.map}
          start={save.spot}
          facing={save.facing}
          you={save.you.look}
          follower={lead ? cast.get(lead.id)! : null}
          people={peopleHere(story, save)}
          watcher={watcher(story, save)}
          busy={event !== undefined}
          controls={controls}
          onStep={(spot, facing) => {
            const moved = { ...save, spot, facing };
            const hiding = map.tiles[spot.y][spot.x] === '"' ? inTheGrass(story, save) : [];
            if (hiding.length > 0) rustles.current += 1;
            const found =
              rustles.current >= GRASS_STEPS || (hiding.length > 0 && Math.random() < 0.2);
            if (!found) {
              go(moved);
              return false;
            }
            rustles.current = 0;
            go(moved, onFinding(save, hiding[Math.floor(Math.random() * hiding.length)]));
            return true;
          }}
          onMeet={(role) => start(onMeeting(story, save, role))}
          onSign={narrate}
          onExit={leaveBy}
        />
        <p key={`sign ${save.map}`} className="gb-place">
          {map.name}
        </p>
        {event?.kind === 'talk' && (
          <Talk
            key={now.queue.length}
            who={event.who}
            lines={event.lines}
            cast={cast}
            fill={say}
            box={box}
            onDone={next}
          />
        )}
      </div>
      <p className="px-1 text-center leading-tight text-lilac">{goal(story, save)}</p>
      <div className="flex flex-1 flex-col justify-center">
        <Pad
          busy={event !== undefined}
          onHold={(dir) => controls.current?.hold(dir)}
          onA={() => (event ? box.current?.click() : controls.current?.press())}
          onCrew={() =>
            save.crew.length > 0
              ? setMenu('crew')
              : narrate('You haven’t got a crew yet. Someone’s about to help with that.')
          }
          onMap={() => setMenu('map')}
          onYou={() => setMenu('you')}
        />
      </div>
    </Page>
  );
}

function StoryBattle({
  pack,
  rules,
  story,
  save,
  fight,
  onFinish,
  onExit,
}: {
  pack: Pack;
  rules: Ruleset;
  story: Story;
  save: Save;
  fight: Fight;
  onFinish: (won: boolean) => void;
  onExit: () => void;
}) {
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const [sides] = useState(() =>
    storyBattle(rules, story, fight, {
      team: save.crew.slice(0, 3),
      starter: starterOf(save),
      losses: save.losses[keyOf(fight)] ?? 0,
    }),
  );
  const them = opponentOf(story, fight);
  const found = fight.kind === 'found' && sides.rules.cast.get(theirs(fight.friend));
  return (
    <Battle
      rules={sides.rules}
      title={pack.meta.title}
      team={sides.team}
      foes={sides.foes}
      difficulty="normal"
      seed={seed}
      story={{
        scene: sceneOf(story, fight),
        challenge: found
          ? `${found.name} will join you, if you can win!`
          : `${them!.name} wants a battle!`,
        levels: sides.levels,
        onFinish,
      }}
      onExit={onExit}
    />
  );
}

function Page({
  title,
  label,
  onExit,
  children,
}: {
  title?: string;
  label?: string;
  onExit?: () => void;
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col gap-3 px-2 pt-[max(0.375rem,env(safe-area-inset-top))] pb-4">
      {(title || onExit) && (
        <header className="flex min-h-8 items-center justify-between gap-3">
          {onExit && (
            <button type="button" onClick={onExit} className="gb-chip shrink-0">
              {label}
            </button>
          )}
          {title && <p className="min-w-0 truncate text-lg">{title}</p>}
        </header>
      )}
      {children}
    </main>
  );
}
