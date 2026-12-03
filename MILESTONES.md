# Milestones

## Decide what an NPC document is

> Founding ADRs before any schema: conventions, references, scope, places, services, schedules.

### Acceptance Criteria

- [ ] Each founding ADR accepted, each stating whether it adopts or diverges from the family conventions
- [ ] Cross-specification references deferred to OpenGameSpec ADR-0004, kinds named

### Tasks

- [ ] Draft the ADRs as `Proposed`
- [ ] Review them, record the outcome

---

## The 0.1-draft schema, toolchain and Unity generator

> Driven by Arcanus Legends' NPCs (`docs/game_design/living_village.md` §4, §5, §7.3–7.5).

### Acceptance Criteria

- [ ] `opennpc-0.1-draft.schema.json`, exports declaration, `SPECIFICATION.md`, corpus
- [ ] `@opennpc/core`, `@opennpc/cli` (validate, generate, `--closed`)
- [ ] Unity generator: `NpcCatalog`, `NpcPlaces`, `ScheduleRules`; goldens; dotnet harness
- [ ] `examples/arcanus-legends.json`: every Arcanus NPC with services, homes, schedules
- [ ] Compiled inside Arcanus Legends' Unity compilation, recorded here
- [ ] OpenGameSpec registry entry `opennpc` with its kinds

### Tasks

- [ ] Schema, exports, prose, corpus, example
- [ ] Core
- [ ] CLI
- [ ] Unity generator
- [ ] Registry
