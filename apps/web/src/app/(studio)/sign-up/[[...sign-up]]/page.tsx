import { SignUp } from '@clerk/nextjs';
import { Handheld } from '@/components/Handheld';
import { onScreen } from '@/lib/clerk-appearance';

/** Clerk's invite-only mode decides who can finish this form: it needs an invitation link. */
export default function SignUpPage() {
  return (
    <Handheld>
      <SignUp appearance={onScreen} routing="path" path="/sign-up" />
    </Handheld>
  );
}
