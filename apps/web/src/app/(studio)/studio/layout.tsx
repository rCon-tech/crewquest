import { UserButton } from '@clerk/nextjs';
import Link from 'next/link';

export default function StudioShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b-4 border-ink bg-indigo text-paper shadow-[inset_0_-4px_0_var(--color-gold)]">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <Link
            href="/studio"
            className="text-2xl font-bold outline-offset-4 focus-visible:outline-gold"
          >
            Crew<span className="text-gold">Quest</span>{' '}
            <span className="max-sm:sr-only">studio</span>
          </Link>
          <UserButton />
        </div>
      </header>
      <main className="mx-auto max-w-3xl p-4 pb-16">{children}</main>
    </>
  );
}
