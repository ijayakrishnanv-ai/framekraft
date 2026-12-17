# Framekraft — the framework

**Deterministic generative-UI frontend framework.** You author intent vectors,
data records, and panel renderers in `.tsx` files; the kernel decides which
composition wins for any (intent, data topology, client context) and where
every panel sits; every decision is SHA-256 sealed and replayable offline.

Framekraft competes with React/Next, Astro, SvelteKit, Solid, and Qwik at the
framework layer — see `FRAMEWORK.md` for the landscape analysis, the
architecture, and the Rust-kernel roadmap. This directory is the runnable
framework: kernel core, signals runtime, JSX runtime, CLI, React bridge.

## What a Framekraft app looks like

```tsx
// stages/console.tsx — this file IS the app.
import { defineStage, INTENT_CHIPS, mountStage } from "framekraft";
import { renderers } from "../components/panels";

const stage = defineStage({
  name: "console",
  initial: {
    intent: { monitoring: 0.9, informational: 0.35 },   // u ∈ R⁵
    topology: { series: 0.9, scalar: 0.7, list: 0.6 },  // d ∈ R⁶
    context: {},                                        // c ∈ R⁵
  },
  chips: INTENT_CHIPS.map(c => ({ label: c.label, intent: c.intent, context: c.context })),
  data: CONTENT,              // contentKey → record (your Data Engine)
  renderers,                  // one component per PanelKind
});

export default stage;
if (typeof document !== "undefined") {
  mountStage(document.getElementById("stage")!, stage);
}
```

```ts
// framekraft.config.ts
export default {
  title: "Meridian Ops",
  stages: ["./stages/console.tsx"],
  styles: "./styles.css",
};
```

## CLI

```bash
framekraft build <appDir> [--force FW-###]   # bundle + prerender envelopes to dist/
framekraft dev <appDir>                      # dev server (rebuilds + prerenders on change)
framekraft lint-presets                      # sweep every preset × width × density × motion — CI gate
framekraft verify                            # replay the golden-vector corpus — zero hash drift
framekraft golden --update                   # regenerate the corpus after a deliberate kernel change
framekraft audit dist/<stage>/envelope.json --replay   # verify seal + determinism
framekraft new <dir>                         # scaffold a new app
```

Build output is a static multi-stage `dist/`: each stage gets its own
directory (`<stage>/index.html` with the sealed envelope embedded,
`<stage>/envelope.json` you can audit, diff, and archive), browser bundles
and styles are shared under `assets/`, and the root `index.html` redirects
to the single stage (or lists them when there are several). `--force FW-###`
pins a build to one preset exactly like the runtime session override.

From this repo: `npm run framekraft:build` builds `examples/basic`,
`npm run framekraft:dev` serves it, `npm run framekraft:lint` sweeps the
preset matrix, `npm run framekraft:verify` replays the golden corpus, and
`npm run framekraft:audit` verifies and replays its envelope.

## Roadmap and Phase 0 status

The end-to-end framework plan lives at
[`../docs/end-to-end-framework-plan.md`](../docs/end-to-end-framework-plan.md)
(gap analysis + four-phase roadmap). **Phase 0 — done:** preset-matrix linter
(hard CI gate, zero violations), multi-stage build (no stage overwrites
another's `index.html`), `--force` preset bypass, real effect/dispose
reactivity (owner tree, `onCleanup`, `createMemo`, `batch`), golden-vector
corpus with drift detection, vitest suites (`tests/kernel.test.ts`,
`tests/reactivity.test.ts`), Apache-2.0 license, publishable package shape
(`npm run framekraft:package`), and the CI workflow enforcing all of it
(`.github/workflows/ci.yml`). Phases 1–4 (compiled bindings, routing and
resources, integer kernel + hash chaining, Rust port) are scoped in the plan.

We do not call Framekraft a drop-in React alternative — it is its own
programming model (intent vectors in, sealed layouts out). The React bridge
(`src/host-react.tsx`) is for incremental adoption, not equivalence.

## The four guarantees

1. **Determinism** — same input object ⇒ same envelope hash, in the browser,
   in Node, and (roadmap) in the Rust/WASM kernel. Verified by
   `audit --replay`.
2. **Auditability** — every run seals `{v, input, scores, selection, layout,
   wire}` under SHA-256 with a canonical serialization. `verifyEnvelope` in
   the runtime refuses to resume from a tampered envelope.
3. **Zero CLS by construction** — the layout is fully determined before first
   paint; the client resumes the sealed layout instead of re-deriving it.
4. **Stable identity** — panels keep ids across presets; morphs are FLIP
   (transform/opacity only), never remount storms.

## Repository map

```
src/core/      the kernel: axes, score, mask, solve, catalog, envelope, morph, wire, director
src/runtime/   the canonical host: signals, VNode layer, stage runtime (resume + FLIP), theming
src/jsx-runtime.ts   what user .tsx compiles against (jsx: automatic, jsxImportSource: "framekraft")
src/host-react.tsx   React bridge — mount a stage inside any React tree
src/cli/       build / dev / audit / new
../examples/basic    a complete user app authored in .tsx
```

Deep documentation — pipeline stages, envelope contract, testing strategy,
expansion seams, Rust kernel parity plan: **FRAMEWORK.md**.
