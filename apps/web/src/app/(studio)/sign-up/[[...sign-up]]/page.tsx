import { SignUp } from '@clerk/nextjs';

/** Clerk's invite-only mode decides who can finish this form: it needs an invitation link. */
export default function SignUpPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6">
      <SignUp routing="path" path="/sign-up" />
    </main>
  );
}
