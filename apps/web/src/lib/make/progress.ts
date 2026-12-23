/** What a run is doing, in the organiser's words, from the name of its latest step. */
export function progressText(step: string | null): string {
  if (step?.startsWith('look:')) return 'Looking at your photos…';
  if (step === 'story:plan') return 'Working out who, where and why…';
  if (step?.startsWith('story:')) return 'Writing the towns and everyone in them…';
  switch (step) {
    case 'read':
      return 'Looking for what makes your group your group…';
    case 'write':
      return 'Writing your characters…';
    case 'check':
    case 'rewrite':
      return 'Checking every joke against the rules…';
    case 'balance':
      return 'Playing hundreds of test battles to make it fair…';
    default:
      return 'Getting started…';
  }
}

export const dollars = (usd: number) => `$${usd.toFixed(2)}`;
