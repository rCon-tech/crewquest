# CrewQuest: notes for Claude

- Read `README.md` and `docs/battle-rules.md` first.
- Never add real people's photos, chats or documents to this repo, and never copy anything from
  the old private project it grew out of beyond generic engine code.
- Packs are data. Never make the engine or player execute anything from a pack.
- Names must pass `nameProblems` in `packages/pack-schema/src/names.ts`. No "-mon" suffix, no
  "dex", no franchise terms.
- After changing battle rules or numbers, run `pnpm simulate` and keep the balance gate green.
- Keep `pnpm test`, `pnpm typecheck` and `pnpm format:check` passing.
