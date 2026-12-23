import { readChat, type Message } from './chat';
import { cleanText } from './clean';
import { textOfWord } from './word';
import { listZip, readZip, type ZipEntry } from './zip';

/** Works out what a file is and gets the words out of it, without it leaving the device. */

/** The most characters sent to be read: about 40 pages, or a few thousand messages. */
export const CONTEXT_MAX = 120_000;

export type Opened =
  { kind: 'notes'; text: string } | { kind: 'chat'; messages: Message[] } | { error: string };

const WRONG =
  'We can’t read that kind of file. Add a Word file (.docx), a text file, or a WhatsApp export.';

export async function openFile(file: File): Promise<Opened> {
  let text: string;
  try {
    const found = await wordsIn(file);
    if (found === null) return { error: WRONG };
    text = found;
  } catch {
    return { error: 'That file wouldn’t open. Try saving it again, then add the new copy.' };
  }
  // Checked for Word files too: a chat pasted into one still needs picking through.
  const messages = readChat(text);
  if (messages.length > 2) return { kind: 'chat', messages };
  const notes = cleanText(text).trim();
  if (!/\p{L}{2}/u.test(notes)) return { error: 'There aren’t any words in that file.' };
  if (notes.length > CONTEXT_MAX) {
    return { error: 'That’s too long for Claude to read in one go. Keep it to about 40 pages.' };
  }
  return { kind: 'notes', text: notes };
}

async function wordsIn(file: File): Promise<string | null> {
  const entries = await listZip(file);
  if (!entries) return /\.(txt|md)$/i.test(file.name) ? file.text() : null;
  const word = entries.find((e) => /^word\/document\d*\.xml$/.test(e.name));
  if (word) return textOfWord(await readZip(file, word));
  const chat = chatIn(entries);
  return chat ? readZip(file, chat) : null;
}

/** The chat itself. Text files that people sent each other can be in there too. */
function chatIn(entries: ZipEntry[]): ZipEntry | undefined {
  const texts = entries
    .filter((e) => /\.txt$/i.test(e.name) && !e.name.startsWith('__MACOSX'))
    .sort((a, b) => b.size - a.size);
  return texts.find((e) => /(^|\/)(_chat\.txt|whatsapp.chat[^/]*)$/i.test(e.name)) ?? texts[0];
}
