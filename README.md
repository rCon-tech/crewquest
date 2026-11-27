# CrewQuest

A party game made from your friend group. An organiser uploads their friends (with each friend's
consent), and CrewQuest generates a game where the friends are the cast: a story mode and a
battle mode against the CPU.

The generator writes each game as **data**, a content pack checked against a schema. Nothing it
writes is ever run as code, and one shared runtime plays every pack.

## Layout

| Path                         | What it is                                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/pack-schema`       | The content pack: zod schema, name rules, the shared move library, type chart, and a fixture pack of 8 invented friends.                   |
| `packages/engine`            | The battle engine (pure and seeded), the CPU, the simulator and the balance gate. Takes a `Ruleset` built from a pack; imports no content. |
| `apps/web` (phase 1)         | Studio and player, Next.js.                                                                                                                |
| `services/sprites` (phase 1) | Sprite service, Python on Cloud Run.                                                                                                       |
| `docs/`                      | Battle rules and the content policy.                                                                                                       |

## Commands

```sh
pnpm install
pnpm test        # unit tests in every package
pnpm typecheck
pnpm simulate    # thousands of CPU battles on the fixture pack; fails if the balance gate fails
```

## Ground rules

- **No real people's data in this repo.** Fixtures are invented. Never commit photos, chat exports
  or context documents from real users, even for testing.
- **Stay clearly our own thing.** No "-mon" names, no "dex", no capture item, gyms or badges. The
  name checks in `packages/pack-schema/src/names.ts` enforce this on every pack.
- **No real public figures or brands** in templates, fixtures or generated packs.
- See `docs/content-policy.md` for what uploads and games may contain.
