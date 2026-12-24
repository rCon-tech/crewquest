import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';

const clerk = clerkMiddleware({ signInUrl: '/sign-in', signUpUrl: '/sign-up' });

/**
 * Reads the Clerk session for the studio's routes and invite links. It doesn't decide who gets in: every studio
 * page and action calls requireOrganiser() itself (src/lib/organiser.ts).
 */
export default function proxy(req: NextRequest, event: NextFetchEvent) {
  const configured = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY;
  return configured ? clerk(req, event) : NextResponse.next();
}

// The player is left out on purpose: friends playing a game never touch the sign-in service.
export const config = {
  matcher: [
    '/studio/:path*',
    '/join/:path*',
    '/sign-in/:path*',
    '/sign-up/:path*',
    '/__clerk/:path*',
  ],
};
