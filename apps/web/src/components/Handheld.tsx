import Link from 'next/link';
import { Friend } from './Friend';

/** The console's dark, glossy screen surround with its power light. Whatever's inside is on screen. */
export function Screen({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="gb-bezel relative py-4 pr-4 pl-8">
      <span
        aria-hidden
        className="absolute top-1/2 left-3 size-2.5 rounded-full bg-[#78f878] shadow-[0_0_8px_#78f878]"
      />
      <div className={`gb-scene overflow-hidden rounded-lg ${className}`}>{children}</div>
    </div>
  );
}

/** The D-pad and A and B buttons. They're drawn on and do nothing. */
function Controls() {
  const round =
    'flex size-14 items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#5c5a6c,#24222e_70%)] text-lg text-[#a8a4bc] shadow-[0_4px_0_#16142c]';
  return (
    <div aria-hidden className="flex items-center justify-between px-6">
      <div className="relative size-24 drop-shadow-[0_4px_0_#16142c]">
        <span className="absolute inset-y-0 left-8 w-8 rounded-sm bg-[#2a2834]" />
        <span className="absolute inset-x-0 top-8 h-8 rounded-sm bg-[#2a2834]" />
      </div>
      <div className="flex gap-4">
        <span className={`${round} mt-7`}>B</span>
        <span className={`${round} mb-7`}>A</span>
      </div>
    </div>
  );
}

/**
 * The way back to the home screen. An installed app has no browser back button, so every page that
 * isn't the home screen needs one.
 */
export function HomeLink() {
  return (
    <Link href="/" className="gb-button shrink-0 self-start py-1">
      ← Home
    </Link>
  );
}

/** The title screen on a handheld console, with the page's own content below it. */
export function Handheld({
  children,
  home = false,
}: {
  children: React.ReactNode;
  /** The home screen itself: it has the console's buttons and needs no link back. */
  home?: boolean;
}) {
  return (
    <main className="flex flex-col gap-6 px-5 pt-8 pb-10">
      {!home && <HomeLink />}
      <Screen>
        <div className="flex flex-col items-center gap-4 pt-7 text-center">
          <h1 className="gb-logo text-[clamp(2.75rem,16.5vw,5rem)]">CrewQuest</h1>
          <p className="rounded-full bg-ink px-4 py-1 text-sm text-paper">
            A game starring your friends
          </p>
          <div aria-hidden className="flex w-full justify-between px-5 pt-3 pb-3">
            <Friend hair="#5a3420" skin="#f0b890" top="#d85040" />
            <Friend hair="#282030" skin="#9c6440" top="#f0c040" />
            <Friend hair="#e07830" skin="#f8d0b0" top="#4880d8" />
          </div>
        </div>
      </Screen>
      {home && <Controls />}
      {children}
    </main>
  );
}
