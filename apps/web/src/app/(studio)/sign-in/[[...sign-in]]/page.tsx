import { SignIn } from '@clerk/nextjs';
import { Handheld } from '@/components/Handheld';
import { onScreen } from '@/lib/clerk-appearance';

export default function SignInPage() {
  return (
    <Handheld>
      <SignIn appearance={onScreen} routing="path" path="/sign-in" />
      <p className="text-fern">The studio is invite-only for now.</p>
    </Handheld>
  );
}
