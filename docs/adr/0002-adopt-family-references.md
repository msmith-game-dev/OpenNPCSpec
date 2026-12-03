# ADR-0002: Cross-specification references — defer to OpenGameSpec ADR-0004; kinds npc, npc-service, place

- **Status:** Accepted
- **Decided:** 2026-12-03
- **Date:** 2026-12-03
- **Deciders:** Project owner (@msmith-game-dev)

## Context

OpenGameSpec ADR-0004 (Accepted) defines kinds, bare ids in typed slots, qualified `kind:id-path` in
open slots, identity per kind across a catalogue, an exports declaration, open/closed validation and
generated references as kind + id data. An NPC is what other documents point at (a dialogue speaker
voices one; a quest's `talk` objective targets one), and NPCs point outward: at the speaker that
voices them (OpenDialogSpec `speaker`), their default dialog (`dialog`), the recipes a service crafts
(OpenItemSpec `recipe`), their home building (Arcanus only).

## Decision

- **Kinds defined here:** `npc`, `npc-service` (id-path `npc-id/service-id`), `place`.
- **Typed slots (bare ids):** a schedule block's `place`, a schedule's `fallback`, a service's
  `station` — all name a `place`.
- **Open slots (family grammar):** an NPC's `speaker`, `dialog`, `home`; a service's `provides` list.
  Unqualified = opaque host data; `x-<vendor>-<kind>:` never resolved (`x-arcanus-building:merchant-house`);
  kinds defined here are resolved (SEM); other family kinds (`speaker:`, `dialog:`, `recipe:`) are
  unchecked, errors only with `--closed`.
- **Catalogue, exports declaration, generated `EntityRef(kind, id)`** exactly as OpenDialogSpec
  ADR-0002.

## Alternatives considered

- **Reuse OpenDialogSpec's `speaker` as the NPC kind.** Rejected: a speaker is a voice in a dialogue
  (narrators, signs, the player); an NPC lives in the world. The NPC points at its speaker, not the
  other way round, so dialogue keeps working without an NPC document.
- **Places as coordinates.** See ADR-0004.

## Consequences

- Positive: Arcanus's NPC↔dialog↔item links all have a form; `talk` objectives can target `npc:`.
- Negative: references to other specifications stay unchecked until a tool reads their exports.

## Review notes

Accepted 2026-12-03 without a line-by-line review. The six founding records were posted to the
project owner together (Guild Hall question `b9cc8b8d`) with acceptance as the stated fallback, on the
owner's standing instruction: approve founding decisions, ask for changes after. A requested change is
a superseding record, not an edit here.
