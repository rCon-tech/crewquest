import type { ClerkProvider } from '@clerk/nextjs';
import type { ComponentProps } from 'react';

const NAME = 'CrewQuest';
const subtitle = `to continue to ${NAME}`;

/**
 * Clerk's forms say the name its dashboard has for the app, which for an integration is made up
 * ("clerk-purple-fountain"). These are the lines on our pages that would show it.
 */
export const clerkWords = {
  signIn: {
    start: {
      title: `Sign in to ${NAME}`,
      titleCombined: `Continue to ${NAME}`,
      alternativePhoneCodeProvider: { title: `Sign in to ${NAME} with {{provider}}` },
    },
    alternativePhoneCodeProvider: { subtitle },
    emailCode: { subtitle },
    emailCodeMfa: { subtitle },
    emailLink: { subtitle },
    emailLinkMfa: { subtitle },
    phoneCode: { subtitle },
  },
  signUp: {
    start: { alternativePhoneCodeProvider: { title: `Sign up to ${NAME} with {{provider}}` } },
    emailLink: { subtitle },
  },
} satisfies ComponentProps<typeof ClerkProvider>['localization'];
