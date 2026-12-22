import { SignIn } from '@clerk/nextjs';

export default function SignInPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6">
      <SignIn routing="path" path="/sign-in" />
      <p className="text-sm text-white/60">The studio is invite-only for now.</p>
    </main>
  );
}
