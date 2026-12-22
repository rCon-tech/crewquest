import Link from 'next/link';
import { Handheld } from '@/components/Handheld';

export default function Home() {
  return (
    <Handheld>
      <h1 className="text-base sm:text-2xl">
        Crew<span className="text-fern">Quest</span>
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
      <p className="text-sm text-fern">The demo crew is invented. No real people are in it.</p>
    </Handheld>
  );
}
