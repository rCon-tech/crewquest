'use client';

import {
  buildRuleset,
  egoOf,
  foesAt,
  storyBattle,
  storyRules,
  type Fight,
} from '@crewquest/engine';
import type { Pack, SceneId, Story } from '@crewquest/pack-schema';
import { useEffect, useMemo, useState } from 'react';
import {
  answer,
  begin,
  clearStory,
  crewOf,
  finish,
  friendIn,
  lookAt,
  next,
  readStory,
  savedStory,
  saveStory,
  script,
  type Moment,
  type Playing,
} from '@/lib/story/play';
import { Battle } from '../Battle';
import { Dare } from './Dare';
import { Explore } from './Explore';
import { MorningAfter } from './MorningAfter';
import { NightCard } from './NightCard';
import { PickCrew } from './PickCrew';
import { Talk } from './Talk';
import { WhoAreYou } from './WhoAreYou';

/** Plays a game's story from start to finish, saving as it goes. */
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
  const [playing, setPlaying] = useState<Playing | null>(() => readStory(savedStory(gameId), pack));
  const cast = useMemo(() => new Map(pack.cast.map((c) => [c.id, c])), [pack]);
  const me = playing?.progress.me ?? '';
  const glowing = playing?.progress.glowing ?? false;
  const rules = useMemo(() => storyRules(buildRuleset(pack), me, glowing), [pack, me, glowing]);
  const go = (to: Playing | null) => {
    if (!to) return;
    setPlaying(to);
    saveStory(gameId, story, to);
  };
  const place = playing ? `${playing.progress.stop} ${JSON.stringify(playing.moment)}` : '';
  // In braces because newer browsers return a promise here, which React would take for a clean-up.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [place]);

  if (!playing) {
    return (
      <Page onExit={onExit}>
        <WhoAreYou pack={pack} story={story} onPick={(id) => go(begin(id))} />
      </Page>
    );
  }

  const { progress, moment } = playing;
  const stop = story.stops[progress.stop];
  const onwards = () => go(next(story, playing));
  const show = (m: Moment) => go({ progress, moment: m });

  if (moment.kind === 'battle') {
    return (
      <StoryBattle
        key={progress.losses + place}
        rules={rules}
        pack={pack}
        story={story}
        playing={playing}
        moment={moment}
        onFinish={(won) => go(finish(story, playing, moment.fight, won))}
        onExit={() => show({ kind: 'explore' })}
      />
    );
  }

  const lines = script(story, playing);
  if (moment.kind === 'glow-up') {
    const { name, bio } = cast.get(me)!.glowUp;
    lines.push({ who: null, ego: false, text: `You’re ${name} now. ${bio}` });
  }
  return (
    <Page onExit={onExit} title={moment.kind === 'card' ? undefined : stopName(story, playing)}>
      {lines.length > 0 ? (
        <Talk
          key={place}
          scene={sceneOf(story, playing)}
          lines={lines}
          me={me}
          cast={cast}
          behind={
            moment.kind === 'ending'
              ? 'everyone'
              : moment.kind === 'glow-up'
                ? 'glow-up'
                : undefined
          }
          onDone={onwards}
        />
      ) : moment.kind === 'card' || moment.kind === 'stamp' ? (
        <NightCard
          key={place}
          pack={pack}
          story={story}
          progress={progress}
          finished={moment.kind === 'stamp'}
          onGo={onwards}
        />
      ) : moment.kind === 'explore' ? (
        <Explore
          key={place}
          story={story}
          stop={stop}
          progress={progress}
          cast={cast}
          onThing={(i) => go(lookAt(playing, i))}
          onLookout={(index) => show({ kind: 'challenge', index })}
          onBoss={() =>
            // Having had your say once, a second go is straight to it.
            show(
              progress.losses > 0
                ? { kind: 'crew', fight: { kind: 'boss' } }
                : { kind: 'entrance' },
            )
          }
        />
      ) : moment.kind === 'dare' ? (
        <Dare
          key={place}
          stop={stop}
          boss={cast.get(stop.boss.friend)!}
          onAnswer={(i) => go(answer(story, playing, i))}
        />
      ) : moment.kind === 'crew' ? (
        <PickCrew
          key={place}
          crew={crewOf(story, progress).map((id) => rules.cast.get(id)!)}
          foes={foesAt(story, progress.stop, moment.fight, crewOf(story, progress).length).map(
            (id) => rules.cast.get(egoOf(id))!,
          )}
          last={progress.team}
          losses={progress.losses}
          rattled={progress.rattled && moment.fight.kind === 'boss'}
          onFight={(team) =>
            go({
              progress: { ...progress, team },
              moment: { kind: 'battle', fight: moment.fight, team },
            })
          }
          onBack={() => show({ kind: 'explore' })}
        />
      ) : (
        <MorningAfter
          pack={pack}
          story={story}
          progress={progress}
          onAgain={() => {
            clearStory(gameId);
            setPlaying(null);
          }}
        />
      )}
    </Page>
  );
}

function StoryBattle({
  rules,
  pack,
  story,
  playing,
  moment,
  onFinish,
  onExit,
}: {
  rules: ReturnType<typeof storyRules>;
  pack: Pack;
  story: Story;
  playing: Playing;
  moment: { fight: Fight; team: string[] };
  onFinish: (won: boolean) => void;
  onExit: () => void;
}) {
  const { progress } = playing;
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const [sides] = useState(() =>
    storyBattle(story, progress.stop, moment.fight, {
      me: progress.me,
      team: moment.team,
      glowing: progress.glowing,
      losses: progress.losses,
      rattled: progress.rattled,
    }),
  );
  const foe = rules.cast.get(egoOf(friendIn(story, progress, moment.fight)))!;
  return (
    <Battle
      rules={rules}
      title={pack.meta.title}
      team={sides.team}
      foes={sides.foes}
      difficulty="normal"
      seed={seed}
      story={{
        scene: story.stops[progress.stop].scene,
        challenge: `${foe.name} wants a battle!`,
        onFinish,
      }}
      onExit={onExit}
    />
  );
}

/** The opening is where the night starts, and the end is where it finishes. */
const sceneOf = (story: Story, { progress }: Playing): SceneId => story.stops[progress.stop].scene;

const stopName = (story: Story, { progress, moment }: Playing) =>
  moment.kind === 'opening' || moment.kind === 'glow-up' || moment.kind === 'epilogue'
    ? undefined
    : story.stops[progress.stop].name;

function Page({
  title,
  onExit,
  children,
}: {
  title?: string;
  onExit: () => void;
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col gap-3 px-2 pt-[max(0.375rem,env(safe-area-inset-top))] pb-4">
      <header className="flex items-center justify-between gap-3">
        <button type="button" onClick={onExit} className="gb-chip">
          ← Menu
        </button>
        {title && <p className="min-w-0 truncate text-lg">{title}</p>}
      </header>
      {children}
    </main>
  );
}
