import type { Blocker } from '@crewquest/db';

function describe(b: Blocker): string {
  switch (b.kind) {
    case 'too_few':
      return `Add ${b.missing} more ${b.missing === 1 ? 'friend' : 'friends'}.`;
    case 'no_photo':
      return `${b.friend} needs a photo, or to be drawn.`;
    case 'photo_unchecked':
      return `${b.friend} has a photo that hasn’t passed its check. Wait for it or remove it.`;
    case 'not_approved':
      return `${b.friend} hasn’t said yes.`;
    case 'said_no':
      return `${b.friend} said no. Remove them to carry on.`;
    case 'context_unchecked':
      return 'Your notes about the group haven’t passed their check.';
    case 'game_status':
      return 'This game can’t be made right now.';
  }
}

/** What's left to do before a game can be made. */
export function Checklist({ blockers }: { blockers: Blocker[] }) {
  if (blockers.length === 0) {
    return (
      <p className="gb-panel">
        Everyone has said yes and every photo is ready. Making the game is the next part we’re
        building.
      </p>
    );
  }
  return (
    <div className="gb-panel">
      <h2 className="mb-2 text-xl">Before we can make it</h2>
      <ul className="flex list-disc flex-col gap-1 pl-6">
        {blockers.map((b) => (
          <li key={JSON.stringify(b)}>{describe(b)}</li>
        ))}
      </ul>
    </div>
  );
}
