# Framekraft

**Deterministic generative-UI orchestration engine.** Framekraft treats layout as a
scored, constraint-solved, audit-trailed decision instead of a prompt: every user
intent is decomposed into tensors, contracted against a catalog of preset
compositions, solved into a concrete panel layout, and morphed on a state-space
canvas — with every step hashed, logged, and reversible.

This repository is the runnable prototype: a full-stack web app (React + tRPC +
Drizzle/MySQL) implementing the Framekraft proposal end to end, plus the seams
you need to test, extend, and productionize it.

## Why

Generative UI fails in production for three reasons: non-determinism (the same
input yields different layouts), un-auditability (nobody can say *why* the UI
became this), and instability (panels remount and lose identity). Framekraft
addresses each architecturally:

| Failure | Framekraft mechanism |
| --- | --- |
| Non-determinism | CP rank-1 tensor scoring with softmax temperature — the same vectors always produce the same ranking; τ→0 is pure argmax |
| Un-auditability | Every Director run emits a SHA-256-hashed decision envelope (input, scores, masks, layout, timings) |
| Instability | Presets define stable panel identities; morphs use FLIP animation so panels glide between layouts without remounting |

## Architecture

```
┌─────────────────────────────── React (src/) ───────────────────────────────┐
│ Landing · Playground · Auditor · Studio · Catalog                          │
│   StageCanvas (FLIP, Z0–Z4 strata) · PanelView (CSS-var themed)            │
│   ControlsPanel (u/d/c vectors) · ReadoutPanel (scores, faults)            │
└────────────────────────────── tRPC ────────────────────────────────────────┘
┌────────────────────────────── Hono (api/) ─────────────────────────────────┐
│ framekraft-router.ts                                                       │
│   sessions · director · telemetry · audit · directives · catalog · studio  │
│   runDirector() ──► director.ts                                            │
│     scorePresets (s_k = λ(a·u)(b·d)(g·c) + b_k)                            │
│     maskPreset   (requires / minStageWidth / context gates + reasons)      │
│     selectPreset (softmax τ, operator override)                            │
│     solveLayout  (12×8 grid, narrow rects, AABB assertion)                 │
│   presets.ts (seed catalog P_k) · auth-router.ts (Kimi OAuth)              │
└────────────────────────────── Drizzle ─────────────────────────────────────┘
┌────────────────────────────── MySQL (db/) ─────────────────────────────────┐
│ users · fw_sessions · fw_events · fw_audit · fw_directives                 │
│ fw_presets (idempotent seed) · fw_palettes                                 │
└─────────────────────────────────────────────────────────────────────────────┘
```

### The five-stage pipeline

1. **Decompose** — intent text and slider state become `u ∈ R⁵` (informational,
   exploratory, comparison, transactional, monitoring), `d ∈ R⁶` (scalar, series,
   table, list, media, tree), `c ∈ R⁵` (narrowViewport, touchInput, lowDensity,
   reducedMotion, voice).
2. **Score** — each preset's affinity tensors contract against the input:
   `s_k = λ (a·u)(b·d)(g·c) + b_k`. A 0.25 floor on the context gate keeps
   all-zero context vectors from collapsing to arbitrary bias order.
3. **Mask** — hard schema compatibility (`C_k`): data-topology requirements,
   minimum stage width, and context gates (reduced motion masks `MOTION`,
   voice masks `VIDEO`). Masked presets stay visible with their reason.
4. **Solve** — the winner's panels are placed deterministically on a 12×8 grid,
   swapping to narrow rects under 640 px, scaling down under low density;
   overlaps are asserted, not hoped against.
5. **Morph** — the frontend FLIP-morphs between layouts; panels keep identity
   and depth strata (Z0 chrome → Z4 focal) throughout.

### Triad engines

- **Data Engine** — `src/lib/content.ts` binds vetted records to panel slots.
  In production this is where live adapters replace sample content and the
  `d`-vector is *measured* instead of slidden.
- **Prop Engine** — palettes are Π_k containers. The Studio publishes
  contrast-verified palettes (WCAG AA/AAA, server-side re-check) and derives
  presets by binding a palette to an existing frame; the override reaches the
  stage through CSS custom properties (`--accc`, `--panelc`, …) — never
  hardcoded hex in panel renderers.
- **Choreography Engine** — per-preset choreography notes plus the shared FLIP
  runtime; only transform/opacity animate, with one signature easing
  (`cubic-bezier(0.8, 0, 0.55, 0.94)`).

### Autonomous Auditor

Every run emits telemetry (`INTENT_DECOMPOSED → W0_SKELETON → W1_HYDRATED →
PRESET_SELECTED → MORPH_EMITTED`), a signed audit envelope, and pipeline stage
timings. The Auditor page visualizes all of it. Fault injection is a closed
loop: **rollback** blacklists the current preset in session state and reroutes;
**reroute** degrades multimodality — both re-run the Director and land in the
directive log.

## Quick start

Prereqs: Node 20+, a MySQL database, and (optionally) a Kimi OAuth app for
login. Without OAuth credentials the app still builds; wire your own provider
in `api/kimi/`.

```bash
cp .env.example .env        # fill in your values — never commit .env
npm install
npm run db:push             # sync schema (dev)
npm run dev                 # http://localhost:3000 — HMR + API
```

Production:

```bash
npm run build               # vite build + bundle api/boot.ts -> dist/boot.js
npm start                   # serves dist/public + API on :3000
```

The deployable unit is `dist/` + `bootstrap` + `package.json` + `.env`:
`api/boot.ts` compiles to `dist/boot.js` with all dependencies bundled
(esbuild), so no `node_modules` is needed at runtime. The port is fixed at 3000.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | MySQL connection string (Drizzle, planetscale mode) |
| `APP_SECRET` | HS256 secret for session JWTs |
| `APP_ID` / `VITE_APP_ID` | OAuth app id (server / client) |
| `APP_SECRET` (OAuth) | OAuth client secret (pair with `APP_ID`) |
| `KIMI_AUTH_URL` / `VITE_KIMI_AUTH_URL` | OAuth endpoints |
| `KIMI_OPEN_URL` | Post-login redirect |
| `OWNER_UNION_ID` | Platform owner id |
| `KIMI_AGENTGW_*` / `KIMI_STORAGE_RESOURCE_ID` | Platform gateway + object storage |

## Testing

- `npm run check` — strict type-check across client, server, and shared contracts.
- `npm run test` — Vitest harness.
- Manual verification loop (what the prototype was validated with):
  1. Open `/playground`, click a quick-intent chip — the stage morphs and the
     readout shows the winning tuple, tensor bars, and mask reasons.
  2. Toggle **Reduced motion** or **Voice first** — `MOTION`/`VIDEO` presets
     mask with visible reasons.
  3. Click any score bar — operator override forces that preset.
  4. **Inject fault → rollback** — the stage reroutes to the next eligible
     preset; the Auditor shows the directive and audit envelope.
  5. Studio: publish a palette (AA/AAA gates), **Bind & derive preset**, then
     re-score — the derived variant wins with the palette tinting the stage.
  6. Resize below 1024 px and below 640 px — tabbed mobile console, narrow
     rect layouts, no overlap.
- Director core (`api/lib/director.ts`) is pure functions with no I/O — unit
  test `scorePresets`, `maskPreset`, and `solveLayout` directly, feed
  synthetic vectors, and assert rankings/masks/layouts.

## Expanding

- **New preset** — see the authoring checklist in the header of
  `api/lib/presets.ts`. Seeding is idempotent (upsert on preset code), so
  iterate freely; sessions survive.
- **New axis** — extend the axis tuples in `contracts/framekraft.ts`, give every
  preset a weight for it, and re-check. Type-checking catches missing keys.
- **New panel kind** — extend `PanelSpec.kind`, add a renderer branch in
  `src/components/playground/PanelView.tsx`, and bind a content record in
  `src/lib/content.ts`.
- **Live data** — replace `CONTENT` records with adapters that classify real
  records into the six data-topology axes; the rest of the pipeline is
  data-source agnostic.
- **New fault model** — add a directive kind in `db/schema.ts`, handle it in
  the `director` sub-router alongside rollback/reroute, and surface it in the
  readout/auditor.

## Repository layout

```
api/
  boot.ts                Hono entry (compiles to dist/boot.js)
  framekraft-router.ts   full tRPC surface — single pipeline entry runDirector()
  lib/director.ts        tensor scoring, masking, layout solve (pure)
  lib/presets.ts         seed preset catalog + keyword router
  auth-router.ts         session/me
contracts/framekraft.ts  shared types + axis definitions
db/schema.ts             persistence model (see header for table map)
src/
  pages/                 Landing · Playground · Auditor · Studio · Catalog
  components/playground/ StageCanvas (FLIP) · PanelView · Controls · Readout
  lib/                   default vectors/chips · Data Engine content catalog
public/                  PWA manifest, service worker, icons
```

## Notes

- Database safety: never `db:push --force` (auto-accepts destructive changes);
  fix the schema and re-push. Production migrations live in `db/migrations/`.
- FK columns referencing `serial()` primary keys must be
  `bigint(..., { mode: "number", unsigned: true })` — MySQL rejects
  signed/unsigned FK mismatches.
- Sample content in `src/lib/content.ts` is realistic but fictional; swap before
  any real deployment.

## Repository notes

- `package-lock.json` is not committed — run `npm install` to generate it locally.
- The PWA ships a single vector icon (`public/icons/icon.svg`); generate
  PNG fallbacks (192/512, maskable) with any SVG rasterizer if you need legacy
  Android install prompts.

## The framework (`framekraft/`)

This repository also contains **Framekraft the framework** — a standalone
deterministic generative-UI frontend framework (kernel core, signals runtime,
JSX authoring, CLI, React bridge) that competes at the same layer as
React/Next, Astro, SvelteKit, Solid, and Qwik. The app in `src/` + `api/` is
the reference implementation and living spec of the kernel semantics.

```bash
npm run framekraft:build    # bundle + prerender examples/basic (multi-stage dist/)
npm run framekraft:dev      # dev server with envelope prerender on rebuild
npm run framekraft:lint     # preset-matrix sweep — zero overlaps, zero out-of-bounds
npm run framekraft:verify   # golden-vector corpus — zero hash drift
npm run framekraft:audit    # verify + replay the sealed envelope
npm run framekraft:package  # build the publishable npm package (dist/*.mjs + .d.ts)
```

A user app is a `framekraft.config.ts` plus `.tsx` stage files — see
`examples/basic/` and the architecture/contract documentation in
`framekraft/README.md` and `framekraft/FRAMEWORK.md`. The end-to-end gap
analysis and four-phase roadmap (Phase 0: hardening — complete) is
`docs/end-to-end-framework-plan.md`; CI (`.github/workflows/ci.yml`)
enforces the linter, corpus, build, and replay gates on every change.
