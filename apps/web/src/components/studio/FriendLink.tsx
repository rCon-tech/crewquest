'use client';

import { useState, useTransition } from 'react';

/** Makes a friend's private link and helps send it. It can't be shown again after leaving. */
export function FriendLink({
  action,
  friendName,
  groupName,
}: {
  action: () => Promise<{ path?: string; error?: string }>;
  friendName: string;
  groupName: string;
}) {
  const [link, setLink] = useState<string>();
  const [message, setMessage] = useState('');
  const [pending, start] = useTransition();

  function make() {
    setMessage('');
    start(async () => {
      const made = await action();
      if (made.path) setLink(window.location.origin + made.path);
      else setMessage(made.error ?? '');
    });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link!);
      setMessage('Copied');
    } catch {
      setMessage('Press and hold the link to copy it.');
    }
  }

  async function share() {
    try {
      await navigator.share({
        text: `${groupName} is getting its own video game and you’re in it. Have a look at your part, and say yes or no:`,
        url: link,
      });
    } catch {
      // They closed the share sheet.
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {link ? (
        <>
          <label className="flex flex-col gap-1">
            <span className="font-bold">{friendName}’s private link</span>
            <span className="text-slate">
              Send it to {friendName} and nobody else: whoever has it can answer for them. We can’t
              show it again.
            </span>
            <input
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
              className="gb-input text-sm"
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={copy} className="gb-button">
              Copy
            </button>
            {'share' in navigator && (
              <button type="button" onClick={share} className="gb-button gb-green">
                Share
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="text-slate">
            {friendName} sees everything you’ve added and says yes or no. A new link replaces any
            you sent before.
          </p>
          <button
            type="button"
            onClick={make}
            disabled={pending}
            className="gb-button gb-green self-start"
          >
            {pending ? 'Making…' : 'Make approval link'}
          </button>
        </>
      )}
      <p role="status">{message}</p>
    </div>
  );
}
