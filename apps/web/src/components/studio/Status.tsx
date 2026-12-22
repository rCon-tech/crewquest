import type { CheckStatus, Friend, Game } from '@crewquest/db';

const GAME: Record<Game['status'], string> = {
  draft: 'Draft',
  awaiting_consent: 'Waiting for friends',
  checking: 'Checking',
  generating: 'Being made',
  in_review: 'In review',
  ready: 'Ready to play',
  rejected: 'Needs changes',
  failed: 'Something went wrong',
  hidden: 'Hidden',
};

const CONSENT: Record<Friend['consentStatus'], string> = {
  pending: 'Not approved yet',
  approved: 'Approved',
  declined: 'Said no',
  withdrawn: 'Withdrew',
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

export const ConsentStatus = ({ status }: { status: Friend['consentStatus'] }) => (
  <Pill good={status === 'approved'}>{CONSENT[status]}</Pill>
);

export const PhotoStatus = ({ status }: { status: CheckStatus }) => (
  <Pill good={status === 'passed'}>{PHOTO[status]}</Pill>
);
