import type { Metadata } from 'next';
import Link from 'next/link';
import { Handheld } from '@/components/Handheld';

export const metadata: Metadata = { title: 'CrewQuest: offline' };

/** Saved on the phone and shown by the service worker in place of any page that needs a signal. */
export default function OfflinePage() {
  return (
    <Handheld>
      <div className="gb-panel text-center">
        <h2 className="text-2xl">You’re offline</h2>
        <p>This page needs a connection. You can still battle the demo crew.</p>
      </div>
      <Link href="/play/demo" className="gb-button gb-red text-2xl uppercase">
        Battle mode
      </Link>
    </Handheld>
  );
}
