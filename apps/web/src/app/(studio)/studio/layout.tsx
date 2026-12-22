import { UserButton } from '@clerk/nextjs';
import Link from 'next/link';

export default function StudioShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="bg-ink text-lcd">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <Link
            href="/studio"
            className="font-display text-[0.75rem] outline-offset-4 focus-visible:outline-lcd sm:text-xs"
          >
            Crew<span className="text-moss">Quest</span>{' '}
            <span className="max-sm:sr-only">studio</span>
          </Link>
          <UserButton />
        </div>
      </header>
      <main className="mx-auto max-w-3xl p-4 pb-16">{children}</main>
    </>
  );
}
