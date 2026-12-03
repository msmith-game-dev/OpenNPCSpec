# OpenNPCSpec — 0.1-draft

> ## ⚠ This is a draft. Nothing here is stable.
>
> **No compatibility is promised between draft versions.** Semantic versioning begins at 1.0.

---

## What this is

OpenNPCSpec describes **who a game's NPCs are, what they offer, where they live, and where they are
at each hour of the day**. It describes; it does not run: pathing, animation, AI and what an NPC
says are out of scope (ADR-0003). What an NPC says belongs to
[OpenDialogSpec](https://github.com/msmith-game-dev/OpenDialogSpec); what a shop sells to
[OpenItemSpec](https://github.com/msmith-game-dev/OpenItemSpec).

An NPC document is **JSON**.

## Normative artifacts

```
opennpc-0.1-draft.schema.json     validity        (JSON Schema 2020-12)
opennpc-0.1-draft.exports.json    where each kind lives, for cross-document references
```

Where this prose and the schema disagree about structural validity, **the schema wins**.

## Document structure

```json
{
  "opennpc": "0.1-draft",
  "info": { "title": "Riverwood NPCs" },
  "places": {
    "counter": { "name": "Shop counter", "anchor": "x-arcanus-anchor:merchant-house/station" },
    "pool":    { "name": "Village pool" },
    "house":   {}
  },
  "npcs": {
    "penny": {
      "name": "Penny", "title": "Merchant",
      "speaker": "speaker:penny", "dialog": "dialog:penny-everyday",
      "home": "x-arcanus-building:merchant-house",
      "services": {
        "shop": { "type": "merchant", "station": "counter", "provides": ["item:health-potion"] }
      },
      "schedule": {
        "fallback": "house",
        "blocks": [
          { "from": 8,  "activity": "work",    "place": "counter" },
          { "from": 12, "activity": "meeting", "place": "pool" },
          { "from": 13, "activity": "work",    "place": "counter" },
          { "from": 21, "activity": "home",    "place": "house" },
          { "from": 23, "activity": "sleep",   "place": "house", "interruptible": false }
        ]
      }
    }
  }
}
```

### `opennpc`, `info`

`opennpc` is the specification version; a validator that does not implement it **must reject** the
document. `info` has `title` (required), `version`, `description`, `language` (BCP 47 of every name
and title, default `en`); no extensions.

### `places` — kind `place`

Keyed by place id. A place is **opaque**: the game resolves it to a position through its optional
`anchor`, an open-slot reference (`x-arcanus-anchor:merchant-house/station`). There are no
coordinates (ADR-0004). Two NPCs may share a place.

### `npcs` — kind `npc` (required, at least one)

| Field | |
|---|---|
| `name` — required | Player-facing name |
| `title`, `description` | Player-facing title; authored intent |
| `speaker` | Open slot: the OpenDialogSpec speaker that voices this NPC (`speaker:zone1penny`) |
| `dialog` | Open slot: the NPC's default dialog (`dialog:zone1penny`) |
| `home` | Open slot: the building the NPC lives in — a vendor kind (`x-arcanus-building:merchant-house`) |
| `services` | Keyed by service id — kind `npc-service`, id-path `npc/service` |
| `schedule` | See *Schedules* |

### Services — kind `npc-service`

`type` (required) is an open kebab-case vocabulary. Recommended: `merchant`, `crafting`, `study`,
`alchemy`, `storage`, `village-management`, `refill`; vendor types begin `x-`. `name` is the label a
game shows (a dialogue button), `station` a place where the service also works without the NPC, and
`provides` a list of open-slot references to what it offers (`recipe:flame-wand`,
`item:health-potion`). The format describes a service; opening it, prices and stock are the game's
(ADR-0005). A dialogue opens one with `{ "open": "npc-service:penny/shop" }`.

## Schedules

A schedule has `blocks` (at least one) and an optional `fallback` place (ADR-0006).

- A block is `{ from, activity, place, interruptible?, description? }`.
- `from` is an hour, `0 ≤ from < 24`, fractions allowed (`6.5` is 06:30).
- **Which block applies at hour `h`:** order the blocks by `from`. The block that applies is the last
  whose `from ≤ h`; if `h` is before every block, the last block applies (it wrapped past midnight).
  A schedule with one block applies all day. Array order does not matter.
- `activity`: `home` (indoors), `work` (at the place, usually a service station), `meeting` (at a
  shared place, with whoever else is there), `wander` (around the place), `sleep` (indoors, not to be
  woken), or a vendor value beginning `x-`.
- `interruptible` (default `true`): whether the player may stop the NPC for a conversation during the
  block. How the game pauses is the game's.
- `fallback`: where the NPC goes when the game cannot resolve a block's place — for example, its
  building has not been built. When to fall back is the game's call.

Hour values outside `[0, 24)` passed to an implementation at run time are taken modulo 24.

## References

Open slots (`speaker`, `dialog`, `home`, `anchor`, `provides` entries) follow OpenGameSpec
[ADR-0004](https://github.com/msmith-game-dev/OpenGameSpec/blob/main/docs/adr/0004-cross-specification-references.md)
(ADR-0002 here): unqualified values are opaque host data; vendor kinds (`x-…:`) are never resolved;
kinds this specification defines (`npc`, `npc-service`, `place`) must resolve (SEM-3); other family
kinds are **unchecked** unless the run is closed. Typed place slots (`place`, `fallback`, `station`)
hold a bare place id or the same id with a redundant `place:` qualifier.

## Extensions

`x-` fields are permitted on the **document root, a place, an NPC, a service, a schedule and a block**,
and nowhere else; they are carried and never interpreted. Any other unrecognised field is rejected.

## The boundary: schema validity vs semantic validity

Four rules cannot be expressed in JSON Schema. A **catalogue** is the set of documents validated
together; every corpus case is a catalogue of one.

- **SEM-1 — place references resolve.** Every block `place`, schedule `fallback` and service
  `station` names a place in the catalogue.
- **SEM-2 — blocks start at distinct hours.** Two blocks of one schedule may not have the same `from`.
- **SEM-3 — references to this specification's kinds resolve.** A qualified open-slot reference of
  kind `npc`, `npc-service` or `place` names an entity in the catalogue.
- **SEM-4 — ids are unique per kind across a catalogue.** Not covered by the corpus.

A **closed** run (`--closed`) makes every unchecked reference to another specification an error.

Not rules: a schedule without `work`, an NPC without services, a place no one uses, a service `type`
outside the recommended list.

## Conformance

`corpus/index.json` lists every case with `expect`, `layer` and, for semantic cases, `rule`.
Schema-only validators are **schema-conformant**; rejecting the semantic cases too makes an
implementation **specification-conformant**. Self-certified (ADR-0001).

## Deliberately absent from 0.1-draft

Day-of-week or seasonal schedules; weather overrides; who meets whom; shared services; arrival and
unlock conditions; stats, inventory and stock; behaviour.
