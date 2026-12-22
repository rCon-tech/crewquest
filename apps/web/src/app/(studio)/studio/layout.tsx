import { UserButton } from '@clerk/nextjs';
import Link from 'next/link';

export default function StudioShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <Link href="/studio" className="text-xl font-black tracking-tight">
            Crew<span className="text-glow">Quest</span>{' '}
            <span className="font-normal text-white/60">studio</span>
          </Link>
          <UserButton />
        </div>
      </header>
      <main className="mx-auto max-w-3xl p-4 pb-16">{children}</main>
    </>
  );
}
