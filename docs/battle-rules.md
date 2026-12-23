# Battle rules

Written to be clearly distinct from other monster-battle games: different stats, a shared energy
pool instead of per-move uses, no random damage roll and no critical hits. All numbers live in
`packages/engine/src/engine.ts` and `packages/pack-schema/src/rules.ts`.

## Teams

Up to 3 a side, one out at a time. Battle mode: pick 3 from the cast and fight a CPU team.

## Stats

Four, with base stats adding up to 320 (each 40 to 120):

| Stat       | Does                    | At level 50   |
| ---------- | ----------------------- | ------------- |
| Stamina    | Health                  | 2 × base + 40 |
| Banter     | How hard its moves hit  | base + 20     |
| Composure  | How well it takes a hit | base + 20     |
| Initiative | Who goes first          | base + 20     |

Moves can raise or lower Banter, Composure and Initiative by stages, from −3 to +3 (±50% a
stage). Stages reset when it switches out.

## Energy

Each side shares one pool. It starts at 2, gains 2 at the end of every turn, and holds at most 6.
Every move has a cost from 0 to 4; every creature has at least one free move. Resting skips the
turn for 1 extra energy and is always allowed.

## Damage

`power × 0.6 × Banter ÷ Composure × same-type bonus (1.25) × type (4, 2, 1, ½ or ¼) × hot streak`

There is no random roll. The attack menu gives no numbers: it says whether a move's type is Super
effective, Normal or Not effective against whoever is out.

## Hot streaks

No critical hits. A creature that lands damage on consecutive turns builds a visible streak:
+10% damage a step, up to +30%. It ends when the creature switches out, misses a turn of
landing damage, or takes a super-effective hit.

## Order

Switching and resting go first, then move priority (−1, 0 or +1), then Initiative. On an exact
tie, the side shown as "first on a tie" acts first, and the tie-break passes to the other side.

## Statuses

| Status    | Effect                                            | Lasts          |
| --------- | ------------------------------------------------- | -------------- |
| Flustered | Initiative halved; every move costs 1 more energy | 3 turns        |
| Hangry    | Banter +25%, but loses 1/12 of Stamina each turn  | 3 turns        |
| Asleep    | Misses its turns                                  | 2 of its turns |

One status at a time. Statuses stay through switching.

## Group combos

A pack can name up to 6 pairs of friends with chemistry. Once a battle, if one is out and the other
is on the bench and standing, they can team up for the combo move: the two friends' Banter is
averaged, and the same-type bonus applies if either has the combo's type.

## Types

Nine personality types: Smarts, Muscle, Chaos, Chill, Charm, Hype, Swagger, Grind and Flair. Each
is strong against 3, resisted by 3, weak to 3 and resists 3 (`packages/pack-schema/src/types.ts`).

## Story mode

The same rules, with levels. Everyone starts at 5 and goes up after every win, most of the way to the
next leader and never past them: 12 for the first, 42 for the last, then 45 to 50 for the final. The
engine plays a story's levels in the upper half of its own range, so an early battle still lasts a few
turns. From level 30 a friend fights as their glow-up, 4% stronger.

The other side is a little below what its level says, or nearer to it when they're outnumbered. Every
loss takes 9% off them until you win. They know only attacks, so that the same friend on both sides
can't heal for ever. The numbers are in `packages/engine/src/story.ts`.

## Balance gate

`balanceReport` plays thousands of random 3v3 CPU battles from a cast. A cast passes when no type
wins more than 60% of the battles it appears in on one side only, and every friend wins 35% to 65%.
The generator must pass this before publishing a game; `pnpm simulate` runs it on the fixture.
`tunePack` gets a newly written cast there by moving points between Initiative and the other stats,
changing signature power, and swapping a library move when that isn't enough.
