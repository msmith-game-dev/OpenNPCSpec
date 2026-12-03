# ADR-0006: A schedule is a list of blocks by start hour, wrapping past midnight; the generated rule is pure

- **Status:** Accepted
- **Decided:** 2026-12-03
- **Date:** 2026-12-03
- **Deciders:** Project owner (@msmith-game-dev)

## Context

living_village.md §5.1: blocks `{ fromHour, activity, anchor }`, 4–6 per NPC, e.g. Penny 06 Home →
08 Work → 12 Social → 13 Work → 18 Wander → 21 Home → 23 Sleep. The runtime (server scheduler,
pausing on talk, NavMesh) is the game's. What two engines must agree on is which block applies at a
given hour.

## Decision

- **`schedule`**: `blocks` (at least one), each `{ from, activity, place, interruptible?, description? }`,
  plus an optional `fallback` place.
- **`from`** is an hour `0 ≤ from < 24` (fractions allowed). A block lasts until the next block's
  `from` in hour order, and the last wraps past midnight to the first. One block = all day. Two
  blocks may not start at the same hour (SEM). Array order is irrelevant; hour order decides.
- **`activity`** is a closed vocabulary — `home`, `work`, `meeting`, `wander`, `sleep` — plus vendor
  `x-…` values. Meanings: `home`/`sleep` indoors (sleep: not to be woken), `work` at the place
  (usually a service station), `meeting` at a shared place with others, `wander` around the place.
- **`interruptible`** (default `true`): whether the player may stop the NPC for a conversation during
  the block. How the game pauses is the game's.
- Generated code exposes a **pure** `ScheduleRules.BlockAt(npc, hour)` and the hour of the next
  change; it reads no clock.

## Alternatives considered

- **`"HH:MM"` strings** (living_village.md §7.4 wording). Rejected: OpenDialogSpec's `hour` is a
  number; one representation across the family. 6.5 is 06:30.
- **Day-of-week schedules.** Deferred: Arcanus has no calendar. A later draft can add `days`.
- **Explicit `to` per block.** Rejected: gaps and overlaps then need rules; start-only blocks cover
  the day by construction.

## Consequences

- Positive: every hour has exactly one block; the rule is trivial to test and identical everywhere.
- Negative: no weekly variation; `meeting` partners are implied by sharing a place, not modelled.

## Review notes

Accepted 2026-12-03 without a line-by-line review. The six founding records were posted to the
project owner together (Guild Hall question `b9cc8b8d`) with acceptance as the stated fallback, on the
owner's standing instruction: approve founding decisions, ask for changes after. A requested change is
a superseding record, not an edit here.
