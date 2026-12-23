import { expect, it } from 'vitest';
import { nextStep } from '@/lib/next-step';

it('points a friend’s row at whatever they need next', () => {
  const friend = { drawnOnly: false };
  expect(nextStep(friend, [], true)).toBe('Tap to add photos');
  expect(nextStep(friend, [], false)).toBe('Tap to choose their look');
  expect(nextStep(friend, [{ check: 'passed' }, { check: 'rejected' }], true)).toMatch(/replace/);
  expect(nextStep(friend, [{ check: 'flagged' }], true)).toMatch(/check/);
  expect(nextStep(friend, [{ check: 'passed' }], true)).toBe('Tap to see or change');
  expect(nextStep({ drawnOnly: true }, [], true)).toBe('Tap to see or change');
});
