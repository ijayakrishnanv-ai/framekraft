# Framekraft

**A deterministic generative-UI framework.** The kernel decides *which*
composition wins for a given (intent, topology, context) — with integer
arithmetic, a sealed and chained envelope, and a layout solver that never
returns an overlap — and the runtime keeps every panel's DOM alive across
any number of decisions.

This repository contains the framework **and a demo application that is not
part of it** — `src/`, `api/`, `contracts/` and `db/` are a React + tRPC +
MySQL console (6,581 lines, still larger than the framework) that carries its
own copy of the decision kernel in `api/lib/director.ts`. Removing it is
planned and has not happened; nothing in the framework imports it. Until it
goes, treat those four directories as an application, not as the library.

## The six layers

```
1. Kernel    framekraft/src/core    Integer decision path (Q=10⁴), attribution,
                                    Box solver (Result union — never overlaps),
                                    envelope v2 (sealed decision, chained hash),
                                    hash chain, golden corpus. Pure, no DOM.
2. Registries framekraft/src/registry Prop contract: kind/accepts/minSize/
                                    modality/textAlternative/fallback/version.
                                    Lint is a build gate (Phase 4).
3. Runtime   framekraft/src/runtime Fine-grained signals (owner tree), VNode +
                                    keyed reconciliation, renderToString +
                                    hydration, stage runtime. Content mounts
                                    ONCE; geometry writes only.
4. Envelope  (in kernel)           v2: { kernel, catalog, axes versions } sealed
                                    with the decision; geometry is a verified
                                    projection — one decision, one hash, any
                                    viewport. verify.mjs checks it dependency-free.
5. Tools     framekraft/src/cli     build (real prerender + escaping), dev (port
                                    3000), audit (--replay --chain, attribution
                                    readout), lint-presets, lint-registry,
                                    verify, golden, new.
6. Packs     framekraft/src/packs   ERP (ten archetypes), hospital ward (Phase 6
                                    proof). Data, not code — same lint gate.
```

## The constitution, in one paragraph

The scored path is 100% integer on the Q = 10⁴ lattice; argmax breaks ties in
catalog order; softmax is display-only and never sealed. The decision is
dimension-agnostic — a narrow viewport is signalled through `c.narrowViewport`,
never raw pixels — so the same decision at 390px and 1440px seals **one hash**
and projects **two correct layouts**. The solver returns a union: a repaired
layout or structured violations, never an overlap. Every envelope carries
kernel/catalog/axes versions and a `prevHash` chain; the standalone
`framekraft/verify.mjs` re-implements the integer path and the box projection
without importing the framework. Integrity, not origin — authenticity (HMAC)
is left to hosted deployments, deliberately (R7).

## Quick start

```bash
npm install
npm run check                    # tsc project build
npm test                         # vitest: kernel, reactivity, node identity,
                                 # hydration, packs (Phases 1–6 exit tests)
npm run framekraft:lint          # catalog matrix sweep (must be clean)
npm run framekraft:verify        # golden corpus, zero drift
npm run framekraft:build         # prerender examples/basic → dist/
node framekraft/verify.mjs examples/basic/dist/console/envelope.json --geometry
npm run framekraft:dev           # dev server on port 3000
```

## Repo layout

```
framekraft/          the framework (package + sources + tests + verify.mjs)
examples/basic/      the Meridian console — a user-authored stage, kept as the
                     canonical example
docs/                build-plan-v0.3.md (operative plan), framework plan
LICENSE              Apache-2.0
```

Standing conventions: `.env` is never committed; the dev port is 3000; no
GitHub merges/deletes without confirmation; content is pushed only after
re-reading the file.
