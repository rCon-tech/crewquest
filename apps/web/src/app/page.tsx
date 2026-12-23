import Link from 'next/link';
import { BattleRecord, OfflineNote } from '@/components/HomeStatus';
import { Handheld } from '@/components/Handheld';

export default function Home() {
  return (
    <Handheld home>
      <nav aria-label="Main menu" className="flex flex-col gap-4 text-center uppercase">
        <Link href="/play/demo#story" className="gb-button gb-red py-4">
          <span className="block text-4xl leading-none">Story mode</span>
          <span className="mt-1 block text-lg">▶ An adventure with the demo crew</span>
        </Link>
        <Link href="/play/demo#battle" className="gb-button gb-violet">
          <span className="block text-2xl leading-tight">Battle mode</span>
          <span className="block text-sm">Pick 3 and take on the rest</span>
        </Link>
        <BattleRecord />
        <Link href="/studio/new" className="gb-button gb-amber">
          <span className="block text-2xl leading-tight">Make a game</span>
          <span className="block text-sm">Starring your own friends</span>
        </Link>
        <div className="grid grid-cols-2 gap-4">
          <Link href="/studio" className="gb-button gb-blue text-xl">
            Your games
          </Link>
          <Link href="/sign-in" className="gb-button gb-green text-xl">
            Sign in
          </Link>
        </div>
      </nav>
      <OfflineNote />
      <p className="text-center text-sm text-lilac">
        The demo crew is invented. No real people are in it.
      </p>
    </Handheld>
  );
}
