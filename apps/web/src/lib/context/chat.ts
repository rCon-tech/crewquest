import { cleanText } from './clean';

/**
 * Reads a WhatsApp export on the organiser's own device, and gets it down to what's sent: messages
 * from the people they pick, with contact details, links and media taken out.
 */

export type Message = { from: string; text: string };
export type Sender = { name: string; messages: number };

const DATE = String.raw`\d{1,4}[./-]\d{1,2}[./-]\d{1,4}`;
const TIME = String.raw`\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:\s*[ap]\.?\s?m\.?)?`;
/** iPhones write "[23/12/2026, 17:44:38] Ash: hi" and Androids "23/12/2026, 17:44 - Ash: hi". */
const START = new RegExp(
  String.raw`^[\u200e\u200f\ufeff]*(?:\[${DATE},?\s+${TIME}\]\s*|${DATE},?\s+${TIME}\s+[-–]\s+)(.*)$`,
  'i',
);
/** iPhones put this unseen mark in front of anything WhatsApp wrote itself, media included. */
const NOTICE = '\u200e';
const NOT_WORDS =
  /^<[^<>]+>$|\(file attached\)|^null$|^(?:this message was deleted|you deleted this message|waiting for this message.*|missed (?:voice|video) call)\.?$/i;

/** Every message in an export, or an empty list if the text isn't one. */
export function readChat(text: string): Message[] {
  const messages: Message[] = [];
  let current: Message | null = null;
  for (const line of text.split(/\r?\n/)) {
    const start = START.exec(line);
    if (!start) {
      // The rest of a message with more than one line.
      if (current) current.text += ` ${line}`;
      continue;
    }
    // No colon means it's a notice, such as somebody joining.
    const said = /^([^:]{1,80}): (.*)$/.exec(start[1]);
    current = said && {
      from: said[1].replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/^~\s*/, ''),
      text: said[2],
    };
    if (current) messages.push(current);
  }
  return messages.filter(
    (m) => !m.text.startsWith(NOTICE) && !NOT_WORDS.test(m.text.trim()) && m.text.trim(),
  );
}

/** Who's in the chat, most talkative first. */
export function sendersOf(messages: Message[]): Sender[] {
  const counts = new Map<string, number>();
  for (const { from } of messages) counts.set(from, (counts.get(from) ?? 0) + 1);
  return (
    [...counts]
      .map(([name, messages]) => ({ name, messages }))
      // Renaming the group to something with a colon in it looks like somebody speaking.
      .filter((s) => s.messages > 2)
      .sort((a, b) => b.messages - a.messages)
  );
}

const MESSAGE_MAX = 400;
/** Lines kept together, so a joke isn't cut off from what set it up. */
const BLOCK = 30;
const GAP = '…';
const OFTEN_MAX = 8;

export type PreparedChat = {
  /** A line for each message: the number of who said it, then what they said. */
  text: string;
  /** What each person says again and again, in the same order as `people`. */
  often: string[][];
};

/** `people` is who's in the game, by the name the chat has for them. Everyone else is left out. */
export function prepareChat(messages: Message[], people: string[], most: number): PreparedChat {
  const numbers = new Map(people.map((name, i) => [name, i + 1]));
  const said = people.map(() => new Map<string, number>());
  const lines: string[] = [];
  for (const { from, text } of messages) {
    const person = numbers.get(from);
    if (!person) continue;
    const clean = tidy(text, numbers);
    // Nothing but emoji, a link or a number.
    if (!/\p{L}{2}/u.test(clean)) continue;
    lines.push(`${person}: ${clean.slice(0, MESSAGE_MAX)}`);
    const words = clean
      .toLowerCase()
      .replace(/[^\p{L}\p{N}' ]/gu, '')
      .replace(/ +/g, ' ')
      .trim();
    if (/ /.test(words) && words.length <= 60) {
      said[person - 1].set(words, (said[person - 1].get(words) ?? 0) + 1);
    }
  }
  return { text: spread(lines, most), often: said.map(mostSaid) };
}

function tidy(text: string, numbers: Map<string, number>): string {
  const named = text
    .replace(/\s*\u200e?<[^<>]*edited[^<>]*>\s*$/i, '')
    // Somebody tagged by name. Only people in the game keep theirs.
    .replace(/@\u2068~?\s*([^\u2069]*)\u2069/g, (_, name) =>
      numbers.has(name) ? name : 'someone',
    );
  return cleanText(named)
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const mostSaid = (said: Map<string, number>) =>
  [...said]
    .filter(([, times]) => times > 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, OFTEN_MAX)
    .map(([words]) => words);

/** All of it if it fits, and otherwise pieces from start to finish. */
function spread(lines: string[], most: number): string {
  const all = lines.join('\n');
  if (all.length <= most) return all;
  const blocks: string[] = [];
  for (let i = 0; i < lines.length; i += BLOCK) {
    blocks.push(lines.slice(i, i + BLOCK).join('\n'));
  }
  const join = `\n${GAP}\n`;
  const pick = (want: number) =>
    Array.from({ length: want }, (_, i) => blocks[Math.floor((i * blocks.length) / want)]).join(
      join,
    );
  let want = Math.max(1, Math.floor((blocks.length * most) / all.length));
  while (want > 1 && pick(want).length > most) want--;
  return pick(want).slice(0, most);
}
