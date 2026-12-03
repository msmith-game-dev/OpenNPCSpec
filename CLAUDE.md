# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm install
pnpm run check         # everything CI runs: schema meta, corpus (Ajv), purity, legal, types, tests
pnpm test              # builds, then vitest — unit, conformance, goldens, CLI
OPENNPC_UPDATE_GOLDEN=1 pnpm test                 # after a deliberate template change; review the diff
OPENNPC_DOTNET=<path to dotnet> pnpm test         # also compile emitted C# (C# 9) and run the harness
```

Node 22+ required (local development has run on 20.12, which warns). Unity editors ship a usable SDK:
`D:/Unity/Editor/7000.0.0a10/Editor/Data/DotNetSdk/dotnet.exe`.

## What this repository is

**OpenNPCSpec** — a format for game NPCs (identity, services, places, daily schedules), and the
toolchain that validates and generates code from it. Built like `../OpenDialogSpec` and
`../OpenQuestSpec` (ADR-0001). Architecture: `ARCHITECTURE.md`. Decisions: `docs/adr/`.
**Local repository only** — no remote until the project owner approves a public one.

## Rules worth knowing before changing anything

1. **The schema is normative; the prose describes it.** Change `SPECIFICATION.md` in the same commit.
2. **The which-block-applies rule in `SPECIFICATION.md` is normative.** `ScheduleRules.cs.hbs`
   implements it and the dotnet harness checks it. Change all three together.
3. **`core` is pure.** No fs/process/console; invalid input yields diagnostics, never exceptions.
4. **The corpus is published.** Adding a case is an announced change. It records `expect`, `layer`,
   `rule` — never diagnostic codes.
5. **Diagnostic codes are permanent** (`core/src/diagnostic.ts`).
6. **Templates render, they do not decide.** Every literal is built in `view-model.ts`.
7. **References follow OpenGameSpec ADR-0004** (ADR-0002). Own kinds: `npc`, `npc-service`,
   `place`. Foreign kinds (`speaker:`, `dialog:`, `recipe:`) are unchecked unless `--closed`.

## Family obligations

A version change here is not finished until `../OpenGameSpec/docs/specs.json` (status, version,
kinds) and `docs/opennpc/README.md` are updated in one commit there. Commit with DCO sign-off
(`git commit -s`). Arcanus Legends consumes this via a pinned CLI (its milestone *NPCs & Dialog from
the Specs*); keep spec changes driven by real Arcanus needs and say so in commits.

## Traps

- Test files are not type-checked (excluded from `tsc`).
- A response file or template without a trailing newline concatenates with what follows.
- Golden files prove output did not change, not that it works — run the dotnet harness after touching
  a Unity template.
