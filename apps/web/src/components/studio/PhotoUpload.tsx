'use client';

import type { FormState } from '@/lib/studio-actions';
import { shrinkPhoto } from '@/lib/shrink-photo';
import { useState, useTransition } from 'react';

/** Picks a photo, shrinks it, then uploads and checks it in one go. */
export function PhotoUpload({
  action,
  friendName,
}: {
  action: (form: FormData) => Promise<FormState>;
  friendName: string;
}) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  function upload(file: File) {
    setError(undefined);
    start(async () => {
      const photo = await shrinkPhoto(file);
      if (!photo) return setError('That file is too big. Please pick a JPEG or PNG photo.');
      const form = new FormData();
      form.set('photo', photo, 'photo.jpg');
      try {
        setError((await action(form)).error);
      } catch {
        setError('That didn’t upload. Check your connection and try again.');
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <label
        className={`gb-button self-start has-focus-visible:outline-4 has-focus-visible:outline-offset-2 has-focus-visible:outline-ember ${pending ? 'opacity-55' : 'cursor-pointer'}`}
      >
        {pending ? 'Checking photo…' : 'Add a photo'}
        <input
          type="file"
          accept="image/*"
          aria-label={`Add a photo of ${friendName}`}
          disabled={pending}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            // Cleared so picking the same photo again still counts as a change.
            e.target.value = '';
            if (file) upload(file);
          }}
        />
      </label>
      <p role="status" className={error ? 'rounded-md bg-ember px-3 py-1 text-paper' : ''}>
        {error ?? (pending ? 'This can take up to a minute.' : '')}
      </p>
    </div>
  );
}
