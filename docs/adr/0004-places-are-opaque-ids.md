# ADR-0004: Places are opaque ids the game resolves; a home is a reference, not a place

- **Status:** Accepted
- **Decided:** 2026-12-03
- **Date:** 2026-12-03
- **Deciders:** Project owner (@msmith-game-dev)

## Context

Arcanus resolves where an NPC stands through named anchors on building prefabs (`home-door`,
`station`, `social/pool`, living_village.md §5.1), and buildings appear at runtime when the player
places a rune — positions are not known when content is written. A home is a building the player may
not have built yet (rescued NPCs wait at the Mayor's house).

## Decision

- **`places`** is a document-level map keyed by place id (kind `place`): `name`, `description`,
  optional `anchor` — an open-slot reference the game resolves to a position
  (`x-arcanus-anchor:merchant-house/station`). **No coordinates, ever.**
- An NPC's **`home`** is an open-slot reference to the building it lives in
  (`x-arcanus-building:merchant-house`) — vendor kind, because no family specification owns buildings.
- A schedule's **`fallback`** place is where the NPC goes when the game cannot resolve a block's
  place (Arcanus: the Mayor's house while the NPC's building is unbuilt). When to fall back is the
  game's call.

## Alternatives considered

- **Coordinates / scene paths.** Rejected: engine- and scene-specific, and Arcanus's buildings move.
- **Places nested under buildings.** Rejected: buildings have no family kind; a flat place map is
  referenceable (`place:`) and lets two NPCs share a spot (the pool).

## Consequences

- Positive: documents survive scene edits and runtime placement; places are checkable ids.
- Negative: nothing checks that the game can actually resolve an anchor — an Arcanus test must.

## Review notes

Accepted 2026-12-03 without a line-by-line review. The six founding records were posted to the
project owner together (Guild Hall question `b9cc8b8d`) with acceptance as the stated fallback, on the
owner's standing instruction: approve founding decisions, ask for changes after. A requested change is
a superseding record, not an edit here.
