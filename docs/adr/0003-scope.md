# ADR-0003: Scope — who an NPC is, what they offer, where they live, when they are where; not how they behave

- **Status:** Proposed
- **Date:** 2026-12-03
- **Deciders:** Project owner (@msmith-game-dev)
- **Driven by:** living_village.md §4 (services NPC → building → station), §5 (schedules), §7.4

## Context

"NPC" invites everything: stats, AI, animation, barks, relationships, combat. Arcanus needs four
things as data: identity (name, title, the speaker that voices them), services, a home building and
named places, and a daily schedule. A format that tries to describe behaviour becomes a game engine.

## Decision

**In:** identity (`name`, `title`, `description`, references to speaker / default dialog / home);
**services** (ADR-0005); **places** as opaque ids (ADR-0004); **schedules** (ADR-0006).

**Out:** behaviour and AI (pathing, steering, animation, how "wander" picks points, whether talking
pauses a route — the schedule only says a block is *interruptible*), combat stats, inventory and shop
stock (OpenItemSpec), what an NPC says (OpenDialogSpec), coordinates and scene data, arrival/unlock
rules (game-specific; `x-` fields).

## Alternatives considered

- **Include behaviour trees / state machines.** Rejected: engine-specific, and the opposite of
  "describes, does not run".
- **Identity only, schedules in game data.** Rejected: schedules are the content Arcanus designers
  edit most, and a generated `ScheduleRules` removes a hand-kept mirror.

## Consequences

- Positive: a small format that ships; every Arcanus need in §4–§5 is covered.
- Negative: games with richer NPCs will reach for `x-` quickly; unlock rules stay per game.
