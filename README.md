# CrewQuest

A party game made from your friend group. An organiser uploads their friends (with each friend's
consent), and CrewQuest generates a game where the friends are the cast: a story mode and a
battle mode against the CPU.

The generator writes each game as **data**, a content pack checked against a schema. Nothing it
writes is ever run as code, and one shared runtime plays every pack.

## Layout

| Path                         | What it is                                                                                                                                                                                                                                                |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/pack-schema`       | The content pack: zod schema, name rules, the shared move library, type chart, and a fixture pack of 8 invented friends.                                                                                                                                  |
| `packages/engine`            | The battle engine (pure and seeded), the CPU, the simulator and the balance gate. Takes a `Ruleset` built from a pack; imports no content.                                                                                                                |
| `packages/db`                | Postgres schema and migrations (Drizzle, Neon). Migrations run before every Vercel build using the `DATABASE_URL` Vercel's Neon integration sets; without it they're skipped. After changing `src/schema.ts`, run `pnpm --filter @crewquest/db generate`. |
| `apps/web`                   | The player (Next.js): `/play/<gameId>` loads a pack, then team select and battle mode against the CPU. `/play/demo` is the invented demo crew. The studio (`/studio`) is where an invited organiser signs in and sets up a game and its friends.          |
| `services/sprites` (phase 1) | Sprite service, Python on Cloud Run.                                                                                                                                                                                                                      |
| `docs/`                      | Battle rules and the content policy.                                                                                                                                                                                                                      |

## Commands

```sh
pnpm install
pnpm --filter @crewquest/web dev   # then open http://localhost:3000/play/demo
pnpm test        # unit tests in every package
pnpm typecheck
pnpm simulate    # thousands of CPU battles on the fixture pack; fails if the balance gate fails
```

## The look

CrewQuest is a phone app first. Every page is one phone-width column, centred on bigger screens, and
looks like a 16-bit handheld game: a purple console, cream dialogue boxes, glossy buttons and one pixel
font. The colours and the `gb-` classes are in `apps/web/src/app/globals.css`, and
`apps/web/src/lib/clerk-appearance.ts` gives Clerk's own forms the same look. The console is our own
drawing; keep real console names and logos off it.

## On a phone

The web app installs to a phone's home screen (`apps/web/src/app/manifest.ts`). A service worker
(`apps/web/public/sw.js`) saves the home screen and the demo game so they play with no signal. The
studio and real games are never saved. It only runs in a production build, so to try it use
`pnpm --filter @crewquest/web build` and then `start`. The win/loss record lives in the browser's
own storage (`apps/web/src/lib/record.ts`) and is never sent anywhere. After changing the icon's
character, run `node scripts/icons.ts` in `apps/web`.

## Studio sign-in

Clerk handles sign-in, using the `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` that
Vercel's Clerk integration sets. Without them, or without `DATABASE_URL`, `/studio` says it isn't
open yet and the player still works. To run the studio locally, use `vercel env pull` in `apps/web`.

Who may sign up is decided in Clerk, not in this code: the Clerk app must stay in **Invite-only**
access mode. Every studio page and server action starts with `requireOrganiser()`
(`apps/web/src/lib/organiser.ts`), and the queries in `packages/db/src/studio.ts` only match the
signed-in organiser's own rows. Clerk never loads on `/play`.

## Ground rules

- **No real people's data in this repo.** Fixtures are invented. Never commit photos, chat exports
  or context documents from real users, even for testing.
- **Stay clearly our own thing.** No "-mon" names, no "dex", no capture item, gyms or badges. The
  name checks in `packages/pack-schema/src/names.ts` enforce this on every pack.
- **No real public figures or brands** in templates, fixtures or generated packs.
- See `docs/content-policy.md` for what uploads and games may contain.
