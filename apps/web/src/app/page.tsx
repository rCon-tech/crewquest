import Link from 'next/link';
import { BattleRecord, SaveForOffline } from '@/components/HomeStatus';
import { Handheld } from '@/components/Handheld';

export default function Home() {
  return (
    <Handheld home>
      <nav aria-label="Main menu" className="flex flex-col gap-4 text-center uppercase">
        <Link href="/studio/new" className="gb-button gb-red py-4">
          <span className="block text-4xl leading-none">Make a game</span>
          <span className="mt-1 block text-lg">▶ Starring your own friends</span>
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
      <BattleRecord />
      <SaveForOffline />
    </Handheld>
  );
}
