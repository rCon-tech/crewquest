import { expect, it } from 'vitest';
import { nextStep } from '@/lib/next-step';

it('points a friend’s row at whatever they need next', () => {
  const pending = { consentStatus: 'pending', drawnOnly: false } as const;
  expect(nextStep(pending, [], true)).toBe('Tap to add photos');
  expect(nextStep(pending, [], false)).toBe('Tap to choose their look');
  expect(nextStep(pending, [{ check: 'passed' }, { check: 'rejected' }], true)).toMatch(/replace/);
  expect(nextStep(pending, [{ check: 'flagged' }], true)).toMatch(/check/);
  expect(nextStep(pending, [{ check: 'passed' }], true)).toBe('Tap to get their link');
  expect(nextStep({ ...pending, drawnOnly: true }, [], true)).toBe('Tap to get their link');
  expect(nextStep({ ...pending, consentStatus: 'approved' }, [{ check: 'passed' }], true)).toMatch(
    /change/,
  );
  expect(nextStep({ ...pending, consentStatus: 'declined' }, [], true)).toBe('Tap to remove');
});
