import { canvas, dice, fade, line, rect, STAGE_H, STAGE_W, type Ctx } from './pixels';

/** What every painted scene is built from. */

/** Where the floor starts. Everyone stands below this. */
export const HORIZON = 128;
/**
 * A battle needs floor for one side to stand well behind the other, so it's painted this much deeper
 * and the same amount is cropped off the sky.
 */
export const DEEPER = 40;

export type Scene = {
  /** Everything behind the fighters, at `ms` on the stage's clock. */
  draw: (c: Ctx, ms: number) => void;
  /** Light that falls in front of the fighters, such as rain. */
  front?: (c: Ctx, ms: number) => void;
  /** The colour of the light, which is laid thinly over the fighters so they belong there. */
  light: string;
};

export function still(paint: (c: Ctx) => void): HTMLCanvasElement {
  const { el, ctx } = canvas(STAGE_W, STAGE_H + DEEPER);
  paint(ctx);
  return el;
}

/** A row of tower blocks with some windows lit. Returns where the lit windows are. */
export function skyline(
  c: Ctx,
  seed: number,
  look: { base: number; low: number; high: number; colour: string; edge: string; lit: string[] },
): { x: number; y: number; colour: string }[] {
  const roll = dice(seed);
  const lit: { x: number; y: number; colour: string }[] = [];
  for (let x = -4; x < STAGE_W;) {
    const w = 13 + Math.floor(roll() * 17);
    const h = look.low + Math.floor(roll() * (look.high - look.low));
    const top = look.base - h;
    rect(c, look.colour, x, top, w, h);
    rect(c, look.edge, x, top, 1, h);
    rect(c, look.edge, x, top, w, 1);
    const roof = roll();
    if (roof > 0.7) {
      rect(c, look.colour, x + Math.floor(w / 2), top - 9, 1, 9);
      rect(c, '#ff5a5a', x + Math.floor(w / 2), top - 10, 1, 1);
    } else if (roof > 0.4) {
      rect(c, look.colour, x + 3, top - 4, w - 8, 4);
      rect(c, look.edge, x + 3, top - 4, w - 8, 1);
    }
    for (let wy = top + 4; wy < look.base - 3; wy += 5) {
      for (let wx = x + 3; wx < x + w - 3; wx += 4) {
        const colour = look.lit[Math.floor(roll() * look.lit.length)];
        if (roll() < 0.42) {
          rect(c, colour, wx, wy, 2, 2);
          if (roll() < 0.12) lit.push({ x: wx, y: wy, colour });
        } else rect(c, look.edge, wx, wy, 2, 2);
      }
    }
    x += w + Math.floor(roll() * 2);
  }
  return lit;
}

/** Boards or slabs running away to a point, with cross joins that get closer together. */
export function floor(
  c: Ctx,
  colours: string[],
  join: string,
  spokes: number,
  bottom = STAGE_H,
): void {
  fade(c, colours, 0, HORIZON, STAGE_W, bottom - HORIZON);
  const tall = bottom - HORIZON;
  for (let i = -spokes; i <= spokes; i++) {
    line(
      c,
      join,
      { x: STAGE_W / 2 + i * (STAGE_W / spokes) * 0.62, y: HORIZON },
      { x: STAGE_W / 2 + i * (STAGE_W / spokes) * 1.7, y: bottom },
    );
  }
  for (let i = 1; i < 7; i++) rect(c, join, 0, HORIZON + tall * (i / 7) ** 1.7, STAGE_W, 1);
}
