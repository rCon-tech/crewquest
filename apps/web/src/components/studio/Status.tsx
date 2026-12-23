import type { CheckStatus, Game } from '@crewquest/db';

const GAME: Record<Game['status'], string> = {
  draft: 'Draft',
  // Left over from when friends approved their own part. Nothing sets it now.
  awaiting_consent: 'Draft',
  checking: 'Checking',
  generating: 'Being made',
  in_review: 'In review',
  ready: 'Ready to play',
  rejected: 'Needs changes',
  failed: 'Something went wrong',
  hidden: 'Hidden',
};

const PHOTO: Record<CheckStatus, string> = {
  pending: 'Not checked yet',
  passed: 'Ready',
  flagged: 'Being reviewed',
  rejected: 'Can’t be used',
};

function Pill({ good, children }: { good: boolean; children: React.ReactNode }) {
  return <span className={`gb-tag shrink-0 ${good ? 'bg-leaf' : ''}`}>{children}</span>;
}

export const GameStatus = ({ status }: { status: Game['status'] }) => (
  <Pill good={status === 'ready'}>{GAME[status]}</Pill>
);

export const FriendReady = () => <Pill good>Ready</Pill>;

export const PhotoStatus = ({ status }: { status: CheckStatus }) => (
  <Pill good={status === 'passed'}>{PHOTO[status]}</Pill>
);
