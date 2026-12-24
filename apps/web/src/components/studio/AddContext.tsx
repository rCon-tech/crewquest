'use client';

import { prepareChat, sendersOf, type Message, type Sender } from '@/lib/context/chat';
import { CONTEXT_MAX, openFile } from '@/lib/context/open';
import type { Source } from '@/lib/make/read';
import type { FormState } from '@/lib/studio-actions';
import { FRIEND_NAME_MAX } from '@/lib/studio-input';
import { CAST_MAX } from '@crewquest/pack-schema';
import { useState, useTransition } from 'react';
import { Opener } from './Opener';

type Known = { id: string; name: string };
type Chosen =
  | { kind: 'notes'; file: string; text: string }
  | { kind: 'chat'; file: string; messages: Message[]; senders: Sender[] };

const LEAVE_OUT = 'out';
const ADD_NEW = 'new';
type Pick = { who: string; name: string };

const ACCEPT = [
  '.docx',
  '.txt',
  '.zip',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'application/zip',
].join(',');

/** A number says nothing about who it is, so it's never offered as a name. */
const nameFrom = (sender: string) =>
  /\p{L}/u.test(sender) ? sender.split(' ')[0].slice(0, FRIEND_NAME_MAX) : '';

function firstPick({ name }: Sender, friends: Known[]): Pick {
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const friend =
    friends.find((f) => same(f.name, name)) ?? friends.find((f) => same(f.name, nameFrom(name)));
  return { who: friend?.id ?? LEAVE_OUT, name: nameFrom(name) };
}

/** Takes a Word file or a WhatsApp chat, opens it on this device, and sends the words to be read. */
export function AddContext({
  action,
  friends,
  problem,
  closed,
  once,
}: {
  action: (source: Source & { agreed?: true }) => Promise<FormState>;
  friends: Known[];
  /** Why the last go didn't work. */
  problem: string | null;
  /** Why files can't be read at the moment. */
  closed: string | null;
  /** They only get to do this once. */
  once: boolean;
}) {
  const [chosen, setChosen] = useState<Chosen>();
  const [picks, setPicks] = useState<Record<string, Pick>>({});
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  function open(file: File) {
    setError(undefined);
    setChosen(undefined);
    setAgreed(false);
    start(async () => {
      const opened = await openFile(file);
      if ('error' in opened) return setError(opened.error);
      if (opened.kind === 'notes') return setChosen({ ...opened, file: file.name });
      const senders = sendersOf(opened.messages);
      if (senders.length === 0) return setError('There aren’t enough messages in that chat.');
      setPicks(Object.fromEntries(senders.map((s) => [s.name, firstPick(s, friends)])));
      setChosen({ ...opened, file: file.name, senders });
    });
  }

  function send() {
    if (!chosen) return;
    let source: Source & { agreed?: true };
    if (chosen.kind === 'notes') source = { kind: 'notes', text: chosen.text };
    else {
      const inGame = chosen.senders.filter((s) => picks[s.name].who !== LEAVE_OUT);
      const problem = problemWith(
        inGame.map((s) => picks[s.name]),
        friends,
      );
      if (problem) return setError(problem);
      if (!agreed) return setError('Tick the box to carry on.');
      const names = inGame.map((s) => s.name);
      const { text, often } = prepareChat(chosen.messages, names, CONTEXT_MAX);
      if (!text) return setError('There’s nothing to read from the people you’ve picked.');
      const people = inGame.map((s, i) => {
        const { who, name } = picks[s.name];
        const friend = friends.find((f) => f.id === who);
        return { friendId: friend?.id ?? null, name: friend?.name ?? name.trim(), often: often[i] };
      });
      source = { kind: 'chat', text, people, agreed };
    }
    setError(undefined);
    start(async () => {
      try {
        const result = await action(source);
        if (result.error) setError(result.error);
        else setChosen(undefined);
      } catch {
        setError('That didn’t send. Check your connection and try again.');
      }
    });
  }

  const title = (
    <Opener>
      <span>
        Got it written down already?
        <span className="block text-base font-normal text-slate">
          Add a Word file or your WhatsApp chat
        </span>
      </span>
    </Opener>
  );
  if (closed) {
    return (
      <details className="gb-panel">
        {title}
        <p className="mt-3">{closed}</p>
      </details>
    );
  }
  return (
    <section className="gb-panel flex flex-col gap-3">
      {problem && !chosen && <p>{problem}</p>}
      <details>
        {title}
        <div className="mt-3 flex flex-col gap-3">
          <p>
            Add a Word file about your group, or your WhatsApp chat. Claude fills in what it can
            about everyone, and you check it before it’s used.
          </p>
          <label
            className={`${chosen ? 'gb-quiet' : 'gb-button'} self-start has-focus-visible:outline-4 has-focus-visible:outline-offset-2 has-focus-visible:outline-ember ${pending ? 'opacity-55' : 'cursor-pointer'}`}
          >
            {chosen ? 'Pick a different file' : 'Add a file'}
            <input
              type="file"
              accept={ACCEPT}
              disabled={pending}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                // Cleared so picking the same file again still counts as a change.
                e.target.value = '';
                if (file) open(file);
              }}
            />
          </label>
          {!chosen && (
            <details>
              <Opener>How do I get my WhatsApp chat?</Opener>
              <ol className="mt-3 flex list-decimal flex-col gap-1 pl-6">
                <li>Open the group in WhatsApp.</li>
                <li>
                  On iPhone, tap the group’s name at the top. On Android, tap ⋮ and then More.
                </li>
                <li>Tap Export chat, then Without media.</li>
                <li>Save it to your phone’s files, then add it here.</li>
              </ol>
              <p className="mt-3 text-slate">
                If it won’t let you, somebody has turned on Advanced chat privacy for the group.
              </p>
            </details>
          )}

          {chosen?.kind === 'notes' && (
            <p>
              <b className="break-words">{chosen.file}</b> has about{' '}
              {chosen.text.split(/\s+/).length.toLocaleString('en-GB')} words. Phone numbers,
              emails, postcodes and links have been taken out.
            </p>
          )}
          {chosen?.kind === 'chat' && (
            <>
              <p>
                <b>Who’s in the game?</b> Only their messages leave your phone or computer, without
                any phone numbers, emails, postcodes, links or photos. If there are a lot, Claude
                reads a selection.
              </p>
              <ul className="flex flex-col gap-3">
                {chosen.senders.map((s) => (
                  <SenderRow
                    key={s.name}
                    sender={s}
                    friends={friends}
                    pick={picks[s.name]}
                    onPick={(pick) => setPicks({ ...picks, [s.name]: pick })}
                  />
                ))}
              </ul>
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="gb-check"
                />
                <span>
                  Everyone I’ve picked is 18 or over, and happy for their messages to be used to
                  make this game.
                </span>
              </label>
            </>
          )}
          {chosen && (
            <>
              <p className="text-slate">
                We don’t keep {chosen.kind === 'chat' ? 'the chat' : 'the file'}, only what you
                approve. Anthropic, who make Claude, can hold what it read for up to 30 days.
                {once && ' You can only do this once.'}
              </p>
              <button
                type="button"
                disabled={pending}
                onClick={send}
                className="gb-button gb-green self-start"
              >
                {pending ? 'Sending…' : 'Let Claude read it'}
              </button>
            </>
          )}
          <p role="status" className={error ? 'rounded-md bg-ember px-3 py-1 text-paper' : ''}>
            {error ?? (pending && !chosen ? 'Opening it…' : '')}
          </p>
        </div>
      </details>
    </section>
  );
}

function SenderRow({
  sender,
  friends,
  pick,
  onPick,
}: {
  sender: Sender;
  friends: Known[];
  pick: Pick;
  onPick: (pick: Pick) => void;
}) {
  return (
    <li className="flex flex-col gap-2">
      <label className="flex flex-col gap-1">
        <span className="break-words">
          <b>{sender.name}</b>{' '}
          <span className="text-slate">{sender.messages.toLocaleString('en-GB')} messages</span>
        </span>
        <select
          value={pick.who}
          onChange={(e) => onPick({ ...pick, who: e.target.value })}
          className="gb-input"
        >
          <option value={LEAVE_OUT}>Leave them out</option>
          <option value={ADD_NEW}>Add as a new friend</option>
          {friends.map((f) => (
            <option key={f.id} value={f.id}>
              This is {f.name}
            </option>
          ))}
        </select>
      </label>
      {pick.who === ADD_NEW && (
        <input
          value={pick.name}
          maxLength={FRIEND_NAME_MAX}
          onChange={(e) => onPick({ ...pick, name: e.target.value })}
          placeholder="Name or nickname"
          aria-label={`Name or nickname for ${sender.name}`}
          className="gb-input"
        />
      )}
    </li>
  );
}

function problemWith(picks: Pick[], friends: Known[]): string | undefined {
  if (picks.length === 0) return 'Pick at least one person who’s in the game.';
  const added = picks.filter((p) => p.who === ADD_NEW).map((p) => p.name.trim().toLowerCase());
  if (added.includes('')) return 'Give everyone you’re adding a name.';
  const names = [...added, ...friends.map((f) => f.name.toLowerCase())];
  if (new Set(names).size < names.length) {
    return 'Two people have the same name. Change one so we can tell them apart.';
  }
  const known = picks.filter((p) => p.who !== ADD_NEW).map((p) => p.who);
  if (new Set(known).size < known.length) return 'You’ve picked the same friend twice.';
  if (names.length > CAST_MAX) return `A game holds up to ${CAST_MAX} friends.`;
}
