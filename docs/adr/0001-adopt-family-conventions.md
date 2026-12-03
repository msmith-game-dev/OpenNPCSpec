# ADR-0001: Adopt the family's format and toolchain conventions, as OpenDialogSpec and OpenItemSpec did

- **Status:** Accepted
- **Decided:** 2026-12-03
- **Date:** 2026-12-03
- **Deciders:** Project owner (@msmith-game-dev)
- **Driven by:** Arcanus Legends' living village (`docs/game_design/living_village.md` §4, §5, §7.3–7.5):
  NPC services, homes and daily schedules authored as data and generated, like its quests and dialogue

## Context

OpenGameSpec lists six observed conventions (JSON + normative schema, `N.M-draft`, self-certified
corpus, `x-` extensions, Apache 2.0, DCO). OpenItemSpec and OpenDialogSpec adopted them, and
OpenQuestSpec's toolchain shape, each in its own ADR-0001. This is the fourth specification, created
for Arcanus Legends' NPCs (living_village.md §7.3, option (a), the Patron's fallback answer to
question `df28ab69`). The repository is **local only** until the owner approves a public one.

## Decision

OpenNPCSpec adopts, as its own decisions, the same rows as OpenDialogSpec ADR-0001: TypeScript/Node
toolchain; JSON with a normative JSON Schema 2020-12; logic-less Handlebars with a typed view model;
`schema → core → generators → cli`; `N.M-draft` with unknown fields rejected; pure `core`;
self-contained Unity output; Apache 2.0; `x-` extensions carried and never interpreted; id-keyed maps;
a self-certified corpus recording `expect` / `layer` / `rule`; DCO; flat permanent diagnostic codes,
prefix **`ONS`**. The unconstrained `params` object is not adopted: NPC data has a known shape, and
its open parts are open values (service types, activity extensions).

## Alternatives considered

- **No specification: Arcanus-only JSON** (living_village.md §7.3 option (c)). Rejected by the
  fallback the owner accepted; still the honest minimum if the owner later declines a public repo —
  the document shape here would survive as Arcanus data.
- **Fold NPCs into OpenDialogSpec** (option (b)). Rejected: a dialog tool would have to understand
  schedules, and the two version on different clocks (OpenGameSpec ADR-0001).

## Consequences

- Positive: a fourth adopter of the conventions; Arcanus consumes NPCs exactly as quests and dialogue.
- Negative: a fourth copy of the parsing / CLI / emitted-file plumbing; the `ONS` code space is
  permanent from the first release; a local-only repository cannot be referenced by URL until public.

## Review notes

Accepted 2026-12-03 without a line-by-line review. The six founding records were posted to the
project owner together (Guild Hall question `b9cc8b8d`) with acceptance as the stated fallback, on the
owner's standing instruction: approve founding decisions, ask for changes after. A requested change is
a superseding record, not an edit here.
