import {
  ANSWER_MAX,
  FRIEND_NAME_MAX,
  GROUP_MAX,
  PROMPTS,
  TITLE_MAX,
  TONES,
  STORY_PROMPTS,
  type StoryNotes,
} from '@/lib/studio-input';
import type { FriendInput, GameInput } from '@crewquest/db';

export function Field({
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
      {help && <span className="text-slate">{help}</span>}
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
          className="gb-input"
        />
      </Field>
      <Field label="Group name">
        <input
          name="groupName"
          required
          maxLength={GROUP_MAX}
          defaultValue={game?.groupName}
          placeholder="The Thursday Lot"
          className="gb-input"
        />
      </Field>
      <fieldset>
        <legend className="mb-2 font-bold">Tone</legend>
        <div className="grid gap-3">
          {TONES.map((t) => (
            <label
              key={t.id}
              className="group gb-frame cursor-pointer p-3 has-checked:bg-gold has-focus-visible:outline-4 has-focus-visible:outline-offset-2 has-focus-visible:outline-ember"
            >
              <input
                type="radio"
                name="tone"
                value={t.id}
                defaultChecked={(game?.tone ?? 'cheeky') === t.id}
                className="sr-only"
              />
              <span className="font-bold">{t.label}</span>
              <span className="mt-1 block text-slate group-has-checked:text-ink">{t.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

/** What we ask about a friend. `prefix` goes before each field's name, for a form with several friends. */
export function FriendAnswers({
  friend,
  before,
  prefix = '',
}: {
  friend?: Omit<FriendInput, 'drawnOnly'>;
  /** Answers they already had, shown where these are different. */
  before?: Record<string, string>;
  prefix?: string;
}) {
  return (
    <>
      <Field label="Name or nickname">
        <input
          name={`${prefix}displayName`}
          // A missing name can't be pointed out inside a closed panel. The server still asks for it.
          required={!prefix}
          maxLength={FRIEND_NAME_MAX}
          defaultValue={friend?.displayName}
          className="gb-input"
        />
      </Field>
      {PROMPTS.map((p) => (
        <Field
          key={p.id}
          label={p.label}
          help={
            before?.[p.id] && before[p.id] !== friend?.profile[p.id]
              ? `You had: ${before[p.id]}`
              : undefined
          }
        >
          <textarea
            name={prefix + p.id}
            rows={prefix ? 4 : 2}
            maxLength={ANSWER_MAX}
            defaultValue={friend?.profile[p.id]}
            placeholder={p.hint}
            className="gb-input"
          />
        </Field>
      ))}
      <Field
        label="Anything off limits?"
        help="One per line. The game will never joke about these."
      >
        <textarea
          name={`${prefix}offLimits`}
          rows={2}
          defaultValue={friend?.offLimits.join('\n')}
          className="gb-input"
        />
      </Field>
    </>
  );
}

export function FriendFields({ friend }: { friend?: FriendInput }) {
  return (
    <>
      <FriendAnswers friend={friend} />
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          name="drawnOnly"
          defaultChecked={friend?.drawnOnly}
          className="gb-check"
        />
        <span>
          <span className="block font-bold">Draw them instead of using a photo</span>
          <span className="block text-slate">
            We’ll go by your description of what they look like. Any photos of them are deleted.
          </span>
        </span>
      </label>
    </>
  );
}

/** What we ask about the story. */
export function StoryFields({ answers, prefix = '' }: { answers: StoryNotes; prefix?: string }) {
  return STORY_PROMPTS.map(({ id, label, hint, example, max }) => (
    <Field key={id} label={label} help={hint}>
      <textarea
        name={prefix + id}
        rows={id === 'guide' ? 1 : 3}
        maxLength={max}
        defaultValue={answers[id]}
        placeholder={example}
        className="gb-input"
      />
    </Field>
  ));
}
