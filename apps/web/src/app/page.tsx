import Link from 'next/link';

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="text-5xl font-black tracking-tight">
        Crew<span className="text-glow">Quest</span>
      </h1>
      <p className="text-lg text-white/80">
        Turn your friend group into a game. Every friend is a character, with moves made from their
        own running jokes.
      </p>
      <Link
        href="/play/demo"
        className="rounded-full bg-glow px-6 py-3 font-bold text-ink shadow-lg transition hover:scale-105"
      >
        Try the demo crew
      </Link>
      <Link href="/studio" className="font-bold text-white/80 underline underline-offset-4">
        Open the studio
      </Link>
      <p className="text-sm text-white/50">The demo crew is invented. No real people are in it.</p>
    </main>
  );
}
