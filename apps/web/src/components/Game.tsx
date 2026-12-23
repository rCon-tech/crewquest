'use client';

import { buildRuleset, type Difficulty } from '@crewquest/engine';
import type { Pack } from '@crewquest/pack-schema';
import { useEffect, useMemo, useState } from 'react';
import { pickFoes } from '@/lib/foes';
import { loadPack } from '@/lib/packs';
import { prepareOffline } from '@/lib/offline';
import { Battle } from './Battle';
import { HomeLink } from './Handheld';
import { ModeMenu } from './ModeMenu';
import { StoryMode } from './story/StoryMode';
import { TeamSelect } from './TeamSelect';

type Stage =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  /** Story or battle. Skipped for a game with no story yet. */
  | { kind: 'menu' }
  | { kind: 'story' }
  | { kind: 'select' }
  | { kind: 'battle'; team: string[]; foes: string[]; difficulty: Difficulty; seed: number };

export function Game({ gameId }: { gameId: string }) {
  const [pack, setPack] = useState<Pack | null>(null);
  const [stage, setStage] = useState<Stage>({ kind: 'loading' });

  useEffect(() => {
    let live = true;
    loadPack(gameId)
      .then((result) => {
        if (!live) return;
        if (result.kind === 'ok') {
          setPack(result.pack);
          setStage(firstStage(result.pack));
        } else if (result.kind === 'missing') {
          setStage({ kind: 'error', message: 'We couldn’t find that game. Check the link.' });
        } else {
          setStage({ kind: 'error', message: 'This game didn’t load properly.' });
          console.error(result.errors);
        }
      })
      .catch((e: Error) => live && setStage({ kind: 'error', message: e.message }));
    return () => {
      live = false;
    };
  }, [gameId]);

  // Someone sent straight here can install the app without ever seeing the home screen.
  useEffect(() => void prepareOffline(), []);

  const rules = useMemo(() => (pack ? buildRuleset(pack) : null), [pack]);

  if (stage.kind === 'loading') return <Centered>Loading your crew…</Centered>;
  if (stage.kind === 'error' || !pack || !rules) {
    return (
      <Centered>
        <p>{stage.kind === 'error' ? stage.message : 'Something went wrong.'}</p>
        <HomeLink />
      </Centered>
    );
  }
  if (stage.kind === 'menu' && pack.story) {
    return (
      <ModeMenu
        gameId={gameId}
        pack={pack}
        story={pack.story}
        onStory={() => setStage({ kind: 'story' })}
        onBattle={() => setStage({ kind: 'select' })}
      />
    );
  }
  if (stage.kind === 'story' && pack.story) {
    return (
      <StoryMode
        gameId={gameId}
        pack={pack}
        story={pack.story}
        onExit={() => setStage({ kind: 'menu' })}
      />
    );
  }
  if (stage.kind !== 'battle') {
    return (
      <TeamSelect
        pack={pack}
        onBack={pack.story ? () => setStage({ kind: 'menu' }) : undefined}
        onStart={(team, difficulty) => {
          const seed = Math.floor(Math.random() * 2 ** 31);
          setStage({ kind: 'battle', team, foes: pickFoes(pack, team, seed), difficulty, seed });
        }}
      />
    );
  }
  return (
    <Battle
      key={stage.seed}
      rules={rules}
      title={pack.meta.title}
      team={stage.team}
      foes={stage.foes}
      difficulty={stage.difficulty}
      seed={stage.seed}
      onExit={() => setStage({ kind: 'select' })}
    />
  );
}

/** A link can go straight to one mode with #story or #battle. */
function firstStage(pack: Pack): Stage {
  if (!pack.story || window.location.hash === '#battle') return { kind: 'select' };
  return { kind: window.location.hash === '#story' ? 'story' : 'menu' };
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center *:self-center">
      {children}
    </main>
  );
}
