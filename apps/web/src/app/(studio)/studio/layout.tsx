import { UserButton } from '@clerk/nextjs';
import Link from 'next/link';

export default function StudioShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b-4 border-[#241c5c] bg-[#362a80]">
        <div className="flex h-16 items-center justify-between px-4">
          <Link href="/studio" className="text-2xl outline-offset-4">
            Crew<span className="text-gold">Quest</span> <span className="text-lilac">studio</span>
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/" className="text-lilac underline">
              Home
            </Link>
            <UserButton />
          </div>
        </div>
      </header>
      <main className="p-4 pb-16">{children}</main>
    </>
  );
}
