# OpenNPCSpec

A specification for describing game NPCs — who they are, the services they offer, where they live,
and where they are at each hour — and a code generator that turns an NPC document into engine source.

Part of [OpenGameSpec](https://opengamespec.com). The model is OpenAPI: a versioned format with a
**normative JSON Schema**, so anyone can validate an NPC document without installing this project's
tooling.

> **Local repository.** Created 2026-12-03 for Arcanus Legends' living village. It has no public
> remote until the project owner approves one.

> ⚠ **`0.1-draft` — no compatibility between drafts.** Semantic versioning begins at 1.0.

## What it looks like

```json
{
  "opennpc": "0.1-draft",
  "info": { "title": "Riverwood NPCs" },
  "places": { "counter": { "anchor": "x-arcanus-anchor:merchant-house/station" }, "pool": {}, "house": {} },
  "npcs": {
    "penny": {
      "name": "Penny", "title": "Merchant",
      "speaker": "speaker:penny", "home": "x-arcanus-building:merchant-house",
      "services": { "shop": { "type": "merchant", "station": "counter", "provides": ["item:health-potion"] } },
      "schedule": {
        "fallback": "house",
        "blocks": [
          { "from": 8,  "activity": "work",    "place": "counter" },
          { "from": 12, "activity": "meeting", "place": "pool" },
          { "from": 13, "activity": "work",    "place": "counter" },
          { "from": 23, "activity": "sleep",   "place": "house", "interruptible": false }
        ]
      }
    }
  }
}
```

Identity (pointing at the OpenDialogSpec speaker that voices the NPC), services with an open type
vocabulary, places as opaque ids the game resolves (never coordinates), and daily schedules as blocks
by start hour that wrap past midnight. Behaviour — pathing, animation, AI — is the game's.

## What exists

```
packages/schema/      opennpc-0.1-draft.schema.json (normative), exports declaration, SPECIFICATION.md, corpus
packages/core/        @opennpc/core — parse, validate a catalogue, normalize. Pure
packages/cli/         @opennpc/cli — opennpc validate | generate
packages/generators/  @opennpc/generators — Unity: NpcCatalog, NpcPlaces, ScheduleRules
examples/             arcanus-legends.json — Arcanus Legends' village NPCs, and their generated C#
docs/adr/             six accepted founding records
```

```bash
pnpm install && pnpm run check
node packages/cli/dist/bin.js validate examples/arcanus-legends.json
```

## Contributing

Contributions require a [DCO](https://developercertificate.org/) sign-off — `git commit -s`. See
[CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[Apache License 2.0](LICENSE). Copyright 2026 Arctic Flame Games Ltd — see [NOTICE](NOTICE).
