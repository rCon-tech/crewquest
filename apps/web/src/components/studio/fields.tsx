import {
  ANSWER_MAX,
  FRIEND_NAME_MAX,
  GROUP_MAX,
  PROMPTS,
  TITLE_MAX,
  TONES,
} from '@/lib/studio-input';
import type { FriendInput, GameInput } from '@crewquest/db';

const box =
  'w-full rounded-xl border border-line bg-ink px-3 py-2 text-base text-white placeholder:text-white/35 focus:border-glow focus:outline-none';

function Field({
  label,
  help,
  children,
}: {
  label: string;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-bold">{label}</span>
      {help && <span className="text-sm text-white/60">{help}</span>}
      {children}
    </label>
  );
}

export function GameFields({ game }: { game?: GameInput }) {
  return (
    <>
      <Field label="Game title">
        <input
          name="title"
          required
          maxLength={TITLE_MAX}
          defaultValue={game?.title}
          placeholder="The Thursday Lot: The Game"
          className={box}
        />
      </Field>
      <Field label="Group name">
        <input
          name="groupName"
          required
          maxLength={GROUP_MAX}
          defaultValue={game?.groupName}
          placeholder="The Thursday Lot"
          className={box}
        />
      </Field>
      <fieldset>
        <legend className="mb-1 font-bold">Tone</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {TONES.map((t) => (
            <label
              key={t.id}
              className="cursor-pointer rounded-xl border-2 border-line bg-ink p-3 has-checked:border-glow has-focus-visible:outline-2"
            >
              <input
                type="radio"
                name="tone"
                value={t.id}
                defaultChecked={(game?.tone ?? 'cheeky') === t.id}
                className="sr-only"
              />
              <span className="font-bold">{t.label}</span>
              <span className="block text-sm text-white/60">{t.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

export function FriendFields({ friend }: { friend?: FriendInput }) {
  return (
    <>
      <Field label="Name or nickname">
        <input
          name="displayName"
          required
          maxLength={FRIEND_NAME_MAX}
          defaultValue={friend?.displayName}
          className={box}
        />
      </Field>
      {PROMPTS.map((p) => (
        <Field key={p.id} label={p.label}>
          <textarea
            name={p.id}
            rows={2}
            maxLength={ANSWER_MAX}
            defaultValue={friend?.profile[p.id]}
            placeholder={p.hint}
            className={box}
          />
        </Field>
      ))}
      <Field
        label="Anything off limits?"
        help="One per line. The game will never joke about these. They can add their own later."
      >
        <textarea
          name="offLimits"
          rows={2}
          defaultValue={friend?.offLimits.join('\n')}
          className={box}
        />
      </Field>
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          name="drawnOnly"
          defaultChecked={friend?.drawnOnly}
          className="mt-1 size-4 accent-glow"
        />
        <span>
          <span className="font-bold">Draw them instead of using a photo</span>
          <span className="block text-sm text-white/60">
            We’ll go by your description of what they look like.
          </span>
        </span>
      </label>
    </>
  );
}
