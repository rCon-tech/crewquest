'use client';

import { useState } from 'react';

/** A link to send to people: the phone's share menu where there is one, or a copy button. */
export function ShareLink({ url }: { url: string }) {
  const [said, setSaid] = useState('');

  async function share() {
    try {
      if (navigator.share) return await navigator.share({ url });
      await navigator.clipboard.writeText(url);
      setSaid('Copied');
    } catch (error) {
      // Closing the share menu counts as an error.
      if ((error as Error).name !== 'AbortError') setSaid('Press and hold the link to copy it.');
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="gb-frame p-3 break-all select-all">{url}</p>
      <div className="flex items-center gap-3">
        <button type="button" onClick={share} className="gb-button gb-green">
          Share link
        </button>
        <p role="status">{said}</p>
      </div>
    </div>
  );
}
