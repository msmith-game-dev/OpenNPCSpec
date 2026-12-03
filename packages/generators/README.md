# @opennpc/generators

Turns a validated OpenNPCSpec document into engine source code. Generators return
`{ path, contents }[]` and never write files — the CLI does.

```bash
opennpc generate unity npcs/main.json --out Assets/Npcs/Generated --namespace MyGame.Npcs
```

## Targets

### `unity`

Self-contained C#: no runtime package, **no `UnityEngine`** — only the C# base library, C# 9
(Unity 2021.2+).

| File | What it holds |
|---|---|
| `Npcs/<Id>Npc.cs` | One static class per NPC: `Id`, a `<Id>Service` constant per service, and `Data` |
| `NpcPlaces.cs` | A `<Id>Place` constant per place, `All`, `Find` |
| `NpcCatalog.cs` | `All` NPCs (sorted by id), `Find`, `FindPlace`, `Places`, document info, `x-` extensions, versions |
| `NpcData.cs` | `NpcData`, `ServiceData`, `ScheduleData`, `ScheduleBlockData`, `PlaceData`, `EntityRef`, `NpcExtension`, `NpcActivity` |
| `ScheduleRules.cs` | `BlockAt(npc or schedule, hour)`, `HoursUntilNextChange`, `IsInterruptible`, `Normalize` |

**Names.** `zone1penny` → `Zone1pennyNpc`; service `shop` → `Zone1pennyNpc.ShopService`; place
`merchant-counter` → `NpcPlaces.MerchantCounterPlace`. Injective; suffixes keep families apart.

```csharp
var block = ScheduleRules.BlockAt(Zone1pennyNpc.Data, clock.Hour);   // pure, allocates nothing
MoveTo(npc, block.Place, block.Activity);                             // the game resolves places
wakeIn = ScheduleRules.HoursUntilNextChange(Zone1pennyNpc.Data.Schedule, clock.Hour);
if (ScheduleRules.IsInterruptible(Zone1pennyNpc.Data, clock.Hour)) PauseForTalk(npc);
```

**Rules:** schedules are pure data plus a pure rule — no clock, no `Update`, no state, nothing saved.
Pathing, pausing, hiding indoors and falling back to `Schedule.Fallback` when a place cannot be
resolved are the game's. References (`Speaker`, `Dialog`, `Home`, `Provides`, place `Anchor`) are
`EntityRef(kind, id)` data (OpenGameSpec ADR-0004 §6). `EntityRef` is emitted in this target's
namespace; a game that also generates OpenDialogSpec or OpenItemSpec code should give each its own
namespace.

## Tests

```bash
pnpm test                                    # unit, golden files, determinism, CLI
OPENNPC_UPDATE_GOLDEN=1 pnpm test            # rewrite golden files after a deliberate change
OPENNPC_DOTNET=/path/to/dotnet pnpm test     # compile emitted C# at C# 9 and run test/dotnet/Harness.cs
```
