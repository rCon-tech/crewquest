import type { FriendInput, GameInput } from '@crewquest/db';
import { CAST_MAX, metaSchema, nameProblems } from '@crewquest/pack-schema';
import { z } from 'zod';
import { CONTEXT_MAX } from './context/open';

/** Checks what an organiser types before it reaches the database. */

export const TITLE_MAX = 40;
export const GROUP_MAX = 40;
export const FRIEND_NAME_MAX = 30;
export const ANSWER_MAX = 300;
export const OFF_LIMITS_MAX = 10;
export const OFF_LIMIT_LENGTH = 80;
export const INVITE_LABEL_MAX = 40;
export const INVITE_PEOPLE_MAX = 50;

export const TONES: { id: GameInput['tone']; label: string; hint: string }[] = [
  { id: 'gentle', label: 'Gentle', hint: 'Warm and kind. Safe for the in-laws.' },
  { id: 'cheeky', label: 'Cheeky', hint: 'Teasing, like a good night out.' },
  { id: 'roast', label: 'Roast', hint: 'No mercy, but off-limits lists still count.' },
];

export const PROMPTS = [
  {
    id: 'knownFor',
    label: 'What are they known for?',
    hint: 'Always late, always has snacks',
  },
  {
    id: 'catchphrases',
    label: 'Any catchphrases?',
    hint: '“One more, then home”',
  },
  {
    id: 'jokes',
    label: 'Running jokes about them?',
    hint: 'The tent. Everyone remembers the tent.',
  },
  {
    id: 'look',
    label: 'What do they look like?',
    hint: 'Curly red hair, round glasses, green hoodie',
  },
] as const;

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

const fail = (error: string) => ({ ok: false as const, error });

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

/** The fields of a form whose names start with something, without that start. */
export function partOf(form: FormData, prefix: string): FormData {
  const part = new FormData();
  for (const [name, value] of form) {
    if (name.startsWith(prefix)) part.append(name.slice(prefix.length), value);
  }
  return part;
}

export function readGame(form: FormData): Checked<GameInput> {
  const title = field(form, 'title');
  const groupName = field(form, 'groupName');
  if (title.length < 2 || title.length > TITLE_MAX) {
    return fail(`Give the game a title of 2 to ${TITLE_MAX} characters.`);
  }
  if (nameProblems(title).length > 0) {
    return fail('That title is too close to another game’s names. Please try a different one.');
  }
  if (!groupName || groupName.length > GROUP_MAX) {
    return fail(`Give the group a name of up to ${GROUP_MAX} characters.`);
  }
  const tone = metaSchema.shape.tone.safeParse(form.get('tone'));
  if (!tone.success) return fail('Pick a tone.');
  return { ok: true, value: { title, groupName, tone: tone.data } };
}

/** Who an invite link is for, and how many of them can use it. */
export function readInvite(form: FormData): Checked<{ label: string; maxPeople: number }> {
  const label = field(form, 'label');
  if (!label || label.length > INVITE_LABEL_MAX) {
    return fail(`Say who it’s for, in up to ${INVITE_LABEL_MAX} characters.`);
  }
  const maxPeople = Number(field(form, 'maxPeople'));
  if (!Number.isInteger(maxPeople) || maxPeople < 1 || maxPeople > INVITE_PEOPLE_MAX) {
    return fail(`A link can be for 1 to ${INVITE_PEOPLE_MAX} people.`);
  }
  return { ok: true, value: { label, maxPeople } };
}

export function readEmail(form: FormData): Checked<string> {
  const email = z.email().max(254).safeParse(field(form, 'email'));
  return email.success ? { ok: true, value: email.data } : fail('Type your email address.');
}

export function readFriend(form: FormData): Checked<FriendInput> {
  const displayName = field(form, 'displayName');
  if (!displayName || displayName.length > FRIEND_NAME_MAX) {
    return fail(`Give your friend a name of up to ${FRIEND_NAME_MAX} characters.`);
  }
  const profile: Record<string, string> = {};
  for (const prompt of PROMPTS) {
    const answer = field(form, prompt.id);
    if (answer.length > ANSWER_MAX) {
      return fail(`Keep each answer to ${ANSWER_MAX} characters.`);
    }
    if (answer) profile[prompt.id] = answer;
  }
  const offLimits = [
    ...new Set(
      field(form, 'offLimits')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    ),
  ];
  // Never trimmed to fit: a dropped line would be a boundary the game doesn't know about.
  if (offLimits.length > OFF_LIMITS_MAX || offLimits.some((l) => l.length > OFF_LIMIT_LENGTH)) {
    return fail(
      `Keep off-limits to ${OFF_LIMITS_MAX} lines of up to ${OFF_LIMIT_LENGTH} characters each.`,
    );
  }
  const drawnOnly = form.get('drawnOnly') === 'on';
  if (drawnOnly && !profile.look) {
    return fail('To be drawn without a photo, fill in the question about how they look.');
  }
  return { ok: true, value: { displayName, profile, offLimits, drawnOnly } };
}

/** What the organiser can say about the story. All of it is fine to leave empty. */
export const STORY_PROMPTS = [
  {
    id: 'setting',
    label: 'Where is it set?',
    hint: 'Name real towns, or say what kind of place. There are 5 towns.',
    example: 'Galway, Athlone, Mullingar, Naas, then head office in Dublin',
    max: 300,
  },
  {
    id: 'leaders',
    label: 'Who runs each town?',
    hint: 'These are who you battle. First names and a word or two each. They’re turned into game characters, so keep it to things they’d laugh at too.',
    example: 'Our managers: Deirdre who loves a spreadsheet, Pat who’s always on a call…',
    max: 700,
  },
  {
    id: 'guide',
    label: 'Who sends you on your way?',
    hint: 'They explain what’s gone wrong. Each player can still change the name.',
    example: 'Margaret from the canteen',
    max: 150,
  },
  {
    id: 'more',
    label: 'What else should be in it?',
    hint: 'What always happens, who winds up whom, what everyone still talks about.',
    example: 'The Christmas party photocopier. Nobody ever found out who.',
    max: 1000,
  },
] as const;
export type StoryNotes = Record<(typeof STORY_PROMPTS)[number]['id'], string>;

/** The answers, as the one piece of text that's saved. */
export function readStoryNotes(form: FormData): Checked<string> {
  const notes: Record<string, string> = {};
  for (const { id, label, max } of STORY_PROMPTS) {
    const answer = field(form, id);
    if (answer.length > max) return fail(`Keep “${label}” to ${max} characters.`);
    notes[id] = answer;
  }
  return { ok: true, value: JSON.stringify(notes) };
}

const notesSchema = z.object({
  setting: z.string(),
  leaders: z.string(),
  guide: z.string(),
  more: z.string(),
});

/** The saved text back as answers. Notes from before there were separate questions are plain text. */
export function readNotes(saved: string): StoryNotes {
  try {
    const notes = notesSchema.safeParse(JSON.parse(saved));
    if (notes.success) return notes.data;
  } catch {
    // Plain text.
  }
  return { setting: '', leaders: '', guide: '', more: saved };
}

/** What's sent to be read, once the organiser's own device has opened and cleaned the file. */
export const sourceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('notes'), text: z.string().min(1).max(CONTEXT_MAX) }),
  z.object({
    kind: z.literal('chat'),
    text: z
      .string()
      .min(1)
      .max(CONTEXT_MAX)
      .regex(/^(?:(?:\d+: .*|…)(?:\n|$))+$/),
    people: z
      .array(
        z.object({
          friendId: z.uuid().nullable(),
          name: z.string().trim().min(1).max(FRIEND_NAME_MAX),
          often: z.array(z.string().max(60)).max(8),
        }),
      )
      .min(1)
      .max(CAST_MAX),
    /** The organiser has said that everyone picked is happy with this. */
    agreed: z.literal(true),
  }),
]);
