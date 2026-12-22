import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHADES, shadeOf } from '@/lib/palette';

const [lcd, moss, , ink] = SHADES;

describe('the four greens', () => {
  it('match the ones in the stylesheet', () => {
    const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8');
    for (const shade of SHADES) expect(css).toContain(`: ${shade};`);
  });

  it('stand in for a pack colour by brightness, with writing that shows up on it', () => {
    expect(shadeOf('#ffffff')).toEqual({ background: lcd, color: ink });
    expect(shadeOf('#3fa9d8')).toEqual({ background: moss, color: ink });
    expect(shadeOf('#000000')).toEqual({ background: ink, color: lcd });
  });
});
