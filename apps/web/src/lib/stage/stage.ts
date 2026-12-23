import type { Side } from '@crewquest/engine';
import { CLOSE_UP_MS, FLIGHT_MS, type Cue, type View } from '@/lib/playback';
import { burstColours, drawBurst, drawCast, drawConfetti, drawDust, drawFlames, drawFlight, drawHeal, drawRest, drawSpeedLines, drawStat, drawStatus } from './effects'; // prettier-ignore
import { canvas, clamp, disc, easeIn, easeOut, lerp, mix, overshoot, part, rect, STAGE_H, STAGE_W, type Ctx, type Point } from './pixels'; // prettier-ignore
import { paintScene, type SceneId } from './scenes';
import type { Scene } from './set';
import type { Figure } from './sprites';

/**
 * Draws the battle: a pixel-art scene, and in front of it everyone's photo as a stand-up cut-out.
 * Each frame depends only on what's passed in (the view, the cue and how far through it is), so
 * skipping ahead or changing speed can never leave the picture out of step with the battle.
 */

const FLOOR = 178;
const SPOT: Record<Side, number> = { 0: 64, 1: 176 };
/** How wide a figure's picture is drawn, in art pixels. The person fills about the middle half. */
const FIGURE = 114;
const other = (side: Side): Side => (side === 0 ? 1 : 0);
const chest = (side: Side): Point => ({ x: SPOT[side], y: FLOOR - 46 });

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

export class BattleStage {
  private scene: Scene;
  private back = canvas(STAGE_W, STAGE_H);
  private fx = canvas(STAGE_W, STAGE_H);

  constructor(
    scene: SceneId,
    private teams: [Figure[], Figure[]],
    /** Less movement: no shaking, flashing, spinning or zooming. */
    private calm: boolean,
  ) {
    this.scene = paintScene(scene);
  }

  /** `scale` is how many real pixels one art pixel covers. */
  draw(c: Ctx, scale: number, frame: Frame): void {
    const { cue, t, view } = frame;
    const ms = this.calm ? frame.ms / 4 : frame.ms;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    if (cue?.kind === 'close-up') return this.closeUp(c, cue, t, ms);
    if (cue?.kind === 'versus') return this.versus(c, t, ms);

    const back = this.back.ctx;
    this.scene.draw(back, ms);
    for (const side of [0, 1] as const) this.stand(back, view, cue, side, t);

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
    if (cue?.kind === 'attack' && cue.mate !== undefined) {
      const mate = this.teams[cue.side][cue.mate];
      this.figure(c, mate, this.matePose(cue.side, t, cue.wait));
    }
    // Whoever is attacking goes in front.
    const front = cue && 'side' in cue && cue.kind === 'attack' ? cue.side : 0;
    for (const side of [other(front), front] as Side[]) {
      const index = cue?.kind === 'leave' && cue.side === side ? cue.index : view.active[side];
      const pose = this.pose(frame, side, ms);
      if (pose) this.figure(c, this.teams[side][index], pose);
    }

    const fx = this.fx.ctx;
    fx.clearRect(0, 0, STAGE_W, STAGE_H);
    this.effects(fx, frame, ms);
    this.scene.front?.(fx, ms);
    pixels(c, this.fx.el);
    c.setTransform(scale, 0, 0, scale, 0, 0);
    this.words(c, cue, t);
  }

  /** The coloured base each cut-out slots into, with its shadow. */
  private stand(c: Ctx, view: View, cue: Cue | null, side: Side, t: number): void {
    const team = this.teams[side];
    const x = SPOT[side];
    const colour = team[view.active[side]].colour;
    const arriving = cue?.kind === 'enter' && cue.side === side && t < 330;
    const near = arriving ? part(t, 0, 330) : 1;
    c.globalAlpha = 0.45;
    disc(c, '#0c0620', x, FLOOR + 5, 47, 0.2);
    c.globalAlpha = 1;
    disc(c, '#181430', x, FLOOR + 4, 42, 0.21);
    disc(c, mix(colour, '#181430', 0.45), x, FLOOR + 3, 40, 0.2);
    disc(c, '#181430', x, FLOOR, 41, 0.2);
    disc(c, colour, x, FLOOR - 1, 39, 0.19);
    disc(c, mix(colour, '#ffffff', 0.4), x, FLOOR - 2, 35, 0.16);
    disc(c, mix(colour, '#ffffff', 0.12), x, FLOOR - 1, 34, 0.16);
    if (view.up[side]) {
      c.globalAlpha = 0.4;
      disc(c, '#181430', x, FLOOR - 1, 30 * near, 0.15);
      c.globalAlpha = 1;
    }
  }

  private camera(cue: Cue | null, t: number) {
    const still = { x: 0, y: 0, zoom: 1, at: { x: STAGE_W / 2, y: FLOOR } };
    if (this.calm || !cue) return still;
    if (cue.kind === 'hit') {
      const power = { weak: 1, normal: 3, strong: 6, huge: 9 }[cue.strength];
      const after = t - HOLD_MS;
      const fade = after < 0 ? 0 : Math.max(0, 1 - after / 420);
      return {
        x: Math.round(Math.sin(after / 17) * power * fade),
        y: Math.round(Math.cos(after / 23) * power * 0.6 * fade),
        zoom: 1.02 + (power / 9) * 0.12 * (1 - easeOut(part(t, 60, 520))) - 0.02 * part(t, 60, 520),
        at: chest(cue.side),
      };
    }
    if (cue.kind === 'attack' && cue.big) {
      const zoom = 1 + 0.1 * easeOut(part(t, 0, cue.wait + 200));
      return { ...still, zoom, at: chest(cue.side) };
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
    const away = side === 0 ? -1 : 1;
    const breath = Math.sin(ms / 520 + side * 1.7);
    const asleep = view.battlers[side][view.active[side]].status === 'asleep';
    const pose: Pose = {
      x: SPOT[side],
      y: FLOOR,
      lean: breath * 0.014 + (asleep ? away * 0.16 + breath * 0.02 : 0),
      turn: 1,
      squash: 1 + breath * 0.008,
      scale: 1,
      white: 0,
      alpha: 1,
    };
    if (mine && cue.kind === 'leave') {
      const p = part(t, 0, 520);
      pose.turn = this.calm ? 1 : Math.cos(p * Math.PI * 3);
      pose.y -= easeIn(p) * 150 + Math.sin(part(t, 0, 160) * Math.PI) * -3;
      pose.alpha = this.calm ? 1 - p : 1;
      return p < 1 ? pose : null;
    }
    if (mine && cue.kind === 'knock-out') {
      const wobble = part(t, 0, 360);
      const fall = part(t, 360, 640);
      pose.lean = Math.sin(wobble * 15) * 0.09 * (1 - wobble * 0.3) + away * easeIn(fall) * 1.45;
      if (t > 640) pose.lean += -away * Math.abs(Math.sin(part(t, 640, 860) * Math.PI)) * 0.09;
      // Lands towards the middle, so the fall stays in the picture.
      pose.x -= away * easeIn(fall) * 26;
      pose.alpha = 1 - part(t, 980, 1300);
      return pose.alpha > 0 ? pose : null;
    }
    if (!view.up[side]) return null;
    if (cue?.kind === 'win' && cue.winner === side) {
      const hop = Math.abs(Math.sin(t / 210));
      pose.y -= hop * 9;
      pose.lean += Math.sin(t / 210) * 0.05;
      return pose;
    }
    if (!mine) return pose;
    switch (cue.kind) {
      case 'enter': {
        const drop = part(t, 0, 330);
        pose.y -= (1 - easeIn(drop)) * 190;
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
        const reach = cue.big ? 40 : 26;
        const push = easeOut(go) * (1 - home);
        const pull = Math.sin(wind * Math.PI * 0.5) * (1 - go);
        pose.x += -away * reach * push + away * 11 * pull;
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
    const away = side === 0 ? -1 : 1;
    const come = overshoot(part(t, 0, 240));
    const go = easeOut(part(t, wait, wait + 130)) * (1 - part(t, wait + 240, wait + FLIGHT_MS));
    const leave = easeIn(part(t, wait + 380, wait + FLIGHT_MS));
    return {
      x: SPOT[side] + away * (110 - come * 78) - away * go * 52 + away * leave * 100,
      y: FLOOR - 9 - Math.sin(part(t, 0, 240) * Math.PI) * 24,
      lean: -away * 0.2 * go,
      turn: 1,
      squash: 1,
      scale: 0.94,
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
      drawFlames(c, SPOT[side], FLOOR + 5, b.streak, ms);
      if (b.status) drawStatus(c, b.status, { x: SPOT[side], y: FLOOR - 62 }, ms);
    }
    if (!cue) return;
    switch (cue.kind) {
      case 'enter':
        drawDust(c, SPOT[cue.side], part(t, 330, 800));
        break;
      case 'attack': {
        const to = chest(other(cue.side));
        const from = { ...chest(cue.side), x: lerp(SPOT[cue.side], to.x, 0.3) };
        const p = part(t, cue.wait + 60, cue.wait + FLIGHT_MS);
        if (t > cue.wait && t < cue.wait + 300) drawDust(c, SPOT[cue.side], part(t, cue.wait, cue.wait + 300), 0.7); // prettier-ignore
        drawFlight(c, cue.type, from, to, p, cue.big);
        break;
      }
      case 'cast':
        drawCast(c, cue.type, chest(cue.side), part(t, cue.wait - 150, cue.wait + FLIGHT_MS));
        break;
      case 'hit': {
        const size = { weak: 13, normal: 20, strong: 28, huge: 37 }[cue.strength];
        drawBurst(c, cue.type, chest(cue.side), part(t, -40, 640), size, cue.amount * 31 + 7);
        break;
      }
      case 'heal':
        drawHeal(c, chest(cue.side), part(t, 0, 1100));
        break;
      case 'stat':
        drawStat(c, chest(cue.side), part(t, 0, 900), cue.rising);
        break;
      case 'rest':
        drawRest(c, chest(cue.side), part(t, 0, 850));
        break;
      case 'knock-out':
        drawDust(c, SPOT[cue.side] + (cue.side === 0 ? -34 : 34), part(t, 620, 1150), 1.2);
        break;
      case 'win':
        if (cue.winner === 0) drawConfetti(c, t);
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
    const at = { x: SPOT[cue.side], y: 88 - rise + (heal ? -p * 6 : 0) };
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
    this.scene.draw(this.back.ctx, ms);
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
