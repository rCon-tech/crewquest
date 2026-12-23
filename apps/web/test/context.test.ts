import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { prepareChat, readChat, sendersOf } from '@/lib/context/chat';
import { cleanText } from '@/lib/context/clean';
import { CONTEXT_MAX, openFile } from '@/lib/context/open';
import { fit } from '@/lib/make/read';
import { partOf, sourceSchema } from '@/lib/studio-input';

/** A zip with only the parts a reader looks at. */
function zip(files: Record<string, string>, packed = true): File {
  const parts: Buffer[] = [];
  const list: Buffer[] = [];
  let at = 0;
  for (const [path, text] of Object.entries(files)) {
    const name = Buffer.from(path);
    const data = packed ? deflateRawSync(text) : Buffer.from(text);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(packed ? 8 : 0, 10);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt32LE(Buffer.byteLength(text), 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(at, 42);
    parts.push(header, name, data);
    list.push(entry, name);
    at += 30 + name.length + data.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt32LE(Buffer.concat(list).length, 12);
  end.writeUInt32LE(at, 16);
  return new File([Buffer.concat([...parts, ...list, end])], 'file.zip');
}

const IPHONE = [
  '[23/12/2026, 17:44:38] The Lot: \u200eMessages and calls are end-to-end encrypted.',
  '[23/12/2026, 17:44:38] Ash Jones: Where is everyone',
  'I have the tent',
  '\u200e[23/12/2026, 5:45:02\u202fPM] ~ Bo: \u200eimage omitted',
  '[23/12/2026, 5:45:10\u202fPM] ~ Bo: five minutes: honest \u200e<This message was edited>',
  '[23/12/2026, 17:46:00] +44 7700 900123: @\u2068Ash Jones\u2069 ask @\u2068~Dee\u2069',
  '[23/12/2026, 17:46:01] Ash Jones: \u200eThis message was deleted.',
].join('\r\n');
const ANDROID = [
  '12/23/26, 5:44 PM - Messages and calls are end-to-end encrypted.',
  '12/23/26, 5:44 PM - Ash Jones: Where is everyone',
  '12/23/26, 5:45 PM - Bo: <Media omitted>',
  '12/23/26, 5:45 PM - Bo: IMG-20261223-WA0001.jpg (file attached)',
  '12/23/26, 5:46 PM - Bo: five minutes',
  '12/23/26, 5:47 PM - Ash Jones added Cy',
  '12/23/26, 5:47 PM - Cy: This message was deleted',
].join('\n');

describe('a WhatsApp chat', () => {
  it('is read from an iPhone', () => {
    expect(readChat(IPHONE).map((m) => [m.from, m.text.trim()])).toEqual([
      ['Ash Jones', 'Where is everyone I have the tent'],
      ['Bo', 'five minutes: honest \u200e<This message was edited>'],
      ['+44 7700 900123', '@\u2068Ash Jones\u2069 ask @\u2068~Dee\u2069'],
    ]);
  });

  it('is read from an Android', () => {
    expect(readChat(ANDROID)).toEqual([
      { from: 'Ash Jones', text: 'Where is everyone' },
      { from: 'Bo', text: 'five minutes' },
    ]);
  });

  it.each([
    '23.12.26, 17:44 - Ash: hi',
    '2026-12-23, 5:44 p.m. - Ash: hi',
    '23/12/2026 17:44 - Ash: hi',
    '[23.12.26, 17:44:38] Ash: hi',
  ])('is read however the phone writes dates: %s', (line) => {
    expect(readChat(line)).toEqual([{ from: 'Ash', text: 'hi' }]);
  });

  it('sends only the people picked, by number, with nothing that shouldn’t go', () => {
    const messages = [
      { from: 'Ash Jones', text: 'ring me on +44 7700 900123 or a.jones@example.com' },
      { from: 'Dee', text: 'a secret' },
      {
        from: 'Bo',
        text: 'look https://example.com/x?y=1 @\u2068Dee\u2069 @\u2068Ash Jones\u2069',
      },
      { from: 'Bo', text: '😂😂' },
      { from: 'Bo', text: 'Five minutes! \u200e<This message was edited>' },
      { from: 'Bo', text: 'five minutes' },
      { from: 'Bo', text: 'FIVE  minutes…' },
    ];
    const { text, often } = prepareChat(messages, ['Bo', 'Ash Jones'], 10_000);
    expect(text.split('\n')).toEqual([
      '2: ring me on or',
      '1: look someone Ash Jones',
      '1: Five minutes!',
      '1: five minutes',
      '1: FIVE minutes…',
    ]);
    expect(often).toEqual([['five minutes'], []]);
  });

  it('takes pieces from the whole of a chat that’s too long', () => {
    const messages = Array.from({ length: 50_000 }, (_, i) => ({
      from: 'Ash',
      text: `message about week ${i} and what went on`,
    }));
    const { text } = prepareChat(messages, ['Ash'], CONTEXT_MAX);
    expect(text.length).toBeLessThanOrEqual(CONTEXT_MAX);
    expect(text.length).toBeGreaterThan(CONTEXT_MAX * 0.9);
    const weeks = [...text.matchAll(/week (\d+)/g)].map((m) => Number(m[1]));
    expect(weeks[0]).toBe(0);
    expect(weeks.at(-1)).toBeGreaterThan(48_000);
    expect(weeks).toEqual([...weeks].sort((a, b) => a - b));
    const source = { kind: 'chat', text, agreed: true };
    const people = [{ friendId: null, name: 'Ash', often: [] }];
    expect(sourceSchema.safeParse({ ...source, people }).success).toBe(true);
    expect(sourceSchema.safeParse({ ...source, people, agreed: false }).success).toBe(false);
  });

  it('counts who’s in it, without a renamed group looking like a person', () => {
    const messages = [
      ...Array.from({ length: 3 }, () => ({ from: 'Ash', text: 'hi' })),
      ...Array.from({ length: 5 }, () => ({ from: 'Bo', text: 'hi' })),
      { from: 'Bo changed the group name to “Lads', text: 'on tour”' },
    ];
    expect(sendersOf(messages)).toEqual([
      { name: 'Bo', messages: 5 },
      { name: 'Ash', messages: 3 },
    ]);
  });
});

describe('opening a file', () => {
  const word = (body: string) => zip({ '[Content_Types].xml': '<x/>', 'word/document.xml': body });

  it('gets the words out of a Word file', async () => {
    const body =
      '<w:document><w:p><w:r><w:t>Ash &amp; Bo</w:t></w:r><w:r><w:tab/><w:t xml:space="preserve"> it&#8217;s on</w:t></w:r></w:p>' +
      '<w:p><w:del><w:r><w:delText>old</w:delText></w:r></w:del><w:r><w:t>Second</w:t><w:br/><w:t>third</w:t></w:r></w:p>' +
      '<mc:AlternateContent><mc:Choice><w:p><w:r><w:t>Box</w:t></w:r></w:p></mc:Choice><mc:Fallback><w:p><w:r><w:t>Box</w:t></w:r></w:p></mc:Fallback></mc:AlternateContent></w:document>';
    expect(await openFile(word(body))).toEqual({
      kind: 'notes',
      text: 'Ash & Bo it’s on\nSecond\nthird\nBox',
    });
  });

  it.each([true, false])('finds the chat among what people sent (squashed: %s)', async (packed) => {
    const files = { 'shopping.txt': 'x'.repeat(5000), 'photo.jpg': 'jpg', '_chat.txt': IPHONE };
    const opened = await openFile(zip(files, packed));
    expect('messages' in opened && opened.messages).toHaveLength(3);
  });

  it('spots a chat pasted into a Word file', async () => {
    const lines = Array.from({ length: 3 }, (_, i) => `23/12/2026, 17:4${i} - Ash: hi`);
    const body = lines.map((l) => `<w:p><w:r><w:t>${l}</w:t></w:r></w:p>`).join('');
    expect(await openFile(word(body))).toMatchObject({ kind: 'chat' });
  });

  it('says what’s wrong with anything else', async () => {
    const error = async (file: File) => ((await openFile(file)) as { error?: string }).error;
    expect(await error(new File(['%PDF-1.7'], 'group.pdf'))).toMatch(/can’t read/);
    expect(await error(zip({ 'photo.jpg': 'x' }))).toMatch(/can’t read/);
    expect(await error(new File(['  \n'], 'a.txt'))).toMatch(/any words/);
    expect(await error(new File(['ab '.repeat(50_000)], 'a.txt'))).toMatch(/too long/);
    const broken = zip({ '_chat.txt': IPHONE });
    const bytes = Buffer.from(await broken.arrayBuffer());
    bytes.fill(255, 45, 60);
    expect(await error(new File([bytes], 'a.zip'))).toMatch(/wouldn’t open/);
  });
});

it('takes out contact details and leaves the rest alone', () => {
  expect(cleanText('Call (01632) 960-961, SW1A 1AA or D02 X285')).toBe('Call , or ');
  const fine = 'Since 2019 we’ve done 5 trips, 12:30 kick-offs and a 26.2 mile run\nTable for 14';
  expect(cleanText(fine)).toBe(fine);
});

it('shortens an answer at a sentence or a word', () => {
  expect(fit('Short.', 20)).toBe('Short.');
  expect(fit('First bit is here. Second bit is too long', 25)).toBe('First bit is here.');
  expect(fit('no sentences in this at all', 15)).toBe('no sentences in');
  expect(fit('x'.repeat(30), 10)).toHaveLength(10);
});

it('splits a form into its parts', () => {
  const form = new FormData();
  form.set('friend1.jokes', 'a');
  form.set('friend10.jokes', 'b');
  expect([...partOf(form, 'friend1.')]).toEqual([['jokes', 'a']]);
});
