'use client';

import type { CastMember, Story } from '@crewquest/pack-schema';
import { useEffect, useImperativeHandle, useRef } from 'react';
import type { Design } from '@/lib/art/design';
import { mix, rect, type Ctx } from '@/lib/stage/pixels';
import { at, mapOf, route, solid, STEP, type Dir, type MapId, type Placed, type Role, type Spot } from '@/lib/world/maps'; // prettier-ignore
import { paintMap, TILE } from '@/lib/world/paint';
import { headOf, SHARP } from '@/lib/world/friend';
import { DETAIL, figureOf, PERSON_FOOT, PERSON_H, PERSON_W } from '@/lib/world/people';

/** What fits on the screen, in art pixels: 13 tiles by 12. */
const VIEW_W = 208;
const VIEW_H = 192;
/** Where feet go on a tile, down from its top, and how far above them a friend's chin is. */
const FOOT = 14;
const CHIN = 13;
const STEP_MS = 185;
const FADE_MS = 220;

type Step = 0 | 1 | 2;
/** To the nearest pixel on the screen, which is finer than the map's own. */
const fine = (v: number) => Math.round(v * SHARP) / SHARP;

export type Controls = { hold: (dir: Dir | null) => void; press: () => void };

type Props = {
  story: Story;
  map: MapId;
  /** Where you are when the map opens. After that the map keeps track and says so with `onStep`. */
  start: Spot;
  facing: Dir;
  you: Design;
  /** Who's first in your crew. They walk behind you. */
  follower: CastMember | null;
  people: Placed[];
  /** Whoever will come over as soon as they see you. */
  watcher: Placed | null;
  /** Something else is going on, so nobody moves. */
  busy: boolean;
  /** Says whether that set something off, so you stop there. */
  onStep: (spot: Spot, facing: Dir) => boolean;
  onMeet: (role: Role) => void;
  onSign: (text: string) => void;
  /** A door, some stairs or the edge of the map. Gives what to do once it's gone dark, if you can go. */
  onExit: (spot: Spot) => (() => void) | null;
  controls: React.Ref<Controls>;
};

/** The world, seen from above. Walk with the pad or the arrow keys, or tap where you want to go. */
export function Overworld(props: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const now = useRef(props);
  const walk = useRef<Walk | null>(null);
  useEffect(() => {
    now.current = props;
  });
  useImperativeHandle(props.controls, () => ({
    hold: (dir) => walk.current?.hold(dir),
    press: () => walk.current?.press(),
  }));

  const { story, map } = props;
  useEffect(() => {
    const walking = new Walk(ref.current!, () => now.current);
    walk.current = walking;
    const keys: Record<string, Dir> = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
      w: 'up',
      s: 'down',
      a: 'left',
      d: 'right',
    };
    const typing = (e: KeyboardEvent) =>
      e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.('input, button');
    const down = (e: KeyboardEvent) => {
      if (now.current.busy || typing(e)) return;
      if (keys[e.key]) walking.hold(keys[e.key]);
      else if (e.key === ' ' || e.key === 'Enter') walking.press();
      else return;
      e.preventDefault();
    };
    const up = (e: KeyboardEvent) => keys[e.key] && walking.release(keys[e.key]);
    const letGo = () => walking.hold(null);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', letGo);
    let request = requestAnimationFrame(function frame(time) {
      walking.frame(time);
      request = requestAnimationFrame(frame);
    });
    return () => {
      cancelAnimationFrame(request);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', letGo);
    };
  }, [story, map]);

  return (
    <canvas
      ref={ref}
      width={VIEW_W * SHARP}
      height={VIEW_H * SHARP}
      role="img"
      aria-label={`${mapOf(story, map).name}. Tap to walk.`}
      onPointerDown={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        walk.current?.tap(
          ((e.clientX - box.left) / box.width) * VIEW_W,
          ((e.clientY - box.top) / box.height) * VIEW_H,
        );
      }}
      className="block w-full touch-none bg-ink"
    />
  );
}

/** Everything that moves on one map. */
class Walk {
  private spot: Spot;
  private from: Spot;
  private facing: Dir;
  /** How far through a step, from 0 to 1. */
  private t = 1;
  private foot = 0;
  /** Where the one behind you is, and where they're coming from. */
  private behind: { spot: Spot; from: Spot };
  private held: Dir | null = null;
  private path: Dir[] = [];
  private last = 0;
  private ms = 0;
  private fade: { t: number; out: boolean; then?: () => void } | null = { t: 0, out: false };
  private coming: { who: Placed; x: number; to: number; wait: number } | null = null;
  /** Something's been set off, but it hasn't come up on screen yet. */
  private waiting = false;
  private view = { x: 0, y: 0 };
  private readonly c: Ctx;
  private readonly map;
  private readonly art;

  constructor(
    el: HTMLCanvasElement,
    private readonly props: () => Props,
  ) {
    this.c = el.getContext('2d')!;
    this.c.imageSmoothingEnabled = false;
    const { story, map, start, facing } = props();
    this.map = mapOf(story, map);
    this.art = paintMap(this.map);
    this.spot = this.from = start;
    this.facing = facing;
    this.behind = { spot: start, from: start };
  }

  private get stuck() {
    return this.props().busy || this.waiting || this.coming !== null || this.fade?.out === true;
  }

  hold(dir: Dir | null): void {
    this.held = dir;
    if (dir) this.path = [];
  }

  release(dir: Dir): void {
    if (this.held === dir) this.held = null;
  }

  private personAt = (spot: Spot) => this.props().people.find((p) => at(p) === at(spot));

  private stop(): void {
    this.waiting = true;
    this.held = null;
    this.path = [];
  }

  /** Talks to, or reads, whatever is in front of you. Reaches over a counter too. */
  press(): void {
    if (this.stuck || this.t < 1) return;
    const step = STEP[this.facing];
    const next = { x: this.spot.x + step.x, y: this.spot.y + step.y };
    const over = { x: next.x + step.x, y: next.y + step.y };
    const table = this.map.tiles[next.y]?.[next.x] === 't';
    const person = this.personAt(next) ?? (table ? this.personAt(over) : undefined);
    const sign = this.map.signs.get(at(next));
    if (person) this.props().onMeet(person.role);
    else if (sign) this.props().onSign(sign);
    if (person || sign) this.stop();
  }

  tap(x: number, y: number): void {
    if (this.stuck) return;
    const to = {
      x: Math.floor((x + this.view.x) / TILE),
      y: Math.floor((y + this.view.y) / TILE),
    };
    // People are taller than their tile, so a tap on a face is a tap on them.
    const below = { x: to.x, y: to.y + 1 };
    const target = !this.personAt(to) && this.personAt(below) ? below : to;
    this.path = route(this.map, this.spot, target, (s) => this.personAt(s) !== undefined);
    if (at(target) === at(this.spot)) this.press();
  }

  private step(dir: Dir): void {
    const turned = this.facing !== dir;
    this.facing = dir;
    const next = { x: this.spot.x + STEP[dir].x, y: this.spot.y + STEP[dir].y };
    const door = this.map.buildings.find((b) => at(b.door) === at(next));
    if (this.map.exits.has(at(next)) || door) {
      this.path = [];
      this.held = null;
      const go = this.props().onExit(next);
      if (go) this.leave(next, go);
      else this.stop();
      return;
    }
    if (solid(this.map, next) || this.personAt(next)) {
      // Walking up to someone on purpose means talking to them. Bumping into them doesn't.
      const arrived = this.path.length === 0 && this.held === null;
      this.path = [];
      if (arrived) this.press();
      return;
    }
    if (turned && this.held) this.path = [];
    this.behind = { spot: this.spot, from: this.behind.spot };
    this.from = this.spot;
    this.spot = next;
    this.t = 0;
    this.foot = 1 - this.foot;
  }

  /** Steps through a door as the picture goes dark. */
  private leave(next: Spot, then: () => void): void {
    this.from = this.spot;
    this.spot = next;
    this.behind = { spot: this.from, from: this.behind.spot };
    this.t = 0;
    this.fade = { t: 0, out: true, then };
  }

  private arrived(): void {
    if (this.fade?.out) return;
    const { onStep, watcher } = this.props();
    if (onStep(this.spot, this.facing)) return this.stop();
    if (!watcher) return;
    const near = this.spot.y === watcher.y || this.spot.y === watcher.y - 1;
    if (!near) return;
    this.path = [];
    this.held = null;
    const to = this.spot.y === watcher.y ? this.spot.x + 1 : watcher.x;
    this.coming = { who: watcher, x: watcher.x, to, wait: 650 };
  }

  private update(passed: number): void {
    this.ms += passed;
    if (this.fade) {
      this.fade.t += passed / FADE_MS;
      if (this.fade.t >= 1) {
        this.fade.then?.();
        // Going out it stays dark, and the next map fades in.
        if (this.fade.out) this.fade.then = undefined;
        else this.fade = null;
      }
    }
    if (this.coming) {
      const c = this.coming;
      if (c.wait > 0) c.wait -= passed;
      else if (c.x > c.to) c.x = Math.max(c.to, c.x - passed / STEP_MS);
      else {
        if (this.spot.y === c.who.y) this.facing = 'right';
        this.props().onMeet(c.who.role);
        // Left where they are until the battle has taken over the screen.
        c.wait = Infinity;
      }
    }
    if (this.t < 1) {
      this.t = Math.min(1, this.t + passed / STEP_MS);
      if (this.t === 1) this.arrived();
    }
    if (this.t === 1 && !this.stuck && !this.fade) {
      const dir = this.held ?? this.path.shift();
      if (dir) this.step(dir);
    }
    if (this.props().busy) {
      this.waiting = false;
      this.held = null;
      this.path = [];
    } else if (this.coming?.wait === Infinity) this.coming = null;
  }

  frame(time: number): void {
    // A tab left in the background carries on from where it was.
    const passed = this.last === 0 ? 0 : Math.min(60, time - this.last);
    this.last = time;
    this.update(passed);
    this.draw();
  }

  private draw(): void {
    const { c, map, art } = this;
    const { people, you, follower } = this.props();
    const slide = (from: Spot, to: Spot) => ({
      x: (from.x + (to.x - from.x) * this.t) * TILE,
      y: (from.y + (to.y - from.y) * this.t) * TILE,
    });
    const me = slide(this.from, this.spot);
    const camera = (middle: number, size: number, view: number) =>
      size <= view
        ? Math.round((size - view) / 2)
        : fine(Math.min(size - view, Math.max(0, middle + TILE / 2 - view / 2)));
    this.view = {
      x: camera(me.x, map.w * TILE, VIEW_W),
      y: camera(me.y, map.h * TILE, VIEW_H),
    };
    c.setTransform(SHARP, 0, 0, SHARP, 0, 0);
    rect(c, map.inside ? '#181424' : '#1c3c34', 0, 0, VIEW_W, VIEW_H);
    c.translate(-this.view.x, -this.view.y);
    c.drawImage(art.ground, 0, 0);
    this.water();

    type Thing = { base: number; draw: () => void };
    const things: Thing[] = art.standing
      .filter((s) => s.x < this.view.x + VIEW_W && s.x + s.image.width > this.view.x)
      .map((s) => ({ base: s.base, draw: () => c.drawImage(s.image, s.x, s.y) }));
    const figure = (look: Design, dir: Dir, step: Step, x: number, y: number): Thing => ({
      base: y + 13,
      draw: () => {
        this.shadow(x, y);
        this.person(figureOf(look, dir, step), x, y);
        this.grassOver(x, y);
      },
    });
    const { coming } = this;
    for (const p of people) {
      const comes = coming && coming.who.role === p.role;
      const x = comes ? coming.x : p.x;
      const walking = comes && coming.wait <= 0 && coming.x > coming.to;
      const step = walking ? ([1, 0, 2, 0] as const)[Math.floor(this.ms / 95) % 4] : 0;
      things.push(figure(p.look, this.facingOf(p), step, x * TILE, p.y * TILE));
    }
    const step = this.t < 0.6 ? (this.foot ? 2 : 1) : 0;
    things.push(figure(you, this.facing, step, me.x, me.y));
    if (follower && at(this.behind.spot) !== at(this.spot)) {
      const b = slide(this.behind.from, this.behind.spot);
      things.push({ base: b.y + 12, draw: () => this.follow(follower, step, b.x, b.y) });
    }
    things.sort((a, b) => a.base - b.base).forEach((t) => t.draw());

    if (coming && coming.wait > 0 && coming.wait < 1000) {
      const [x, y] = [coming.x * TILE + 3, coming.who.y * TILE - 32];
      rect(c, '#282440', x, y, 10, 13);
      rect(c, '#ffffff', x + 1, y + 1, 8, 11);
      rect(c, '#e03848', x + 4, y + 2, 2, 6);
      rect(c, '#e03848', x + 4, y + 9, 2, 2);
    }
    c.setTransform(SHARP, 0, 0, SHARP, 0, 0);
    if (this.fade) {
      const dark = this.fade.out ? this.fade.t : 1 - this.fade.t;
      c.globalAlpha = Math.min(1, dark);
      rect(c, '#100c1c', 0, 0, VIEW_W, VIEW_H);
      c.globalAlpha = 1;
    }
  }

  /** Whoever you're talking to turns to look at you. */
  private facingOf(p: Placed): Dir {
    const [dx, dy] = [this.spot.x - p.x, this.spot.y - p.y];
    const close = Math.abs(dx) + Math.abs(dy) <= 2 && (dx === 0 || dy === 0);
    if (!close || !this.props().busy) return p.facing;
    if (dx !== 0) return dx > 0 ? 'right' : 'left';
    return dy > 0 ? 'down' : 'up';
  }

  private shadow(x: number, y: number): void {
    this.c.globalAlpha = 0.25;
    rect(this.c, '#182038', x + 3, y + 12, 10, 3);
    rect(this.c, '#182038', x + 2, y + 13, 12, 1);
    this.c.globalAlpha = 1;
  }

  private grassOver(x: number, y: number): void {
    const [tx, ty] = [Math.round(x / TILE), Math.round(y / TILE)];
    if (this.map.tiles[ty]?.[tx] === '"') this.c.drawImage(this.art.blades, tx * TILE, ty * TILE);
  }

  private person(image: HTMLCanvasElement, x: number, y: number): void {
    const left = fine(x) + TILE / 2 - PERSON_W / DETAIL / 2;
    const top = fine(y) + FOOT - PERSON_FOOT / DETAIL;
    this.c.drawImage(image, left, top, PERSON_W / DETAIL, PERSON_H / DETAIL);
  }

  /** The friend behind you, with their own face. It always shows, so you can see who it is. */
  private follow(member: CastMember, step: Step, x: number, y: number): void {
    const { from, spot } = this.behind;
    const dir =
      spot.x < from.x ? 'left' : spot.x > from.x ? 'right' : spot.y < from.y ? 'up' : 'down';
    const src = member.sprite?.photo;
    this.shadow(x, y);
    if (!src) this.person(figureOf(member.look, dir, step), x, y);
    else {
      this.person(figureOf(member.look, dir === 'up' ? 'down' : dir, step, true), x, y);
      const head = headOf(src);
      if (head) {
        const { c } = this;
        // It nods along with each step, and breathes when you stop.
        const nod = step ? 1 : Math.sin(this.ms / 420) > 0.4 ? 0.5 : 0;
        const lean = step === 0 ? 0 : step === 1 ? -0.06 : 0.06;
        c.save();
        c.translate(fine(x) + TILE / 2, fine(y) + FOOT - CHIN + nod);
        c.rotate(lean);
        c.imageSmoothingEnabled = lean !== 0;
        c.drawImage(head.image, head.x, head.y, head.w, head.h);
        c.restore();
      }
    }
    this.grassOver(x, y);
  }

  private water(): void {
    const light = mix(this.art.colour, '#ffffff', 0.45);
    const beat = Math.floor(this.ms / 420);
    for (const { x, y } of this.art.water) {
      const [l, t] = [x * TILE, y * TILE];
      const shift = (beat + x * 3 + y * 5) % 8;
      rect(this.c, light, l + 1 + shift, t + 7, 5, 1);
      rect(this.c, light, l + 2 + ((shift + 4) % 8), t + 12, 4, 1);
    }
  }
}
