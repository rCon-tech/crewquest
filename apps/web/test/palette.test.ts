import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { COLOURS } from '@/lib/palette';

it('Clerk’s forms use the same colours as the stylesheet', () => {
  const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8');
  for (const [name, hex] of Object.entries(COLOURS)) {
    expect(css).toContain(`--color-${name}: ${hex};`);
  }
});
