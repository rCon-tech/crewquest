'use client';

/** Asks again for the page in the address bar, which is still the one they wanted. */
export function TryAgain() {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="gb-button gb-red text-2xl uppercase"
    >
      Try again
    </button>
  );
}
