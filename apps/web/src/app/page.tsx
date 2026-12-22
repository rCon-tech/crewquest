import Link from 'next/link';
import { Handheld } from '@/components/Handheld';

export default function Home() {
  return (
    <Handheld>
      <h1 className="gb-outlined text-5xl sm:text-6xl">
        Crew<span className="text-gold">Quest</span>
      </h1>
      <p>
        Turn your friend group into a game. Every friend is a character, with moves made from their
        own running jokes.
      </p>
      <Link href="/play/demo" className="gb-button gb-button-primary">
        Try the demo crew
      </Link>
      <Link href="/studio" className="gb-button">
        Open the studio
      </Link>
      <p className="text-sm">The demo crew is invented. No real people are in it.</p>
    </Handheld>
  );
}
