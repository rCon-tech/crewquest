/** The four greens of the handheld look, lightest first. Keep in step with `globals.css`. */
export const SHADES = ['#cadc9f', '#8bac0f', '#306230', '#0f380f'] as const;

/** How bright a `#rrggbb` colour looks, from 0 to 255. */
function brightness(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
}

/** The green closest in brightness to a pack's colour, and the green to write on top of it. */
export function shadeOf(hex: string): { background: string; color: string } {
  const target = brightness(hex);
  const distance = (shade: string) => Math.abs(brightness(shade) - target);
  const background = SHADES.reduce((best, s) => (distance(s) < distance(best) ? s : best));
  const dark = background === SHADES[2] || background === SHADES[3];
  return { background, color: dark ? SHADES[0] : SHADES[3] };
}
