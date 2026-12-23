'use client';

import type { CastMember } from '@crewquest/pack-schema';
import { useEffect, useRef } from 'react';
import type { Cue, View } from '@/lib/playback';
import { STAGE_H, STAGE_W } from '@/lib/stage/pixels';
import { SCENES, type SceneId } from '@/lib/stage/scenes';
import { loadFigure } from '@/lib/stage/sprites';
import { BattleStage } from '@/lib/stage/stage';

const LIGHT: Record<SceneId, string> = {
  rooftop: '#ff9a5c',
  club: '#c04cff',
  street: '#4a8cff',
  festival: '#ffe9a8',
  pub: '#ffb45c',
  flat: '#ffc890',
  beach: '#fff0c0',
  campsite: '#ff9a4c',
  meadow: '#fff2b0',
  arena: '#8ab4ff',
};

export const sceneFor = (seed: number): SceneId => SCENES[Math.abs(seed) % SCENES.length];

/**
 * The picture of the battle. It plays `cue` from the start whenever `step` changes, and keeps
 * everyone breathing in between. Screen readers get the same story from the message box.
 */
export function Stage({
  scene,
  teams,
  view,
  cue,
  step,
  speed,
  onReady,
}: {
  scene: SceneId;
  teams: [CastMember[], CastMember[]];
  view: View;
  cue: Cue | null;
  step: number;
  speed: number;
  /** Called once everyone's picture has loaded. */
  onReady: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const now = useRef({ view, cue, step, speed });
  const ready = useRef(onReady);
  useEffect(() => {
    now.current = { view, cue, step, speed };
    ready.current = onReady;
  });

  useEffect(() => {
    const el = ref.current!;
    const c = el.getContext('2d')!;
    let live = true;
    let request = 0;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const load = (team: CastMember[]) => Promise.all(team.map((m) => loadFigure(m, LIGHT[scene])));
    Promise.all([
      load(teams[0]),
      load(teams[1]),
      // The canvas can't draw with the font until it has arrived, and plain text is no reason to stop.
      document.fonts.load('32px "Jersey 10"').catch(() => null),
    ]).then(([mine, theirs]) => {
      if (!live) return;
      const stage = new BattleStage(scene, [mine, theirs], calm);
      ready.current();
      let last = performance.now();
      let ms = 0;
      let t = 0;
      let playing = -1;
      const frame = (time: number) => {
        const { view, cue, step, speed } = now.current;
        // A tab left in the background comes back where it was, not minutes later.
        const passed = Math.min(100, Math.max(0, time - last));
        last = time;
        if (step !== playing) {
          playing = step;
          t = 0;
        } else t += passed * speed;
        ms += passed;
        const wide = Math.round(el.clientWidth * Math.min(3, window.devicePixelRatio || 1));
        if (wide > 0) {
          if (el.width !== wide) {
            el.width = wide;
            el.height = Math.round((wide * STAGE_H) / STAGE_W);
          }
          stage.draw(c, wide / STAGE_W, { view, cue, t, ms });
        }
        request = requestAnimationFrame(frame);
      };
      request = requestAnimationFrame(frame);
    });
    return () => {
      live = false;
      cancelAnimationFrame(request);
    };
  }, [scene, teams]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="block w-full bg-ink"
      style={{ aspectRatio: `${STAGE_W} / ${STAGE_H}` }}
    />
  );
}
