# Architecture

> Last updated: 2026-12-03

OpenNPCSpec is two products in one repository, built like OpenDialogSpec and OpenItemSpec, which
follow OpenQuestSpec rule for rule (ADR-0001): the specification (a normative JSON Schema and an
exports declaration) and the toolchain (pure validator, CLI, template-based generators).

## Build status

| Package | Status | What is there |
|---|---|---|
| `packages/schema` | **Shipped** 2026-12-03 | `opennpc-0.1-draft.schema.json`, `opennpc-0.1-draft.exports.json`, `SPECIFICATION.md`, 31-case corpus |
| `packages/core` | **Shipped** 2026-12-03 | Parse, validate a catalogue (SEM-1 to SEM-4, open/closed runs), normalize. Pure |
| `packages/generators` | **Shipped** 2026-12-03 | Unity: `NpcCatalog`, `NpcPlaces`, typed ids, pure `ScheduleRules`. Goldens, opt-in dotnet harness |
| `packages/cli` | **Shipped** 2026-12-03 | `opennpc validate` (text/json, `--closed`), `opennpc generate unity` |

**Local repository.** No public remote until the project owner approves one. OpenGameSpec's registry
lists it (committed there) with this caveat.

## Place in the family

Authoritative for every rule about NPC documents; the umbrella describes it in
`docs/opennpc/README.md` and `docs/specs.json` — a release here is not finished until both are
updated in one commit there. References follow OpenGameSpec ADR-0004 (ADR-0002): kinds `npc`,
`npc-service` (`npc/service`), `place`. NPCs point outward at OpenDialogSpec (`speaker:`,
`dialog:`), OpenItemSpec (`recipe:`, `item:` in `provides`) and Arcanus vendor kinds (homes, anchors).

## Folder structure

```
packages/schema/      normative schema + exports + SPECIFICATION.md + corpus/   (zero dependencies)
packages/core/        parse -> schema -> semantic (catalogue) -> normalize       (pure)
packages/generators/  NpcDocument -> engine code; templates/unity/*.hbs, src/unity/, golden/, test/dotnet/
packages/cli/         argv, files, output, exit codes                            (the only fs/process user)
scripts/              corpus (Ajv), schema meta, purity, legal files
examples/             arcanus-legends.json (Arcanus's village NPCs) + generated/unity/
docs/adr/             six accepted founding records
```

`cli → generators → core → schema`; nothing imports to its left.

## Rules

Same layer rules as the family (ADR-0001): the schema is normative and the prose describes it; `core`
is pure and returns diagnostics (`ONS0001`–`ONS0012`, permanent, class in `layer`); generators return
files and never interpret `x-`; templates render and the view model decides. Determinism: maps sorted
by id, **schedule blocks sorted by hour** in `core`, `provides` in authored order, canonical JSON for
`x-`, `\n` endings, files sorted by path.

## Emitted code (Unity)

Only the C# base library, C# 9. Data plus one pure rule: `ScheduleRules.BlockAt` implements the
normative which-block-applies rule (SPECIFICATION.md, *Schedules*), reads no clock, holds no state,
allocates nothing. Moving NPCs, pausing on talk, hiding indoors and using `Fallback` are the game's.
Conventions: `packages/generators/README.md`.

## Testing

`pnpm run check` runs everything CI runs. `OPENNPC_DOTNET=<dotnet> pnpm test` compiles emitted C# at
C# 9 with warnings as errors and runs `test/dotnet/Harness.cs`. Compilation inside Arcanus Legends is
recorded in `MILESTONES.md`.

## Decision records

| ADR | Decision |
|---|---|
| [0001](docs/adr/0001-adopt-family-conventions.md) | Adopt the family conventions; prefix `ONS` |
| [0002](docs/adr/0002-adopt-family-references.md) | References per OpenGameSpec ADR-0004; kinds `npc`, `npc-service`, `place` |
| [0003](docs/adr/0003-scope.md) | Identity, services, places, schedules — not behaviour |
| [0004](docs/adr/0004-places-are-opaque-ids.md) | Places are opaque ids; homes are references |
| [0005](docs/adr/0005-services.md) | Services keyed per NPC, open type vocabulary |
| [0006](docs/adr/0006-schedules.md) | Start-hour blocks wrapping past midnight; pure generated rule |

All six Accepted 2026-12-03.
