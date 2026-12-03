# ADR-0005: Services are keyed per NPC, typed by an open vocabulary, and describe — never implement

- **Status:** Accepted
- **Decided:** 2026-12-03
- **Date:** 2026-12-03
- **Deciders:** Project owner (@msmith-game-dev)

## Context

Arcanus services (living_village.md §4): merchant, wand crafting, spell study, spell crafting,
alchemy, storage, village management, the well. Each is reachable by talking to the NPC or at a
station in their building; some are tied to content (the Forge crafts every wand recipe). Today they
are `NPCUtility` flags. Dialogue's `open` effect needs something to point at.

## Decision

- An NPC has **`services`**, a map keyed by service id (kind `npc-service`, id-path `npc/service`):
  `type` (open kebab-case vocabulary; recommended `merchant`, `crafting`, `study`, `alchemy`,
  `storage`, `village-management`, `refill`; vendor types `x-…`), optional `name`, `description`,
  `station` (a `place` where it also works without the NPC), and `provides` — open-slot references to
  what the service offers (`recipe:fire-wand`, `item:health-potion`).
- The format **describes**: opening a service, prices, stock rotation, who may use it are the game's.
- A dialogue opens one with `{ "open": "npc-service:zone1penny/shop" }`, which OpenDialogSpec carries
  as an unchecked family reference until a tool reads this specification's exports.

## Alternatives considered

- **A closed service enum.** Rejected: the next game's services differ.
- **Services as a document-level map shared by NPCs.** Rejected for 0.1: every Arcanus service
  belongs to one NPC; sharing can be added as references later.

## Consequences

- Positive: `NPCUtility` maps 1:1; dialogue service buttons become references.
- Negative: an open `type` means typos are not caught; `provides` is unchecked across specs.

## Review notes

Accepted 2026-12-03 without a line-by-line review. The six founding records were posted to the
project owner together (Guild Hall question `b9cc8b8d`) with acceptance as the stated fallback, on the
owner's standing instruction: approve founding decisions, ask for changes after. A requested change is
a superseding record, not an edit here.
