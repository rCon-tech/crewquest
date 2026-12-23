import Link from 'next/link';
import { Backdrop } from './Backdrop';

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
      <div className={`overflow-hidden rounded-lg ${className}`}>{children}</div>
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

/** Some of the demo crew, back row first. Their faces are computer-generated. */
const LINE_UP = [
  { id: 'dev', left: '10%', width: '38%' },
  { id: 'tom', left: '54%', width: '38%' },
  { id: 'niamh', left: '-10%', width: '44%' },
  { id: 'marcus', left: '66%', width: '44%' },
  { id: 'priya', left: '27%', width: '46%' },
];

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
        <div className="relative isolate flex aspect-[6/5] flex-col items-center text-center">
          <Backdrop scene="rooftop" className="absolute inset-0 -z-10 h-full w-full" />
          <h1 className="gb-logo mt-5 text-[clamp(2.75rem,16vw,4.9rem)]">CrewQuest</h1>
          <p className="mt-4 rounded-full bg-ink px-4 text-sm text-paper">
            A game starring your friends
          </p>
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-[56%]">
            {LINE_UP.map(({ id, left, width }) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={id}
                src={`/crew/${id}.webp`}
                alt=""
                className="absolute bottom-0 max-w-none"
                style={{ left, width }}
              />
            ))}
          </div>
        </div>
      </Screen>
      {home && <Controls />}
      {children}
    </main>
  );
}
