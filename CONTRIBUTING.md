# Contributing to OpenNPCSpec

## Sign off your commits

Every commit must carry a `Signed-off-by:` trailer:

```bash
git commit -s -m "Your message"
```

Sign-off is a **Developer Certificate of Origin** — it certifies you have the right to submit the
work under this project's licence. It transfers nothing: you keep copyright in your contribution,
and the project holds an Apache 2.0 licence to it like everyone else. The full text is at
<https://developercertificate.org/>. CI checks it.

## Where things belong

| You want to change | Go to |
|---|---|
| A rule in the NPC format | here |
| Something binding the whole family | [OpenGameSpec](https://github.com/msmith-game-dev/OpenGameSpec) |
| The overview page shown on the website | OpenGameSpec, `docs/opennpc/README.md` |
| What an NPC *says* | [OpenDialogSpec](https://github.com/msmith-game-dev/OpenDialogSpec) |

## Decisions

Anything expensive to reverse gets an Architecture Decision Record in [`docs/adr/`](docs/adr/),
written as `Proposed` and reviewed separately. If you find yourself arguing for a change in a pull
request thread, the argument belongs in an ADR.
