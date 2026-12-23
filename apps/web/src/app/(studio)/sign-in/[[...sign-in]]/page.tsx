import { SignIn } from '@clerk/nextjs';
import { Handheld } from '@/components/Handheld';
import { onScreen } from '@/lib/clerk-appearance';

export default function SignInPage() {
  return (
    <Handheld>
      <p className="text-center text-lilac">
        Making a game is invite-only for now. Sign in if you’ve had an invite.
      </p>
      <SignIn appearance={onScreen} routing="path" path="/sign-in" />
    </Handheld>
  );
}
