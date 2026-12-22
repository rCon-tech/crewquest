'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { prepareOffline } from '@/lib/offline';
import { parseRecord, savedRecord } from '@/lib/record';

function onStorage(changed: () => void) {
  window.addEventListener('storage', changed);
  return () => window.removeEventListener('storage', changed);
}

/** Wins and losses on this phone. Draws are rare, so they show only once there is one. */
export function BattleRecord() {
  const { won, lost, drawn } = parseRecord(
    useSyncExternalStore(onStorage, savedRecord, () => null),
  );
  return (
    <dl
      aria-label="Your battle record"
      className="flex justify-around rounded-xl border-3 border-[#16142c] bg-ink px-3 py-2 text-xl shadow-[inset_0_3px_0_rgb(0_0_0/0.35)]"
    >
      <Count label="Won" value={won} colour="text-[#78f878]" />
      <Count label="Lost" value={lost} colour="text-[#ff9088]" />
      {drawn > 0 && <Count label="Drawn" value={drawn} colour="text-gold" />}
    </dl>
  );
}

function Count({ label, value, colour }: { label: string; value: number; colour: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="text-lilac">{label}</dt>
      <dd className={`text-2xl ${colour}`}>{value}</dd>
    </div>
  );
}

/** Appears only once the demo is confirmed saved on this device. The gap is always there. */
export function OfflineNote() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    prepareOffline().then((saved) => live && setReady(saved));
    return () => {
      live = false;
    };
  }, []);
  return (
    <p role="status" className="flex min-h-6 items-center justify-center gap-2 text-sm">
      {ready && (
        <>
          <span
            aria-hidden
            className="size-2.5 rounded-full bg-[#78f878] shadow-[0_0_8px_#78f878]"
          />
          Ready to play offline
        </>
      )}
    </p>
  );
}
