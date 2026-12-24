# CrewQuest

A party game made from your friend group. An organiser adds their friends, and CrewQuest generates
a game where the friends are the cast: a story mode and a battle mode against the CPU.

The generator writes each game as **data**, a content pack checked against a schema. Nothing it
writes is ever run as code, and one shared runtime plays every pack.

## Layout

| Path                   | What it is                                                                                                                                                                                                                                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/pack-schema` | The content pack: zod schema, name rules, the shared move library, type chart, and a fixture pack of 8 invented friends.                                                                                                                                                                                                             |
| `packages/engine`      | The battle engine (pure and seeded), the CPU, the simulator and the balance gate. Takes a `Ruleset` built from a pack; imports no content.                                                                                                                                                                                           |
| `packages/db`          | Postgres schema and migrations (Drizzle, Neon). Migrations run before every Vercel build using the `DATABASE_URL` Vercel's Neon integration sets; without it they're skipped. After changing `src/schema.ts`, run `pnpm --filter @crewquest/db generate`.                                                                            |
| `apps/web`             | The player (Next.js): `/play/<gameId>` loads a pack, then story mode, or team select and battle mode against the CPU. `/play/demo` is a test game with an invented crew: it works locally and on previews, never on the live site. The studio (`/studio`) is where an invited organiser signs in and sets up a game and its friends. |
| `docs/`                | Battle rules and the content policy.                                                                                                                                                                                                                                                                                                 |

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

In a game, friends are always their own photos, cut out like stand-up cards, in front of pixel-art
scenes. A friend with no photo is drawn as pixels instead (`apps/web/src/lib/portrait.ts`). The test
game's faces are computer-generated and belong to nobody (`apps/web/public/crew/README.md`). The title
screen has no photos: its little crew is drawn like story mode's people
(`apps/web/src/lib/world/title-crew.ts`).

## How a battle plays

The engine works out a whole turn at once. `apps/web/src/lib/playback.ts` turns its events into steps,
each with a line of text, something for the stage to play, what the bars show by then and how long it
lasts. `Battle.tsx` shows them one at a time; a tap skips ahead. `apps/web/src/lib/stage` draws them:

- `scenes.ts`: the places battles happen.
- `effects.ts`: what each type of move, status and stat change looks like.
- `stage.ts`: how people move, the camera, and the close-ups for signature moves and team-ups. Each frame
  depends only on the step and how far through it is, so skipping can't leave the picture out of step.

With reduced motion switched on, nothing shakes, flashes or spins.

## On a phone

The web app installs to a phone's home screen (`apps/web/src/app/manifest.ts`). A service worker
(`apps/web/public/sw.js`) saves the home screen and an offline page, so the installed app opens with
no signal. The studio and games are never saved. It only runs in a production build, so to try it use
`pnpm --filter @crewquest/web build` and then `start`. The win/loss record lives in the browser's
own storage (`apps/web/src/lib/record.ts`) and is never sent anywhere. After changing the icon's
character, run `node scripts/icons.ts` in `apps/web`.

## Story mode

- **Every story has the same shape**, so every game can be finished and stays fair. You say who you
  are, wake up, get sent to the guide, and pick your first character out of the friends. Then it's five
  towns with a leader to beat in each, the rest of the friends to find in the long grass, a rival, a
  final four and a champion. Claude writes the places, the people and every word.
  `packages/pack-schema/src/story.ts` has the shape and its checks.
- **The friends are the characters.** Everybody else is made up for the story and drawn in pixels from
  a `look`.
- **Drawing people** happens in two places. `apps/web/src/lib/art` draws them big and smooth, like a TV
  cartoon: a thin line, flat colour, one shadow and soft corners. `person.ts` puts them together from `face.ts`,
  `hair.ts` and `hats.ts`. `apps/web/src/lib/world/people.ts` draws the same person as a small pixel
  figure on the map, with shapes lit by `ink.ts` and hair built lock by lock.
- **Designing your character** is `Designer.tsx`, when a story starts and from the You button after that.
  A `Design` (`apps/web/src/lib/art/design.ts`) is a pack's `look` with many more choices, and `wearing`
  fills in whatever a look leaves out. `wardrobe.ts` lists what the designer offers. To add a choice, put
  it in both, then draw it big and small. Choosing she, he or they sets the starting look
  (`apps/web/src/lib/story/you.ts`), and anything you then pick for yourself stays. Keep outfits, badges
  and faces our own, never those of a character from another game or show.
- **The world** is in `apps/web/src/lib/world`: the layouts as text, how they join up, and the painting.
  It's all drawn in code for this game. Claude never makes a map, and `apps/web/test/world.test.ts`
  checks that everywhere can be reached.
- **What happens when** is in `apps/web/src/lib/story/play.ts`. It works everything out from the save.
- **Battles** use battle mode's rules. Levels go from 5 to 50, friends fight as their glow-up from 30,
  and each loss makes the next go easier. The numbers are in `packages/engine/src/story.ts`, and
  `pnpm simulate` plays whole stories starting with every friend.
- **Writing one** (`apps/web/src/lib/make/story.ts`) is a separate go from making the game, with its own
  spending limit. The game stays live meanwhile, and gets its story once every line has been checked.
- **Saves** stay on the phone, one for each game.
- **Battle scenes** are painted in `apps/web/src/lib/stage`. A story battle looks like the spot on the map
  where it starts (`sceneOf` in `play.ts` and `story-places.ts`): long grass, the road, the guide's, a
  leader's hall or the final. Battle mode picks one of `SCENES` at random.

## Studio sign-in

Clerk handles sign-in, using the `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` that
Vercel's Clerk integration sets. Without them, or without `DATABASE_URL`, `/studio` says it isn't
open yet and the player still works. To run the studio locally, use `vercel env pull` in `apps/web`.

Who may sign up is decided in Clerk, not in this code: the Clerk app must stay in **Invite-only**
access mode. Every studio page and server action starts with `requireOrganiser()`
(`apps/web/src/lib/organiser.ts`), and the queries in `packages/db/src/studio.ts` only match the
signed-in organiser's own rows. Clerk never loads on `/play`.

### Invite links

Whoever reviews photos can make links at `/studio/invites` for people to join through, instead of adding
each email in Clerk. `packages/db/src/invites.ts` has the rules.

- **Clerk still keeps the door.** `/join/<link>` takes an email address and has Clerk email it an
  invitation. Asking takes one of the link's places. The invitation is only ever emailed: showing it on
  the page would let anyone sign up as any address, the reviewer's included.
- **People who join this way are guests.** Each gets one game, one story and one file read. A go that
  fails can be tried again, up to 3 goes in all, and photo checks are capped. The database functions that
  start a run enforce this, and deleting a game doesn't earn another.
- **How we know who's a guest.** The invitation puts their place's id in the account's public metadata,
  which only our server can set. `signedInOrganiser()` reads it on their first visit.
- **Switching a link off** keeps out everyone who hasn't joined yet, even with an invitation. People
  who have joined stay.

## Paying for a game

Setting a game up is free. Making it costs €14.99, once, and the friends play for free. Players never
see any of this. `apps/web/src/lib/payments.ts` has the price and the rules.

- **Payment is skipped until Stripe's keys are set.** Until then everyone goes straight to **Make the game**,
  which shows the price crossed out and "Free while we're testing". `STRIPE_SECRET_KEY` switches payment on. A test key
  (`sk_test_`) only works off the live site, so nobody can use a test card to get a real game. A live key
  only works on the live site, and also needs `STRIPE_WEBHOOK_SECRET`. Set each in the matching Vercel
  environment, and never put a live key in Preview.
- **Who pays.** Guests from an invite link don't: they were promised a free game. The reviewer pays with
  test cards, to see what customers see, but not for real. Everyone else pays.
- **Stripe Managed Payments is the seller.** It works out the VAT, sends receipts and answers disputes.
  It has to be switched on in the Stripe dashboard, and Stripe reviews each business before live sales.
- **What a payment buys** is `PAID_GOES` in `packages/db/src/payments.ts`: the game and its story, one more
  go at each, and one file read. The functions that start a run enforce it.
- **How we know it's paid.** Stripe tells `/api/stripe/webhook`, and the game's page asks Stripe itself
  while a checkout is open. The webhook needs these events: `checkout.session.completed`,
  `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`,
  `checkout.session.expired`, `charge.refunded` and `charge.dispute.created`.
- **Refunds** are given in Stripe's dashboard. A full refund or a dispute stops any more goes, but a
  finished game stays up.
- **Not selling what we can't make.** A checkout only opens if the month's spending limit has room for
  that game and story, and for every game already sold and not made.

## Photos

- **The organiser speaks for their friends.** Friends don't approve anything in the app. The organiser
  declares at `/studio/welcome` that everyone is 18 or over and happy to be in the game.
- **Nothing is made early.** `generationBlockers` (`packages/db/src/blockers.ts`) must return an empty
  list before anything is generated. It covers the number of friends and every photo's check.
- **Storage** is a _private_ Vercel Blob store (`apps/web/src/lib/photo-store.ts`). Connecting one to
  the Vercel project sets `BLOB_STORE_ID`. In `next dev` without a store, files go in
  `apps/web/.local-photos`. Photos are only ever served through routes that check who is asking.
- **Checks** use Claude and need `ANTHROPIC_API_KEY`. Claude reports what a photo shows, and `decide`
  in `apps/web/src/lib/photo-check.ts` applies the content policy. If a check can't be done the photo
  stays unchecked and blocks the game. Without the key, uploads are off and friends can still be drawn.
- **Review.** Photos Claude isn't sure about wait at `/studio/review` for the person whose sign-in
  email is `REVIEWER_EMAIL`, or anyone with `is_reviewer` set in the database.

Matching against known child abuse imagery (Thorn Safer or PhotoDNA) isn't built. Add it before
anyone outside the invite list can upload. An invite link can be passed on, so until then only send
them to people you know, with few places.

## Reading a Word file or a WhatsApp chat

- **The file never leaves the organiser's device.** `apps/web/src/lib/context` opens it in the browser:
  `zip.ts` finds the right part of the file, `word.ts` and `chat.ts` get the words out, and `clean.ts`
  takes out phone numbers, emails, postcodes and links. From a chat, only messages from people the
  organiser says are in the game are sent, by number instead of name. A long chat is cut to pieces from
  start to finish (`CONTEXT_MAX`).
- **Claude fills in the answers** the organiser could have typed (`apps/web/src/lib/make/read.ts`). They
  wait as a draft, which holds up making the game, until the organiser has saved or thrown them away.
- **The words aren't saved either.** They're only in the run's memory, so if it fails the file has to be
  added again. Never log them or store them with a step. Anthropic can keep what Claude reads for up to
  30 days, and the studio says so.
- One go can spend at most $2 (`READ_LIMIT_USD`), and counts towards the month.

## Making a game

`makeGameAction` locks the game and answers at once, and `makeGame` (`apps/web/src/lib/make/run.ts`)
carries on in the background. Claude never writes a pack directly:

1. **Looks** (`looks.ts`): one call a friend picks their best photo, says where the head is, and gives a
   `look` for the drawn character and a few notes on clothes and setting. Names aren't sent with photos.
2. **Cutting out** (`sprites.ts`, `cutout.ts`): a small open model on our own server
   (`apps/web/models`) takes the background off that photo. The person isn't redrawn.
3. **Writing** (`write.ts`): one call writes names, bios, moves and combos, and picks from fixed
   lists. `assemble.ts` turns those picks into ids and numbers.
4. **Checking** (`check-lines.ts`): every line is checked against the content policy and the off-limits
   lists. A failing line is rewritten up to 3 times, then swapped for a plain one.
5. **Balance** (`tunePack` in the engine): stats, signature power and, if needed, library moves are
   adjusted until the balance gate passes.

If any step fails nothing is published, and trying again reuses the looks and writing already paid for.
Taking a finished game offline (`reopenGame`) is the way to change it or remove someone from it, and
deletes its cut-out photos. While a game is live, anyone with its link can see them.

**The cost guard** (`cost.ts`, `packages/db/src/generation.ts`):

- One go can spend at most $3 (`RUN_LIMIT_USD`). Each call first holds the most it could cost, and
  isn't made if that could pass the limit.
- All games together can spend $20 a calendar month. Set `GENERATION_MONTHLY_LIMIT_USD` to change it.
  A go only starts if the month has room for its full $3.
- `generation_runs` keeps each go's cost, even after its game is deleted. Photo checks aren't counted.
- Organisers never see what Claude costs. The owner sees it in God Mode.
- Prices are written in `cost.ts`. Update them if the model changes.

## God Mode

`/studio/god` lists everyone's games, who made each one and what it cost, counting every go, failed ones
included. Deleted games stay on it by cost alone, because their names are gone. Only the person whose
sign-in email is `REVIEWER_EMAIL` can open it (`requireOwner()`); for anyone else, other reviewers
included, the page doesn't exist. Its queries are in `packages/db/src/owner.ts` and leave out the
friends' names, photos and answers.

## Ground rules

- **No real people's data in this repo.** Fixtures are invented. Never commit photos, chat exports
  or context documents from real users, even for testing.
- **Stay clearly our own thing.** No "-mon" names, no "dex", no capture item, gyms or badges. The
  name checks in `packages/pack-schema/src/names.ts` enforce this on every pack.
- **No real public figures or brands** in templates, fixtures or generated packs.
- See `docs/content-policy.md` for what uploads and games may contain.
