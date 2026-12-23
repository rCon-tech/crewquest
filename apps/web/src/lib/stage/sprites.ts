import { isEgo } from '@crewquest/engine';
import type { CastMember } from '@crewquest/pack-schema';
import { portrait, PORTRAIT_SIZE } from '@/lib/portrait';
import { canvas, type Ctx } from './pixels';

/** A friend ready for the stage: their cut-out photo, and the versions the animations need. */
export type Figure = {
  id: string;
  colour: string;
  /** Where the top of their hair is in the picture, from 0 (top) to 1. */
  top: number;
  /** The photo as it is, for close-ups. */
  plain: HTMLCanvasElement;
  /** Lit by the scene. */
  lit: HTMLCanvasElement;
  /** All white, for the moment a hit lands. */
  white: HTMLCanvasElement;
  /** Plain card, for the back of the cut-out as it spins. */
  back: HTMLCanvasElement;
};

const SIZE = 512;

export async function loadFigure(member: CastMember, light: string): Promise<Figure> {
  const photo = member.sprite ? await picture(member.sprite.photo) : null;
  const plain = canvas(SIZE, SIZE);
  if (photo) {
    plain.ctx.imageSmoothingEnabled = true;
    plain.ctx.drawImage(photo, 0, 0, SIZE, SIZE);
  } else drawPortrait(plain.ctx, member);
  // Measured first, so the glow doesn't count as hair.
  const top = highest(plain.ctx);
  if (isEgo(member.id)) glowBehind(plain.ctx, plain.el);
  return {
    id: member.id,
    colour: member.colour,
    top,
    plain: plain.el,
    lit: coloured(plain.el, light, 0.13, 'soft-light'),
    white: coloured(plain.el, '#ffffff', 1),
    back: coloured(plain.el, '#b98d5e', 1),
  };
}

/** Rings an ego in purple, as in the rest of a story, so nobody mixes it up with its friend. */
function glowBehind(c: Ctx, el: HTMLCanvasElement): void {
  const shape = coloured(el, '#c03cff', 1);
  c.save();
  c.globalCompositeOperation = 'destination-over';
  for (const [reach, alpha] of [
    [7, 1],
    [14, 0.12],
    [20, 0.07],
  ]) {
    c.globalAlpha = alpha;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      c.drawImage(shape, Math.cos(a) * reach, Math.sin(a) * reach);
    }
  }
  c.restore();
}

function highest(c: Ctx): number {
  const { data } = c.getImageData(0, 0, SIZE, SIZE);
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 128) return Math.floor(i / 4 / SIZE) / SIZE;
  }
  return 0;
}

/** The image, or null if it won't load: the friend is drawn from their look instead. */
async function picture(src: string): Promise<HTMLImageElement | null> {
  const img = new Image();
  img.src = src;
  try {
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

/** The drawn portrait, feet on the bottom edge like the photos. */
function drawPortrait(c: Ctx, member: CastMember): void {
  const block = Math.floor((SIZE * 0.82) / PORTRAIT_SIZE);
  const left = (SIZE - block * PORTRAIT_SIZE) / 2;
  const top = SIZE - block * PORTRAIT_SIZE;
  portrait(member.look).forEach((row, y) =>
    row.forEach((colour, x) => {
      if (!colour) return;
      c.fillStyle = colour;
      c.fillRect(left + x * block, top + y * block, block, block);
    }),
  );
}

function coloured(
  from: HTMLCanvasElement,
  colour: string,
  amount: number,
  how: GlobalCompositeOperation = 'source-over',
): HTMLCanvasElement {
  const { el, ctx } = canvas(SIZE, SIZE);
  ctx.drawImage(from, 0, 0);
  // `source-atop` keeps the colour inside the figure. Soft light can't, so it's cut out after.
  ctx.globalCompositeOperation = how === 'source-over' ? 'source-atop' : how;
  ctx.globalAlpha = how === 'source-over' ? amount : Math.min(1, amount * 4);
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, SIZE, SIZE);
  if (how !== 'source-over') {
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(from, 0, 0);
  }
  return el;
}
