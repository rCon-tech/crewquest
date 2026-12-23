'use client';

import {
  Rng,
  chooseAction,
  chooseReplacement,
  playTurn,
  replaceFainted,
  startBattle,
  type Action,
  type BattleEvent,
  type BattleState,
  type Difficulty,
  type Ruleset,
} from '@crewquest/engine';
import type { CastMember } from '@crewquest/pack-schema';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { savedSpeed, saveSpeed, type Speed } from '@/lib/battle-speed';
import { emptyStage, playback, TYPE_MS, viewOf, type Step } from '@/lib/playback';
import { saveResult } from '@/lib/record';
import { Actions, ChooseReplacement } from './BattleControls';
import { SidePanel } from './BattleHud';
import { HomeLink } from './Handheld';
import { sceneFor, Stage } from './Stage';

type Playing = {
  /** Where the battle really is. The screen catches up with it one step at a time. */
  state: BattleState;
  /** Where it was before the turn now playing, so the buttons don't give away what's coming. */
  before: BattleState;
  steps: Step[];
  at: number;
  /** Counts every step ever shown, so the stage knows when a new one starts. */
  shown: number;
};

export function Battle({
  rules,
  title,
  team,
  foes,
  difficulty,
  seed,
  onExit,
}: {
  rules: Ruleset;
  title: string;
  team: string[];
  foes: string[];
  difficulty: Difficulty;
  seed: number;
  onExit: () => void;
}) {
  const cpuRandom = useMemo(() => {
    const rng = new Rng(seed ^ 0x2f6b);
    return () => rng.next();
  }, [seed]);
  const [{ state, before, steps, at, shown }, setPlaying] = useState<Playing>(() => {
    const start = startBattle(rules, [team, foes], seed);
    const empty = emptyStage(start.state);
    const challenger = start.state.teams[1].battlers[0].member.friend;
    return {
      state: start.state,
      before: start.state,
      steps: [
        {
          text: `${challenger} and crew want a battle!`,
          cue: { kind: 'versus' },
          view: empty,
          ms: 2600,
        },
        ...playback(rules, empty, start.state, start.events),
      ],
      at: 0,
      shown: 0,
    };
  });
  const [ready, setReady] = useState(false);
  const [speed, setSpeed] = useState<Speed>(savedSpeed);
  const members = useMemo(
    () => state.teams.map((t) => t.battlers.map((b) => b.member)) as [CastMember[], CastMember[]],
    // Nobody joins or leaves a team during a battle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seed],
  );

  // Team select is a long page on a phone. Without this the battle would open part-way down.
  // In braces because newer browsers return a promise here, which React would take for a clean-up.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const step = steps[at] as Step | undefined;
  const watching = step !== undefined;
  const view = step?.view ?? viewOf(state);
  const over = state.phase.kind === 'over' && !watching;

  const next = useCallback(
    () => setPlaying((p) => ({ ...p, at: Math.min(p.steps.length, p.at + 1), shown: p.shown + 1 })),
    [],
  );
  useEffect(() => {
    if (!ready || !step) return;
    const timer = setTimeout(next, step.ms / speed);
    return () => clearTimeout(timer);
  }, [ready, step, speed, next]);

  /** Applies the player's step, then whatever the CPU must do before the player's next choice. */
  const advance = (move: (s: BattleState) => { state: BattleState; events: BattleEvent[] }) => {
    if (watching) return;
    const first = move(state);
    let after = first.state;
    const events = [...first.events];
    // The CPU sends in its replacement straight away when the player has nothing to choose.
    while (after.phase.kind === 'replace' && !after.phase.sides.includes(0)) {
      const pick = chooseReplacement(rules, after, 1, difficulty, cpuRandom);
      const r = replaceFainted(rules, after, 1, pick);
      after = r.state;
      events.push(...r.events);
    }
    if (after.phase.kind === 'over') saveResult(after.phase.winner);
    const more = playback(rules, viewOf(state), after, events);
    setPlaying((p) => ({ state: after, before: state, steps: more, at: 0, shown: p.shown + 1 }));
  };

  const act = (action: Action) =>
    advance((s) => playTurn(rules, s, [action, chooseAction(rules, s, 1, difficulty, cpuRandom)]));

  const replace = (to: number) =>
    advance((s) => {
      const mine = replaceFainted(rules, s, 0, to);
      if (mine.state.phase.kind !== 'replace') return mine;
      const pick = chooseReplacement(rules, mine.state, 1, difficulty, cpuRandom);
      const theirs = replaceFainted(rules, mine.state, 1, pick);
      return { state: theirs.state, events: [...mine.events, ...theirs.events] };
    });

  // The last line stays up while a step without one plays, such as the hit after a move.
  const line = steps.slice(0, at + 1).findLast((s) => s.text)?.text ?? '';
  const phase = state.phase;
  const choosing =
    phase.kind === 'replace' ? 'Who steps up next?' : `What will ${nameOf(state)} do?`;
  const versus = step?.cue?.kind === 'versus';
  const closeUp = step?.cue?.kind === 'close-up';
  // Winners keep dancing while you choose what to do next.
  const cue = step?.cue ?? (over ? (steps.at(-1)?.cue ?? null) : null);

  return (
    <main className="flex min-h-dvh flex-col gap-2 px-2 pt-[max(0.375rem,env(safe-area-inset-top))] pb-2">
      <header className="flex items-center justify-between gap-2">
        <button type="button" onClick={onExit} className="gb-chip">
          ← Crew
        </button>
        <h1 className="sr-only">{title}</h1>
        <span
          className="text-sm text-lilac"
          title="On an exact Initiative tie, this side goes first. Then it passes to the other side."
        >
          Ties: {state.firstOnTie === 0 ? 'you' : 'them'} first
        </span>
        <button
          type="button"
          className="gb-chip"
          aria-label={`Battle speed: ${speed === 1 ? 'normal' : 'double'}`}
          onClick={() => {
            const to = speed === 1 ? 2 : 1;
            setSpeed(to);
            saveSpeed(to);
          }}
        >
          Speed ×{speed}
        </button>
      </header>

      <div className="gb-screen relative overflow-hidden" onClick={watching ? next : undefined}>
        <Stage
          scene={sceneFor(seed)}
          teams={members}
          view={view}
          cue={cue}
          step={over ? shown - 1 : shown}
          speed={speed}
          onReady={() => setReady(true)}
        />
        <div
          className={`absolute inset-x-0 top-0 flex gap-2 p-1.5 transition-opacity duration-150 ${versus || closeUp ? 'opacity-0' : ''}`}
        >
          <SidePanel state={state} view={view} side={0} />
          <SidePanel state={state} view={view} side={1} />
        </div>
        {over && phase.kind === 'over' && (
          <p className="gb-result pointer-events-none absolute inset-x-0 top-[34%] text-center">
            {phase.winner === 0 ? 'You win!' : phase.winner === 1 ? 'They win' : 'A draw'}
          </p>
        )}
      </div>

      <MessageBox
        key={watching ? line : 'choose'}
        text={watching ? line : over ? line : choosing}
        speed={speed}
        onTap={watching ? next : undefined}
      />

      {over ? (
        <div className="flex flex-col items-center gap-2 pt-2">
          <button type="button" onClick={onExit} className="gb-button gb-red w-full text-2xl">
            Pick a new crew
          </button>
          <HomeLink />
        </div>
      ) : phase.kind === 'replace' && !watching ? (
        <ChooseReplacement state={state} onPick={replace} />
      ) : (
        <Actions
          // While the turn plays out, the buttons stay put but can't be pressed.
          key={state.turn}
          rules={rules}
          state={watching ? before : state}
          waiting={watching}
          onAct={act}
        />
      )}
    </main>
  );
}

const nameOf = (state: BattleState) => state.teams[0].battlers[state.teams[0].active].member.friend;

/** Types a line out. A tap finishes the line, and another moves on. */
function MessageBox({ text, speed, onTap }: { text: string; speed: number; onTap?: () => void }) {
  const [count, setCount] = useState(0);
  const typing = count < text.length;
  useEffect(() => {
    if (!typing) return;
    const timer = setTimeout(() => setCount((n) => n + 1), TYPE_MS / speed);
    return () => clearTimeout(timer);
  }, [typing, count, speed]);
  return (
    <button
      type="button"
      disabled={!onTap && !typing}
      onClick={() => (typing ? setCount(text.length) : onTap?.())}
      className="gb-panel relative h-[4.4rem] w-full shrink-0 text-left text-lg leading-[1.1]"
    >
      <span aria-live="polite" className="sr-only">
        {text}
      </span>
      <span aria-hidden>{text.slice(0, count)}</span>
      {onTap && !typing && (
        <span aria-hidden className="gb-cursor gb-more absolute right-1 bottom-0" />
      )}
    </button>
  );
}
