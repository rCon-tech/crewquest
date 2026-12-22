'use client';

import type { FormState } from '@/lib/studio-actions';
import { startTransition, useActionState, useEffect, useRef } from 'react';

/** A form for a server action: shows its error, and keeps what was typed when there is one. */
export function Form({
  action,
  submit,
  savedText,
  resetOnSave = false,
  children,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  submit: string;
  savedText?: string;
  resetOnSave?: boolean;
  children: React.ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.saved && resetOnSave) ref.current?.reset();
  }, [state.saved, resetOnSave]);

  return (
    <form
      ref={ref}
      className="flex flex-col gap-4"
      // Submitted by hand because React clears a form after its action, even when it failed.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-glow px-5 py-2.5 font-black text-ink disabled:opacity-50"
        >
          {pending ? 'Saving…' : submit}
        </button>
        <p role="status" className={state.error ? 'text-sm text-coral' : 'text-sm text-mint'}>
          {pending ? '' : (state.error ?? (state.saved ? savedText : ''))}
        </p>
      </div>
    </form>
  );
}
