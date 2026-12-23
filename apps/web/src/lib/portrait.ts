import type { Look } from '@crewquest/pack-schema';

/**
 * Draws a friend's head and shoulders as pixels from the look in their pack. The look is only a set
 * of choices and colours, so this is an invented cartoon, not a copy of a photo.
 */

export const PORTRAIT_SIZE = 16;
const INK = '#282848';
const LENS = '#e8f0ff';

/** Blends two colours like #12ab9f. `t` is how much of the second to use. */
function mix(a: string, b: string, t: number): string {
  const part = (hex: string, i: number) => Number.parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) =>
      Math.round(part(a, i) * (1 - t) + part(b, i) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** [row, first column, last column] */
type Run = [y: number, from: number, to: number];

const HAIR: Record<Look['hair'], Run[]> = {
  short: [
    [2, 5, 10],
    [3, 4, 11],
    [4, 4, 11],
    [5, 4, 4],
    [5, 11, 11],
  ],
  buzz: [
    [3, 5, 10],
    [4, 4, 11],
  ],
  slick: [
    [2, 6, 11],
    [3, 4, 11],
    [4, 4, 6],
    [5, 4, 4],
  ],
  swept: [
    [1, 7, 11],
    [2, 5, 12],
    [3, 4, 12],
    [4, 4, 9],
    [5, 4, 6],
    [6, 4, 4],
  ],
  quiff: [
    [0, 7, 10],
    [1, 5, 11],
    [2, 5, 11],
    [3, 4, 11],
    [4, 4, 5],
    [4, 10, 11],
    [5, 4, 4],
    [5, 11, 11],
  ],
  curly: [
    [1, 5, 5],
    [1, 7, 8],
    [1, 10, 10],
    [2, 3, 12],
    [3, 3, 12],
    [4, 3, 12],
    [5, 3, 4],
    [5, 6, 6],
    [5, 9, 9],
    [5, 11, 12],
    [6, 2, 3],
    [6, 12, 13],
    [7, 3, 3],
    [7, 12, 12],
  ],
  long: [
    [2, 5, 10],
    [3, 4, 11],
    [4, 3, 12],
    [5, 3, 5],
    [5, 10, 12],
    [6, 3, 4],
    [6, 11, 12],
    [7, 3, 3],
    [7, 12, 12],
    [8, 3, 3],
    [8, 12, 12],
    [9, 3, 3],
    [9, 12, 12],
    [10, 3, 4],
    [10, 11, 12],
    [11, 3, 4],
    [11, 11, 12],
    [12, 3, 5],
    [12, 10, 12],
  ],
  bob: [
    [2, 5, 10],
    [3, 4, 11],
    [4, 3, 12],
    [5, 3, 6],
    [5, 8, 12],
    [6, 3, 4],
    [6, 11, 12],
    [7, 2, 3],
    [7, 12, 13],
    [8, 2, 3],
    [8, 12, 13],
    [9, 2, 3],
    [9, 12, 13],
    [10, 3, 4],
    [10, 11, 12],
  ],
  ponytail: [
    [1, 10, 13],
    [2, 5, 14],
    [3, 4, 11],
    [3, 13, 14],
    [4, 4, 11],
    [4, 13, 14],
    [5, 4, 4],
    [5, 11, 11],
    [5, 13, 14],
    [6, 13, 14],
    [7, 13, 14],
    [8, 13, 14],
    [9, 13, 13],
  ],
  bun: [
    [0, 6, 9],
    [1, 6, 9],
    [2, 5, 10],
    [3, 4, 11],
    [4, 4, 11],
    [5, 4, 4],
    [5, 11, 11],
    [6, 4, 4],
    [6, 11, 11],
  ],
  bald: [],
};

/** Rows of colours, top to bottom. Null is see-through. */
export function portrait(look: Look): (string | null)[][] {
  const grid: (string | null)[][] = Array.from({ length: PORTRAIT_SIZE }, () =>
    Array(PORTRAIT_SIZE).fill(null),
  );
  const paint = (colour: string, ...runs: Run[]) => {
    for (const [y, from, to] of runs) for (let x = from; x <= to; x++) grid[y][x] = colour;
  };
  const shade = mix(look.skin, INK, 0.22);

  // Shoulders, then whatever is worn over them, then the neck.
  paint(look.top, [13, 3, 12], [14, 2, 13], [15, 2, 13]);
  if (look.outer !== 'none') {
    const outer = look.outerColour ?? mix(look.top, INK, 0.4);
    const wide = look.outer === 'jacket' ? 1 : 0;
    paint(outer, [13, 3, 4 + wide], [13, 11 - wide, 12]);
    for (const y of [14, 15]) paint(outer, [y, 2, 4 + wide], [y, 11 - wide, 13]);
  }
  paint(shade, [12, 6, 9]);
  paint(look.skin, [13, 7, 8]);
  if (look.neck === 'turtle') paint(look.top, [12, 6, 9], [13, 6, 9]);
  if (look.neck === 'crew') paint(look.top, [13, 7, 8]);
  if (look.neck === 'v') paint(look.skin, [13, 6, 9], [14, 7, 8]);
  if (look.neck === 'collar') paint(mix(look.top, '#ffffff', 0.55), [13, 5, 6], [13, 9, 10]);
  if (look.neck === 'hood') {
    paint(mix(look.top, INK, 0.25), [12, 4, 5], [12, 10, 11], [13, 4, 6], [13, 9, 11]);
  }

  // Head and ears.
  paint(look.skin, [3, 5, 10]);
  for (let y = 4; y <= 10; y++) paint(look.skin, [y, 4, 11]);
  paint(look.skin, [11, 5, 10], [7, 3, 3], [8, 3, 3], [7, 12, 12], [8, 12, 12]);
  paint(shade, [8, 3, 3], [8, 12, 12]);

  // Beard, then the mouth on top of it.
  const { hairColour } = look;
  if (look.faceHair === 'stubble') {
    paint(mix(look.skin, hairColour, 0.35), [9, 4, 4], [9, 11, 11], [10, 4, 11], [11, 5, 10]);
  }
  if (look.faceHair === 'beard' || look.faceHair === 'bigbeard') {
    paint(hairColour, [8, 4, 4], [8, 11, 11], [9, 4, 11], [10, 4, 11], [11, 5, 10]);
  }
  if (look.faceHair === 'bigbeard') paint(hairColour, [11, 4, 11], [12, 5, 10], [13, 6, 9]);
  paint(mix(look.skin, '#a02840', 0.6), [10, 7, 8]);

  paint(look.hair === 'buzz' ? mix(hairColour, look.skin, 0.3) : hairColour, ...HAIR[look.hair]);

  if (look.eyes === 'open') paint(INK, [7, 6, 6], [7, 9, 9]);
  if (look.eyes === 'round') paint(INK, [6, 6, 6], [7, 6, 6], [6, 9, 9], [7, 9, 9]);
  if (look.eyes === 'glasses') {
    paint(LENS, [6, 5, 6], [6, 9, 10], [7, 5, 6], [7, 9, 10]);
    paint(INK, [6, 4, 4], [6, 7, 8], [6, 11, 11], [7, 6, 6], [7, 9, 9], [8, 5, 6], [8, 9, 10]);
  }
  if (look.eyes === 'shades') paint(INK, [6, 4, 11], [7, 5, 6], [7, 9, 10], [8, 5, 6], [8, 9, 10]);

  const hat = look.hatColour ?? look.top;
  if (look.hat !== 'none') {
    // Hair that would stick out through the top of the hat.
    for (let y = 0; y <= 3; y++) grid[y].fill(null);
  }
  if (look.hat === 'cap') {
    paint(hat, [1, 6, 9], [2, 4, 11], [3, 4, 11], [4, 4, 11]);
    paint(mix(hat, INK, 0.35), [5, 4, 13]);
  }
  if (look.hat === 'beanie') {
    paint(hat, [1, 6, 9], [2, 5, 10], [3, 4, 11]);
    paint(mix(hat, INK, 0.3), [4, 4, 11], [5, 4, 11]);
  }
  if (look.hat === 'trilby') {
    paint(hat, [1, 5, 10], [2, 5, 10], [4, 2, 13]);
    paint(mix(hat, INK, 0.5), [3, 5, 10]);
  }

  return outlined(grid);
}

/** Puts a dark pixel wherever the drawing meets the background. */
function outlined(grid: (string | null)[][]): (string | null)[][] {
  const at = (x: number, y: number) => grid[y]?.[x] ?? null;
  return grid.map((row, y) =>
    row.map(
      (colour, x) =>
        colour ?? (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) ? INK : null),
    ),
  );
}
