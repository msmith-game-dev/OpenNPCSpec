# Milestones

## Decide what an NPC document is — COMPLETED 2026-12-03

> Founding ADRs before any schema: conventions, references, scope, places, services, schedules.

### Acceptance Criteria

- [x] Each founding ADR accepted, each stating whether it adopts or diverges from the family conventions
- [x] Cross-specification references deferred to OpenGameSpec ADR-0004, kinds named

### Tasks

- [x] Draft the ADRs as `Proposed`
- [x] Review them, record the outcome — accepted unchanged (Guild Hall question `b9cc8b8d`, fallback accept)

---

## The 0.1-draft schema, toolchain and Unity generator — COMPLETED 2026-12-03

> Driven by Arcanus Legends' NPCs (`docs/game_design/living_village.md` §4, §5, §7.3–7.5).

### Acceptance Criteria

- [x] `opennpc-0.1-draft.schema.json`, exports declaration, `SPECIFICATION.md`, corpus
- [x] `@opennpc/core`, `@opennpc/cli` (validate, generate, `--closed`)
- [x] Unity generator: `NpcCatalog`, `NpcPlaces`, `ScheduleRules`; goldens; dotnet harness
- [x] `examples/arcanus-legends.json`: every Arcanus NPC with services, homes, schedules
- [x] Compiled inside Arcanus Legends' Unity compilation, recorded here
- [x] OpenGameSpec registry entry `opennpc` with its kinds

### Tasks

- [x] Schema, exports, prose, corpus, example
- [x] Core
- [x] CLI
- [x] Unity generator
- [x] Registry

### Notes

- **Commits:** scaffold `70fa2d5`, ADRs `f0480b5` / `368f549`, schema `70ce828`, core `b17f56e`,
  generators `ca54a00`, CLI `2a66d7f`. All packages `0.1.0-draft.0`, spec `0.1-draft`.
- **Tests:** `pnpm run check` — schema meta, corpus under Ajv (31 cases + the example), purity, legal,
  types, 314 tests. `OPENNPC_DOTNET` adds 2: the harness compiles at C# 9 with warnings as errors and
  passes (catalogue, lookups, references, BlockAt at every boundary, wrapping and negative hours,
  next change, interruptibility, zero bytes allocated over 10,000 lookups); every valid corpus case and
  the example compile side by side. Five deliberate ScheduleRules mutations each fail the harness.
- **Example:** Arcanus's ten village NPCs (eight current, Shelby dropped, plus Hesk and Ysolde) with the
  living_village.md §4 services and §5.1 schedules, 20 places through Arcanus anchors; 33 references
  to OpenDialogSpec / OpenItemSpec kinds, unchecked in an open run.

#### Unity compile record

**2026-12-03 — Unity 7000.0.0a10, Windows 11, Arcanus Legends `master`.** The output of
`opennpc generate unity examples/arcanus-legends.json --namespace Arcanus.Npc.Generated` (14 files),
plus a probe using `ScheduleRules` with Arcanus's `TimeOfDayManager` and `NPCDB`, was added to the
`Arcanus.Gameplay` compilation and compiled with the editor's own compiler invocation — the Bee
response file for that assembly: same `csc.dll` (DotNetSdk 10.0.303 Roslyn), same 356 references,
analyzers and source generators, `-langversion:9.0`, output redirected to a scratch folder.
**Result: exit 0, no errors, no warnings from generated or probe code** (the 144 warnings are
Arcanus's own). Outside the editor process: proves compilation, not runtime behaviour in Unity.
