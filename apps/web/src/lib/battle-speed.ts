/** How fast battles play, remembered on this phone. */
export const SPEEDS = [1, 2] as const;
export type Speed = (typeof SPEEDS)[number];
const KEY = 'crewquest.speed.v1';

export function savedSpeed(): Speed {
  try {
    return localStorage.getItem(KEY) === '2' ? 2 : 1;
  } catch {
    return 1;
  }
}

export function saveSpeed(speed: Speed): void {
  try {
    localStorage.setItem(KEY, String(speed));
  } catch {
    // Storage is blocked. It still applies to this battle.
  }
}
