# Framekraft — Framework Architecture & Contract

This document is the framework's constitution: what Framekraft is, how the
pieces fit, the contracts that must not break, and how to test and extend it.
Read `README.md` first for the hands-on tour.

---

## 1. Position

Framekraft is a **standalone frontend framework with a kernel** that competes
with React/Next.js, Astro, SvelteKit, Solid, and Qwik — not a React library
and not a demo. The December-2026 landscape check behind this decision:

| Competitor | They optimize | Framekraft's counter |
| --- | --- | --- |
| React / Next.js | Ecosystem; RSC reduces the hydration tax | Determinism + audit trail cannot be retrofitted; zero-CLS envelope resume; mounts inside React via the host bridge |
| Astro | Zero-JS content, islands | `<framekraft-stage>` is an island; adds intent-driven layout Astro never attempts |
| Svelte / SvelteKit | Compiler DX, tiny runtime | We meet compiler-era expectations and accelerate the *decision*, not just the code |
| Solid | Fine-grained reactivity ceiling | Same reactive model, plus a layout brain with a paper trail |
| Qwik | Resumability | We resume *decisions* (sealed envelopes), not execution — and ship an 8-preset ecosystem so day-one apps don't start from scratch |
| Rust tooling (SWC/Rolldown/Biome) | Build speed | Precedent that Rust-via-npm distribution is normalized — but the **runtime kernel** slot is still empty; that is ours |

The gap nobody owns: every incumbent optimizes *rendering* (how to paint what
was written). None optimizes the *decision* (what to show, where, and why).
Framekraft's three mechanisms — CP tensor scoring, hashed decision envelopes,
stable panel identity with FLIP morphs — are the architectural answer.

## 2. Architecture

```
user app (.tsx)                framework (this directory)
┌──────────────────────┐       ┌────────────────────────────────────────────┐
│ stage file (defineStage,   │  │ src/core  — KERNEL (pure, isomorphic)      │
│ data records, renderers)   │  │  axes → score → mask → select → solve →    │
│ components/panels.tsx      │  │  morph → wire → seal (SHA-256)             │
│ framekraft.config.ts       │  │  runDirector(input) = ONE entry point      │
└──────────┬───────────┘       ├────────────────────────────────────────────┤
           │ imports "framekraft"│  src/runtime — CANONICAL HOST (browser)     │
           ▼                  │  signals (fine-grained) · VNode/jsx-runtime  │
┌──────────────────────┐       │  StageRuntime: envelope RESUME, FLIP morph,  │
│ CLI (esbuild-based): │       │  CSS-var palettes, intent chips, resize geom │
│ build → bundle+seal  │       ├────────────────────────────────────────────┤
│ dev   → watch+serve  │       │  src/host-react — React bridge (adoption)    │
│ audit → verify+replay│       └────────────────────────────────────────────┘
└──────────────────────┘
```

Design rules (binding):

1. **The kernel is pure.** No I/O, no unseeded randomness; the only
   impurity is reading a clock for advisory timings, which are excluded from
   the seal.
2. **Same input ⇒ same hash, everywhere.** Canonical JSON (sorted keys at
   every depth) + a self-contained SHA-256. The kernel is isomorphic TS
   today; the Rust/WASM kernel (§7) must reproduce hashes exactly.
3. **The client never re-derives the initial layout.** SSR/CLI embeds the
   sealed envelope; the runtime verifies it and paints. The kernel re-runs
   only when (u, d, c, geometry) genuinely change.
4. **React is a host, not a foundation.** The canonical renderer is the
   signals runtime; React interops through one component.

## 3. The five-stage pipeline (kernel contract)

1. **Decompose** — intent text/chips and slider state become u ∈ R⁵
   (informational, exploratory, comparison, transactional, monitoring),
   d ∈ R⁶ (scalar, list, table, series, tree, media), c ∈ R⁵ (narrowViewport,
   touchInput, lowDensity, reducedMotion, voice). `routeIntentText` is the
   deterministic reference decomposer.
2. **Score** — `s_k = λ (a·u)(b·d)(g·c) + b_k` per preset, context gate
   offset `0.25 + 0.75·(g·c)` so neutral contexts degrade to intent ×
   topology ranking, then softmax at temperature τ (floor 0.02; τ→0 → argmax).
3. **Mask** — hard schema compatibility `C_k`: `requires` floors on data
   axes, `minStageWidth`, context gates (reducedMotion masks MOTION, voice
   masks VIDEO). Masked presets stay visible with reasons.
4. **Solve** — the winner's percent rects resolve for the geometry
   (narrow-rect swap <640px / narrowViewport ≥ 0.6; 0.94 scale under
   lowDensity), AABB-verified, and grown to each prop's intrinsic pixel
   minimum. A panel the container cannot accommodate is dropped and recorded
   in the projection, never clipped. CLS is zero for the *placement*: the
   geometry is decided before paint and morphs by transform. Content that does
   not fit its panel is a separate gate — see `docs/claims.md`.
5. **Morph** — declarative FLIP plan between layouts (deltas for shared ids,
   entered/exited lists); the host executes transform/opacity only.

## 4. The envelope contract

```ts
Envelope = {
  v: 1,
  input: DirectorInput,     // self-contained: vectors, geometry, session, catalog
  output: DirectorOutput,   // scores, selection, layout, morph, wire, timings
  envelopeHash: string,     // sha256(canonical({ v, input, sealable(output) }))
}
```

- `sealable(output)` **excludes** `timings` (caller-injected metadata) and
  `morph` (derived client-local presentation state). Everything else —
  scores, selection, layout, wire — is part of the sealed decision.
- Canonical serialization sorts object keys at every depth; numbers must be
  finite (non-finite values throw at seal time).
- `verifyEnvelope` recomputes the hash; the browser runtime refuses to resume
  from a tampered envelope. `framekraft audit --replay` re-runs the kernel
  from the sealed input and proves hash equality offline.

## 5. Testing strategy

| Layer | What | How |
| --- | --- | --- |
| Kernel | SHA-256 correctness | FIPS 180-4 vectors (`"abc"`, empty string) — verified |
| Kernel | Golden-vector determinism | (input, expectedHash) corpus; any kernel change that moves a hash is breaking |
| Kernel | Property tests | mask monotonicity (raising a `requires` floor never unmasks), layout non-intersection, τ→0 → argmax |
| Kernel ↔ oracle | Differential | this kernel vs. the reference app's `api/lib/director.ts` on fuzzed vectors (tolerance 1e-12) until the Rust kernel replaces both |
| Envelope | Tamper rejection | flip any field → `verifyEnvelope` false |
| Runtime | Resume-without-recompute | `window.__framekraft.resumed === true` on prerendered pages |
| Runtime | Browser determinism | two reruns over identical vectors reproduce the prerendered hash |
| Runtime | Morph correctness | chip click re-selects preset, panel count/ids follow the sealed layout |
| E2E | Full loop | Playwright smoke: chips, context masks w/ reasons, voice gating, mobile 375px, zero console errors |

The 13-check browser smoke test lives at `/tmp/fk-smoke.mjs` in the build
environment (regenerate from this table when codifying it into the repo).

## 6. Expansion seams

- **New preset** — copy a catalog entry; see the authoring checklist in
  `src/core/catalog.ts`. Envelopes re-seal on next build.
- **New scoring axis** — extend the tuples in `src/core/axes.ts` (order is
  the flat-array contract); type-checking forces every preset to gain a
  weight. Golden corpus bumps.
- **New panel kind** — extend `PanelKind` in `src/core/types.ts`, add a
  renderer in your app, reference the kind from a preset.
- **Live data** — replace `data` records with adapters; measure the d-vector
  from real records. The kernel is data-source agnostic.
- **Palette** — pass `palette` to `defineStage`; renderers must read
  `var(--fw-*)` only (Prop Engine contract) for swaps to be code-free.
- **React adoption** — `FramekraftStage` from `framekraft/host-react`.

## 7. Roadmap to the Rust kernel

> Phase numbering here follows
> [`../docs/end-to-end-framework-plan.md`](../docs/end-to-end-framework-plan.md) —
> its Phase 0 (hard-fail linter, multi-stage build, real effects, golden
> corpus, CI, publishable package) is complete and enforced in CI; the work
> below is its Phase 4.

First Rust milestone: `framekraft-core` crate — port `score/mask/select/solve` +
canonical serialization + SHA-256 to Rust; `wasm-bindgen` (browser/edge) and
`napi-rs` (Node SSR) builds; differential tests against this TS kernel; the
TS kernel is then frozen as the oracle. The CLI gains a `--kernel=rust`
switch; the envelope contract in §4 does not change — hashes must match.

Phase 1: replace the percent-grid solver with a Taffy-backed constraint
solver behind the same input/output shape.

Phase 2: preset registry + `framekraft publish`; devtools extension
(envelope inspector, score explorer, morph replay).

## 8. Honest limitations (v0.1)

- The kernel is TypeScript, not yet Rust/WASM (§7) — the contract is built
  for the swap but the swap is pending.
- Content VNodes re-render wholesale inside a panel on each run; there is no
  component-level diffing. Layout morphing is FLIP and cheap; content
  re-render is the known v1 cost.
- One stage per HTML page; multi-stage pages mount multiple runtimes but
  share no envelope.
- The JSX namespace is permissive (`unknown` props); tighten when the IDE
  plugin lands.

## Routing

`createRouter(mount, routes)` maps a path to a stage. A route is `{ path, stage }`
where `stage` is a `StageDefinition` or a factory for one; `"*"` is the wildcard.

```ts
const router = createRouter(document.getElementById("stage")!, [
  { path: "/",        stage: consoleStage },
  { path: "/pricing", stage: () => pricingStage() },
  { path: "*",        stage: notFoundStage },
]);
router.navigate("/pricing");
```

Design choices worth knowing:

- **Navigation destroys and re-mounts.** Two routes are two stages: different
  catalogues, different sources, different envelopes. Pretending otherwise
  would hide the boundary that makes decisions auditable.
- **The build already emits one HTML file and one sealed envelope per stage**,
  so every route works on a cold load with no JavaScript routing. The router
  only handles movement *within* a loaded page, plus the back button.
- **No match and no wildcard leaves the page alone.** A 404 is a route an
  application declares, not a failure mode the router invents.
- Links are marked with `data-fk-link`; the router intercepts plain left
  clicks and ignores modified clicks, external URLs and fragments.

## Error boundary

A prop renderer is third-party code. When it throws, the stage substitutes the
kind's declared `fallback`, records the failure and carries on:

```ts
stage.failures(); // [{ panelId, kind, message, stage: "panel" | "fallback" }]
```

The decision is untouched — the same panels, the same geometry, the same
envelope hash — because a rendering fault is not a layout fact. If the fallback
itself throws, the panel degrades to a plain text line naming the failure, and
the record says `stage: "fallback"` so the second fault is not mistaken for the
first.

An error boundary that silently swallowed would be worse than one that crashed:
the failure list is the point.

## Forms

A form is state a prop owns. Typing must not re-run the decision — the panel is
already placed, and a keystroke is not a layout fact.

```ts
const intake = createForm({
  initial: { email: "", seats: "1" },
  validate: v => ({ email: v.email.includes("@") ? undefined : "Enter an email" }),
  onSubmit: async v => api.invite(v),
});
// put the handle in the panel's content
data["intake-form"] = { form: intake, fields: [{ name: "email", label: "Email" }] };
```

- The `form` prop subscribes to the handle and calls **`ctx.refresh()`**, which
  re-renders that panel and nothing else. `ctx.refresh()` exists precisely so a
  prop can own state without touching the stage.
- **The caret rule**: a controlled input writes the DOM `value` *property*, and
  only when it differs. Writing on echo is what throws the cursor to the end on
  every keystroke, and it is tested.
- `submit()` touches every field first, so a user who pressed the button sees
  every problem at once; it resolves `false` when validation blocks it.

## Hot reload

`framekraft dev` watches the app and pushes updates over Server-Sent Events —
one open HTTP response, no websocket, no dependency.

| Change | What happens | Why |
|---|---|---|
| `.css` | every stylesheet is re-fetched in place | the DOM keeps its state, so a form keeps what the user typed |
| `.ts`, `.tsx`, `.js`, `.json`, `.html` | the page reloads | module state cannot be preserved once the bundler has re-executed the graph, and pretending otherwise is how HMR grows ghost state |

The client is injected into served HTML only in dev, never in `build` output.
Directory routes serve their `index.html`, so `/console/` works like `/`.

## Accessibility and performance

Both are measured, not asserted.

**Contrast.** `framekraft lint-contrast` audits every pair the runtime actually
paints — body text, muted text, accent, verified/warning/critical and borders,
each against the three surfaces — using the WCAG 2.1 formula. 21 pairs, and the
gate fails the build if one drops below its threshold. The first run found the
borders at 1.15 on the raised surface; they are 1.46 now.

**Performance.** `node framekraft/scripts/perf-probe.mjs` runs the built site in
Chromium at 390×844 with the CPU throttled 4× — a mid-tier Android, not a
laptop — and reports FCP, LCP, total blocking time, long-task count and transfer
size per route. CI fails above 1.8s / 2.5s / 300ms.

Current numbers on the example build:

| Route | FCP | LCP | TBT | Long tasks | Panels | Transfer |
|---|---|---|---|---|---|---|
| console | 180ms | 180ms | 62ms | 2 | 5 | 98 KB |
