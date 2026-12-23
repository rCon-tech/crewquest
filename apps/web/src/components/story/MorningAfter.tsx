import type { Pack, Story } from '@crewquest/pack-schema';
import type { Progress } from '@/lib/story/play';
import { Avatar } from '../Avatar';
import { HomeLink } from '../Handheld';

/** The end: where everybody finished up, and how your night went. */
export function MorningAfter({
  pack,
  story,
  progress,
  onAgain,
}: {
  pack: Pack;
  story: Story;
  progress: Progress;
  onAgain: () => void;
}) {
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  return (
    <div className="flex flex-col gap-4">
      <h1 className="gb-logo pt-3 text-center text-5xl">The morning after</h1>
      <ul className="flex flex-col gap-2">
        {story.epilogue.map(({ friend, text }) => {
          const member = pack.cast.find((c) => c.id === friend)!;
          return (
            <li key={friend} className="gb-panel flex items-center gap-3">
              <Avatar member={member} size={56} />
              <p className="min-w-0 flex-1 leading-tight">
                <span className="block text-lg text-indigo">
                  {member.friend}
                  {friend === progress.me && ' (you)'}
                </span>
                {text}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="text-center text-lilac">
        You won {count(progress.won, 'battle', 'battles')}, lost {progress.lost}, and hit{' '}
        {count(progress.nerves, 'nerve', 'nerves')} out of {story.stops.length}.
      </p>
      <button type="button" onClick={onAgain} className="gb-button gb-red text-xl">
        Play it as someone else
      </button>
      <HomeLink />
    </div>
  );
}
