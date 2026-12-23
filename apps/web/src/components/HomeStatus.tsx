'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { prepareOffline } from '@/lib/offline';
import { parseRecord, savedRecord } from '@/lib/record';

function onStorage(changed: () => void) {
  window.addEventListener('storage', changed);
  return () => window.removeEventListener('storage', changed);
}

/**
 * Wins and losses on this phone, once there are any. Draws are rare, so they show only once there is
 * one.
 */
export function BattleRecord() {
  const { won, lost, drawn } = parseRecord(
    useSyncExternalStore(onStorage, savedRecord, () => null),
  );
  if (won + lost + drawn === 0) return null;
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

/** Keeps the home screen opening with no signal. Shows nothing. */
export function SaveForOffline() {
  useEffect(() => void prepareOffline(), []);
  return null;
}
