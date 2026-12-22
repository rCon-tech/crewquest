import type { Friend, Game } from '@crewquest/db';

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

function Pill({ good, children }: { good: boolean; children: React.ReactNode }) {
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${good ? 'bg-mint text-ink' : 'bg-white/10 text-white/80'}`}
    >
      {children}
    </span>
  );
}

export const GameStatus = ({ status }: { status: Game['status'] }) => (
  <Pill good={status === 'ready'}>{GAME[status]}</Pill>
);

export const ConsentStatus = ({ status }: { status: Friend['consentStatus'] }) => (
  <Pill good={status === 'approved'}>{CONSENT[status]}</Pill>
);
