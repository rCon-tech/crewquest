import { ClerkProvider } from '@clerk/nextjs';
import type { Metadata } from 'next';
import { studioReady } from '@/lib/studio-config';

export const metadata: Metadata = { title: 'CrewQuest studio' };

// Always rendered per request: these pages depend on who is signed in.
export const dynamic = 'force-dynamic';

/** Clerk loads for the studio and sign-in pages only, never for friends playing a game. */
export default function StudioLayout({ children }: { children: React.ReactNode }) {
  if (!studioReady()) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 p-6 text-center">
        <h1 className="text-2xl font-black">The studio isn’t open yet</h1>
        <p className="text-white/70">Sign-in or the database still needs connecting.</p>
      </main>
    );
  }
  return (
    <ClerkProvider
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/studio"
      signUpFallbackRedirectUrl="/studio"
      afterSignOutUrl="/"
    >
      {children}
    </ClerkProvider>
  );
}
