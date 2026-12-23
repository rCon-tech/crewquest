import type { Metadata } from 'next';
import { Handheld } from '@/components/Handheld';
import { TryAgain } from '@/components/TryAgain';

export const metadata: Metadata = { title: 'CrewQuest: offline' };

/** Saved on the phone and shown by the service worker in place of any page that needs a signal. */
export default function OfflinePage() {
  return (
    <Handheld>
      <div className="gb-panel text-center">
        <h2 className="text-2xl">You’re offline</h2>
        <p>This page needs a connection. Try again when you’ve got a signal.</p>
      </div>
      <TryAgain />
    </Handheld>
  );
}
