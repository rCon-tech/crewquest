import { ClerkProvider } from '@clerk/nextjs';
import type { Metadata } from 'next';
import { Handheld } from '@/components/Handheld';
import { clerkAppearance } from '@/lib/clerk-appearance';
import { clerkWords } from '@/lib/clerk-words';
import { studioReady } from '@/lib/studio-config';

export const metadata: Metadata = { title: 'CrewQuest studio' };

// Always rendered per request: these pages depend on who is signed in.
export const dynamic = 'force-dynamic';

/** Clerk loads for the studio and sign-in pages only, never for friends playing a game. */
export default function StudioLayout({ children }: { children: React.ReactNode }) {
  if (!studioReady()) {
    return (
      <Handheld>
        <div className="gb-panel text-center">
          <h2 className="text-2xl">The studio isn’t open yet</h2>
          <p>Sign-in or the database still needs connecting.</p>
        </div>
      </Handheld>
    );
  }
  return (
    <ClerkProvider
      appearance={clerkAppearance}
      localization={clerkWords}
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
