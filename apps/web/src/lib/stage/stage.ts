import type { Side } from '@crewquest/engine';
import { CLOSE_UP_MS, FLIGHT_MS, type Cue, type View } from '@/lib/playback';
import { burstColours, drawBurst, drawCast, drawConfetti, drawDust, drawFlames, drawFlight, drawHeal, drawRest, drawSpeedLines, drawStat, drawStatus } from './effects'; // prettier-ignore
import { canvas, clamp, disc, easeIn, easeOut, lerp, mix, overshoot, part, rect, STAGE_H, STAGE_W, type Ctx, type Mark, type Point } from './pixels'; // prettier-ignore
import { paintScene, type Place } from './scenes';
import { DEEPER, type Scene } from './set';
import type { Figure } from './sprites';

/**
 * Draws the battle: a pixel-art scene, and in front of it everyone's photo as a stand-up cut-out.
 * Each frame depends only on what's passed in (the view, the cue and how far through it is), so
 * skipping ahead or changing speed can never leave the picture out of step with the battle.
 */

/** You're at the bottom left, close up. They're at the top right, further back and so smaller. */
const SPOT: Record<Side, { x: number; floor: number; scale: number }> = {
  0: { x: 64, floor: 185, scale: 1.08 },
  1: { x: 180, floor: 107, scale: 0.86 },
};
/** How far down the floor goes, in the scene's own measurements. */
const BOTTOM = STAGE_H + DEEPER;
/** How wide a figure's picture is drawn at full size. The person fills about the middle half. */
const FIGURE = 114;
const other = (side: Side): Side => (side === 0 ? 1 : 0);
const mark = (side: Side): Mark => {
  const spot = SPOT[side];
  return { ...spot, y: spot.floor - 46 * spot.scale };
};
const feet = (side: Side, dx = 0): Point => ({ x: SPOT[side].x + dx, y: SPOT[side].floor });

/** Where a cut-out is and how it's being held. */
type Pose = {
  x: number;
  y: number;
  /** Radians, turning about its feet. */
  lean: number;
  /** 1 faces you, 0 is edge-on, −1 shows its back. */
  turn: number;
  squash: number;
  scale: number;
  white: number;
  alpha: number;
};

export type Frame = {
  view: View;
  cue: Cue | null;
  /** How far into the cue we are, at normal speed. */
  t: number;
  /** The stage's own clock, for things that never stop moving. */
  ms: number;
};

export const paintForBattle = (place: Place): Scene => paintScene(place, BOTTOM);

export class BattleStage {
  private back = canvas(STAGE_W, STAGE_H);
  private fx = canvas(STAGE_W, STAGE_H);

  constructor(
    /** Painted down to `BOTTOM`. */
    private scene: Scene,
    private teams: [Figure[], Figure[]],
    /** Less movement: no shaking, flashing, spinning or zooming. */
    private calm: boolean,
  ) {}

  /** The scene, moved up so there's room on the floor for both sides. */
  private place(ms: number): void {
    const c = this.back.ctx;
    c.save();
    c.translate(0, -DEEPER);
    this.scene.draw(c, ms);
    c.restore();
  }

  /** `scale` is how many real pixels one art pixel covers. */
  draw(c: Ctx, scale: number, frame: Frame): void {
    const { cue, t, view } = frame;
    const ms = this.calm ? frame.ms / 4 : frame.ms;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    if (cue?.kind === 'close-up') return this.closeUp(c, cue, t, ms);
    if (cue?.kind === 'versus') return this.versus(c, t, ms);

    this.place(ms);
    for (const side of [1, 0] as const) this.stand(this.back.ctx, view, cue, side, t);

    const camera = this.camera(cue, t);
    c.setTransform(
      scale * camera.zoom,
      0,
      0,
      scale * camera.zoom,
      scale * (camera.x - camera.at.x * (camera.zoom - 1)),
      scale * (camera.y - camera.at.y * (camera.zoom - 1)),
    );
    // Wide enough that a shake never shows the edge.
    pixels(c, this.back.el);

    const big = cue?.kind === 'attack' && cue.big;
    if (big && !this.calm) {
      c.globalAlpha = 0.45 * part(t, 0, 160);
      rect(c, '#0c0620', -20, -20, STAGE_W + 40, STAGE_H + 40);
      c.globalAlpha = 1;
    }
    // Your side is nearer, so it goes in front.
    for (const side of [1, 0] as const) {
      if (cue?.kind === 'attack' && cue.side === side && cue.mate !== undefined) {
        this.figure(c, this.teams[side][cue.mate], this.matePose(side, t, cue.wait));
      }
      const index = cue?.kind === 'leave' && cue.side === side ? cue.index : view.active[side];
      const pose = this.pose(frame, side, ms);
      if (pose) this.figure(c, this.teams[side][index], pose);
    }

    const fx = this.fx.ctx;
    fx.clearRect(0, 0, STAGE_W, STAGE_H);
    this.effects(fx, frame, ms);
    fx.save();
    fx.translate(0, -DEEPER);
    this.scene.front?.(fx, ms);
    fx.restore();
    pixels(c, this.fx.el);
    c.setTransform(scale, 0, 0, scale, 0, 0);
    this.words(c, cue, t);
  }

  /** The coloured base each cut-out slots into, with its shadow. */
  private stand(c: Ctx, view: View, cue: Cue | null, side: Side, t: number): void {
    const team = this.teams[side];
    const { x, floor, scale: k } = SPOT[side];
    const colour = team[view.active[side]].colour;
    const arriving = cue?.kind === 'enter' && cue.side === side && t < 330;
    const near = arriving ? part(t, 0, 330) : 1;
    const oval = (shade: string, drop: number, r: number, squash: number) =>
      disc(c, shade, x, floor + drop * k, r * k, squash);
    c.globalAlpha = 0.45;
    oval('#0c0620', 5, 47, 0.2);
    c.globalAlpha = 1;
    oval('#181430', 4, 42, 0.21);
    oval(mix(colour, '#181430', 0.45), 3, 40, 0.2);
    oval('#181430', 0, 41, 0.2);
    oval(colour, -1, 39, 0.19);
    oval(mix(colour, '#ffffff', 0.4), -2, 35, 0.16);
    oval(mix(colour, '#ffffff', 0.12), -1, 34, 0.16);
    if (view.up[side]) {
      c.globalAlpha = 0.4;
      oval('#181430', -1, 30 * near, 0.15);
      c.globalAlpha = 1;
    }
  }

  private camera(cue: Cue | null, t: number) {
    const still = { x: 0, y: 0, zoom: 1, at: { x: STAGE_W / 2, y: STAGE_H * 0.8 } };
    if (this.calm || !cue) return still;
    if (cue.kind === 'hit') {
      const power = { weak: 1, normal: 3, strong: 6, huge: 9 }[cue.strength];
      const after = t - HOLD_MS;
      const fade = after < 0 ? 0 : Math.max(0, 1 - after / 420);
      return {
        x: Math.round(Math.sin(after / 17) * power * fade),
        y: Math.round(Math.cos(after / 23) * power * 0.6 * fade),
        zoom: 1.02 + (power / 9) * 0.12 * (1 - easeOut(part(t, 60, 520))) - 0.02 * part(t, 60, 520),
        at: mark(cue.side),
      };
    }
    if (cue.kind === 'attack' && cue.big) {
      const zoom = 1 + 0.1 * easeOut(part(t, 0, cue.wait + 200));
      return { ...still, zoom, at: mark(cue.side) };
    }
    if (cue.kind === 'knock-out') {
      const after = t - 620;
      const fade = after < 0 ? 0 : Math.max(0, 1 - after / 240);
      return { ...still, y: Math.round(Math.sin(after / 16) * 3 * fade) };
    }
    return still;
  }

  /** How someone is standing, or null while they're off the stage. */
  private pose({ view, cue, t }: Frame, side: Side, ms: number): Pose | null {
    const mine = cue && 'side' in cue && cue.side === side;
    const spot = SPOT[side];
    const away = side === 0 ? -1 : 1;
    const breath = Math.sin(ms / 520 + side * 1.7);
    const asleep = view.battlers[side][view.active[side]].status === 'asleep';
    const pose: Pose = {
      x: spot.x,
      y: spot.floor,
      lean: breath * 0.014 + (asleep ? away * 0.16 + breath * 0.02 : 0),
      turn: 1,
      squash: 1 + breath * 0.008,
      scale: spot.scale,
      white: 0,
      alpha: 1,
    };
    if (mine && cue.kind === 'leave') {
      const p = part(t, 0, 520);
      pose.turn = this.calm ? 1 : Math.cos(p * Math.PI * 3);
      pose.y -= easeIn(p) * (spot.floor + 6) + Math.sin(part(t, 0, 160) * Math.PI) * -3;
      pose.alpha = this.calm ? 1 - p : 1;
      return p < 1 ? pose : null;
    }
    if (mine && cue.kind === 'knock-out') {
      const wobble = part(t, 0, 360);
      const fall = part(t, 360, 640);
      pose.lean = Math.sin(wobble * 15) * 0.09 * (1 - wobble * 0.3) + away * easeIn(fall) * 1.45;
      if (t > 640) pose.lean += -away * Math.abs(Math.sin(part(t, 640, 860) * Math.PI)) * 0.09;
      // Lands towards the middle, so the fall stays in the picture.
      pose.x -= away * easeIn(fall) * 26 * spot.scale;
      pose.alpha = 1 - part(t, 980, 1300);
      return pose.alpha > 0 ? pose : null;
    }
    if (!view.up[side]) return null;
    if (cue?.kind === 'win' && cue.winner === side) {
      const hop = Math.abs(Math.sin(t / 210));
      pose.y -= hop * 9 * spot.scale;
      pose.lean += Math.sin(t / 210) * 0.05;
      return pose;
    }
    if (!mine) return pose;
    switch (cue.kind) {
      case 'enter': {
        const drop = part(t, 0, 330);
        pose.y -= (1 - easeIn(drop)) * (spot.floor + 12);
        const settle = part(t, 330, 900);
        if (t > 330) {
          pose.lean += Math.sin(settle * 17) * 0.11 * (1 - settle);
          pose.squash *= 1 - Math.sin(part(t, 330, 480) * Math.PI) * 0.12;
        }
        if (!this.calm) pose.turn = drop < 1 ? Math.cos((1 - drop) * Math.PI * 2) : 1;
        return pose;
      }
      case 'attack': {
        // Wind up, throw yourself forward, then settle back.
        const wind = part(t, cue.wait - 200, cue.wait);
        const go = part(t, cue.wait, cue.wait + 130);
        const home = part(t, cue.wait + 240, cue.wait + FLIGHT_MS);
        const reach = cue.big ? 44 : 28;
        const push = easeOut(go) * (1 - home);
        const pull = Math.sin(wind * Math.PI * 0.5) * (1 - go);
        const move = -away * reach * push + away * 11 * pull;
        pose.x += move;
        // Along the line between the two of them.
        pose.y -= move * SLOPE;
        pose.lean += -away * 0.24 * push + away * 0.15 * pull;
        pose.y -= Math.sin(go * Math.PI) * 8 * (1 - home);
        pose.scale += (cue.big ? 0.12 : 0.06) * push;
        return pose;
      }
      case 'cast': {
        const p = part(t, cue.wait, cue.wait + FLIGHT_MS);
        pose.y -= Math.sin(p * Math.PI) * 9;
        pose.scale += Math.sin(p * Math.PI) * 0.05;
        return pose;
      }
      case 'hit': {
        const power = { weak: 0.4, normal: 0.8, strong: 1.25, huge: 1.7 }[cue.strength];
        // Everything freezes for a moment as it lands, which is what makes it feel heavy.
        const after = part(t, HOLD_MS, 560);
        const knock = t < HOLD_MS ? 1 : 1 - easeOut(after);
        pose.x += away * 15 * power * knock;
        pose.y -= away * 15 * power * knock * SLOPE;
        pose.lean = away * 0.2 * power * knock + Math.sin(after * 13) * 0.08 * power * (1 - after);
        pose.squash = 1 - 0.07 * power * knock;
        pose.white = this.calm
          ? 0
          : t < HOLD_MS
            ? 0.9
            : 0.9 * (1 - part(t, HOLD_MS, HOLD_MS + 130));
        return pose;
      }
      case 'hurt': {
        const p = part(t, 0, 420);
        pose.x += Math.sin(p * 26) * 4 * (1 - p);
        pose.white = this.calm ? 0 : 0.5 * (1 - part(t, 0, 200));
        return pose;
      }
      case 'stat': {
        const p = Math.sin(part(t, 0, 700) * Math.PI);
        pose.squash += (cue.rising ? 0.06 : -0.07) * p;
        return pose;
      }
      case 'heal':
      case 'rest':
      case 'streak':
        pose.y -= Math.abs(Math.sin(part(t, 0, 640) * Math.PI * 2)) * 6;
        return pose;
      default:
        return pose;
    }
  }

  /** The other half of a team-up jumps in from the wings, then goes in alongside. */
  private matePose(side: Side, t: number, wait: number): Pose {
    const { x, floor, scale } = SPOT[side];
    const away = side === 0 ? -1 : 1;
    const come = overshoot(part(t, 0, 240));
    const go = easeOut(part(t, wait, wait + 130)) * (1 - part(t, wait + 240, wait + FLIGHT_MS));
    const leave = easeIn(part(t, wait + 380, wait + FLIGHT_MS));
    return {
      x: x + away * scale * (110 - come * 78) - away * go * 52 + away * leave * 100,
      y: floor - 9 * scale - Math.sin(part(t, 0, 240) * Math.PI) * 24 + away * go * 52 * SLOPE,
      lean: -away * 0.2 * go,
      turn: 1,
      squash: 1,
      scale: 0.94 * scale,
      white: 0,
      alpha: 1,
    };
  }

  private figure(c: Ctx, f: Figure, p: Pose): void {
    c.save();
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.globalAlpha = p.alpha;
    c.translate(p.x, p.y);
    c.rotate(p.lean);
    const wide = Math.sign(p.turn || 1) * Math.max(0.04, Math.abs(p.turn));
    c.scale(wide * p.scale, p.squash * p.scale);
    c.drawImage(p.turn < 0 ? f.back : f.lit, -FIGURE / 2, -FIGURE, FIGURE, FIGURE);
    if (p.white > 0 && p.turn > 0) {
      c.globalAlpha = p.alpha * p.white;
      c.drawImage(f.white, -FIGURE / 2, -FIGURE, FIGURE, FIGURE);
    }
    c.restore();
  }

  private effects(c: Ctx, { view, cue, t }: Frame, ms: number): void {
    for (const side of [0, 1] as Side[]) {
      const b = view.battlers[side][view.active[side]];
      if (!view.up[side] || cue?.kind === 'enter') continue;
      drawFlames(c, mark(side), b.streak, ms);
      if (b.status) drawStatus(c, b.status, mark(side), ms);
    }
    if (!cue || !('side' in cue)) {
      if (cue?.kind === 'win' && cue.winner === 0) drawConfetti(c, t);
      return;
    }
    const me = mark(cue.side);
    switch (cue.kind) {
      case 'enter':
        drawDust(c, feet(cue.side), part(t, 330, 800), me.scale);
        break;
      case 'attack': {
        const to = mark(other(cue.side));
        const from = { ...me, x: lerp(me.x, to.x, 0.3), y: lerp(me.y, to.y, 0.3) };
        const p = part(t, cue.wait + 60, cue.wait + FLIGHT_MS);
        if (t > cue.wait && t < cue.wait + 300) drawDust(c, feet(cue.side), part(t, cue.wait, cue.wait + 300), 0.7 * me.scale); // prettier-ignore
        drawFlight(c, cue.type, from, to, p, cue.big);
        break;
      }
      case 'cast':
        drawCast(c, cue.type, me, part(t, cue.wait - 150, cue.wait + FLIGHT_MS));
        break;
      case 'hit': {
        const size = { weak: 13, normal: 20, strong: 28, huge: 37 }[cue.strength] * me.scale;
        drawBurst(c, cue.type, me, part(t, -40, 640), size, cue.amount * 31 + 7);
        break;
      }
      case 'heal':
        drawHeal(c, me, part(t, 0, 1100));
        break;
      case 'stat':
        drawStat(c, me, part(t, 0, 900), cue.rising);
        break;
      case 'rest':
        drawRest(c, me, part(t, 0, 850));
        break;
      case 'knock-out':
        drawDust(c, feet(cue.side, cue.side === 0 ? -34 : 34), part(t, 620, 1150), 1.2 * me.scale);
        break;
    }
  }

  /** Numbers that jump off whoever was hit. */
  private words(c: Ctx, cue: Cue | null, t: number): void {
    if (cue?.kind !== 'hit' && cue?.kind !== 'hurt' && cue?.kind !== 'heal') return;
    const p = part(t, 60, 760);
    if (p <= 0 || (p >= 1 && t > 1000)) return;
    const heal = cue.kind === 'heal';
    const strong = cue.kind === 'hit' && (cue.strength === 'strong' || cue.strength === 'huge');
    const pop = overshoot(part(t, 60, 260));
    const rise = Math.sin(part(t, 60, 420) * Math.PI) * 13;
    c.globalAlpha = 1 - part(t, 800, 1000);
    const { x, floor, scale } = SPOT[cue.side];
    const at = { x, y: floor - 90 * scale - rise + (heal ? -p * 6 : 0) };
    const colour = heal ? '#7dffa0' : strong ? '#ffe04a' : '#ffffff';
    write(c, `${heal ? '+' : ''}${cue.amount}`, at, (strong ? 36 : 27) * pop, colour);
    c.globalAlpha = 1;
  }

  /** The big moment: a photo fills the screen with the move's name across it. */
  private closeUp(c: Ctx, cue: Extract<Cue, { kind: 'close-up' }>, t: number, ms: number): void {
    const [light, mid, deep] = burstColours(cue.type);
    const way = cue.side === 0 ? 1 : -1;
    const fx = this.fx.ctx;
    fx.clearRect(0, 0, STAGE_W, STAGE_H);
    drawSpeedLines(fx, deep, this.calm ? 0 : t, way);
    // It opens from a slit across the middle, and closes the same way.
    const open = easeOut(part(t, 0, 190)) * (1 - easeIn(part(t, CLOSE_UP_MS - 130, CLOSE_UP_MS)));
    const shut = cue.who.length > 1 ? easeOut(part(t, 0, 190)) : open;
    this.place(ms);
    pixels(c, this.back.el);
    c.save();
    const half = (STAGE_H / 2) * Math.max(0.01, shut);
    c.beginPath();
    c.rect(0, STAGE_H / 2 - half, STAGE_W, half * 2);
    c.clip();
    pixels(c, this.fx.el);
    c.imageSmoothingEnabled = true;
    const slide = overshoot(part(t, 90, 420));
    const drift = part(t, 420, CLOSE_UP_MS) * 9;
    const two = cue.who.length > 1;
    const size = two ? 208 : 262;
    // Drawn from the back, so whoever called the move is in front.
    [...cue.who].reverse().forEach((who, n) => {
      const first = n === cue.who.length - 1;
      const from = two && !first ? -way : way;
      const rest = two ? STAGE_W / 2 - from * 52 : STAGE_W / 2 - way * 34;
      const x = rest - from * (1 - slide) * 260 + from * drift;
      const figure = this.teams[cue.side][who];
      // Lined up by the top of the hair, so the ribbon stays clear of the face.
      const top = Math.max(STAGE_H - size, 8 - figure.top * size);
      c.globalAlpha = 0.5;
      c.drawImage(figure.white, x - size / 2 - from * 5, top - 3, size, size);
      c.globalAlpha = 1;
      c.drawImage(figure.plain, x - size / 2, top, size, size);
    });
    // A slanted ribbon with the name on it.
    const ribbon = easeOut(part(t, 260, 480));
    const y = 162;
    c.save();
    c.translate(STAGE_W / 2 - way * (1 - ribbon) * STAGE_W, y);
    c.rotate(-0.05);
    rect(c, '#100820', -150, -19, 300, 40);
    rect(c, mid, -150, -17, 300, 3);
    rect(c, light, -150, 15, 300, 2);
    fit(c, cue.title.toUpperCase(), { x: 0, y: 0 }, 36, 214, light);
    c.restore();
    c.restore();
    if (!this.calm && t < 110) {
      c.globalAlpha = 0.7 * (1 - t / 110);
      rect(c, '#ffffff', 0, 0, STAGE_W, STAGE_H);
      c.globalAlpha = 1;
    }
  }

  /** Both crews face to face before it starts. */
  private versus(c: Ctx, t: number, ms: number): void {
    const colours = [this.teams[0][0].colour, this.teams[1][0].colour];
    const fx = this.fx.ctx;
    const come = overshoot(part(t, 0, 420));
    ([1, 0] as const).forEach((side) => {
      const way = side === 0 ? 1 : -1;
      fx.clearRect(0, 0, STAGE_W, STAGE_H);
      drawSpeedLines(fx, colours[side], this.calm ? 0 : ms, way);
      const top = side === 0 ? STAGE_H / 2 : 0;
      c.save();
      c.beginPath();
      if (side === 0) {
        c.moveTo(0, 116);
        c.lineTo(STAGE_W, 80);
        c.lineTo(STAGE_W, STAGE_H);
        c.lineTo(0, STAGE_H);
      } else c.rect(0, 0, STAGE_W, STAGE_H);
      c.clip();
      pixels(c, this.fx.el);
      c.imageSmoothingEnabled = true;
      const team = this.teams[side];
      // The lead stands at the front, on their own side's outer edge.
      for (let i = team.length - 1; i >= 0; i--) {
        const x = STAGE_W / 2 + way * (-62 + i * 60) - way * (1 - come) * 280;
        const size = i === 0 ? 134 : 116;
        c.drawImage(team[i].plain, x - size / 2, top + (side === 0 ? -8 : -30) + (i ? 12 : 0), size, size); // prettier-ignore
      }
      c.restore();
    });
    c.save();
    c.translate(STAGE_W / 2, 98);
    c.rotate(-0.149);
    rect(c, '#ffffff', -140, -2, 280, 4);
    c.restore();
    const pop = part(t, 380, 600);
    if (pop > 0) write(c, 'VS', { x: STAGE_W / 2, y: 98 }, lerp(110, 56, easeOut(pop)), '#ffe04a');
  }
}

/** How steeply the line from one side to the other climbs. */
const SLOPE = (SPOT[0].floor - SPOT[1].floor) / (SPOT[1].x - SPOT[0].x);

/** How long everything freezes as a hit lands. */
const HOLD_MS = 90;

function pixels(c: Ctx, el: HTMLCanvasElement): void {
  c.imageSmoothingEnabled = false;
  c.drawImage(el, 0, 0);
}

const FONT = '"Jersey 10", ui-monospace, monospace';

/** Chunky outlined lettering, centred on a point. */
function write(c: Ctx, text: string, at: Point, size: number, colour: string): void {
  if (size < 1) return;
  c.font = `${size}px ${FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.strokeStyle = '#181430';
  c.lineWidth = size * 0.2;
  c.strokeText(text, at.x, at.y + size * 0.05);
  c.fillStyle = colour;
  c.fillText(text, at.x, at.y);
}

/** The same, made smaller if it would be wider than `most`. */
function fit(c: Ctx, text: string, at: Point, size: number, most: number, colour: string): void {
  c.font = `${size}px ${FONT}`;
  write(c, text, at, size * clamp(most / c.measureText(text).width), colour);
}
