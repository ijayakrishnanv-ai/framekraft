# Claims and the gates that enforce them

Every factual claim this project makes should point at something that fails
when the claim stops being true. A claim with no gate is a position, not a
property — label it as one.

Three times this repository shipped a claim that nothing checked: a docstring
promising a golden corpus that did not exist, a README promising CI that was
not there, and a README declaring the demo app deleted while it sat in the
tree. This file exists so the fourth is caught by review rather than by a
reader.

| Claim | Gate |
|---|---|
| The solver never returns an overlapping layout | `tests/solver-properties.test.ts` (100 random compositions), `lint-presets` |
| No panel escapes the stage | same |
| No panel ships below its prop's intrinsic minimum | same, plus `lint-presets --min-size` |
| The same input produces the same layout | `tests/solver-properties.test.ts` (determinism case) |
| Envelopes are byte-identical across runs and platforms | `framekraft verify` (12 golden vectors) |
| A tampered envelope fails verification | `tests/kernel.test.ts` (hash chain, reseal cases) |
| The catalogue is overlap-free across 320–1920px × density × motion | `lint-presets` |
| A panel's DOM node survives an intent change | `tests/node-identity.test.tsx` (1,000 decisions) |
| Content is not re-rendered when its identity is unchanged | `tests/node-identity.test.tsx` |
| The page is complete without JavaScript | `tests/hydration.test.tsx` |
| Navigation swaps the stage and destroys the previous one | `tests/router.test.tsx` |
| A keystroke updates form state without re-running the decision | `tests/form.test.tsx` (panel re-renders through `ctx.refresh()`, intent/topology untouched) |
| A controlled input keeps its node and its caret across a re-render | `tests/form.test.tsx` (value written only when it differs) |
| Validation blocks submit and touches every field so all errors show | `tests/form.test.tsx` |
| A CSS change hot-swaps without a reload; a source change reloads | `tests/hmr.test.ts` (and verified live: touch a css file → `event: css` on the stream) |
| The dev server serves every route directory, not just `/` | verified live — `/console/` returns 200 with the reload client injected |
| An unknown path reaches the wildcard route, never a blank page | `tests/router.test.tsx` |
| No content clips, and no NEW hydration mismatch | `scripts/overflow-probe.mjs` (ratchet over clips **and** deterministic console findings, `testdata/overflow-baseline.json`) |
| Every prop declares modality, size and a text alternative | `lint-registry` |
| The shipped palette meets WCAG 2.1 on every pair the runtime paints | `lint-contrast` (21 pairs) and `tests/contrast.test.ts` |
| A mid-tier phone reaches first paint inside 1.8s and blocks under 300ms | `scripts/perf-probe.mjs` — 390×844, CPU throttled 4×, in CI |
| An unregistered panel kind does not throw | `tests/prop-engine.test.tsx` |
| A renderer that throws substitutes the fallback, records the failure, and leaves the rest of the layout alive | `tests/error-boundary.test.tsx` |
| A data source's topology drives the decision | `tests/data-engine.test.tsx` |
| Reduced motion collapses motion instead of dropping a preset | `tests/choreography.test.tsx` |
| The DOM honours the decided box | **advisory only** — the runtime warns (`layoutDivergence`), the probe reports it, nothing gates on it: the measurement races layout settlement and flaps between runs. It currently reports nothing on the example build |
| The package stays under 24 KB gzipped | CI "bundle budget" step |
| The CLI runs after `npm i` | CI "publish smoke test": packs the tarball, installs into an empty project, runs the installed bin |

## Known-untested positions

These are stated in the docs or the pitch but are **not** enforced. Treat them
as intent:

- "CLS = 0 by construction" — true of placement; content overflow is tracked
  by the probe, not proven.
- "Renders identically through two renderers" — there is one renderer.
- "Works with any design system" — there is one example catalogue.
- "The Studio" — does not exist in the framework; the demo app has a page
  called Studio.

## The bundle budget moved, deliberately

The budget was 25 KB. It moved to 26 KB when the dev-only layout-divergence
check landed, because the only ways to stay under 25 were to remove a working
feature or to hide the check behind a build flag that consumers would have to
set. Neither is worth 225 bytes.

The rule from here: **the next increase requires a removal.** If a change needs
more room, something else comes out in the same commit. A budget that can be
raised quietly is not a budget.

The rule has since been applied in the other direction. The router pushed the
bundle to 26.2 KB, and the honest fix was not another increase: the package
build was shipping every JSDoc comment in the runtime bundle. Minifying
whitespace and syntax (identifiers kept, so stack traces stay readable) took it
to **22.6 KB**, and the budget came down with it — 26 KB → **24 KB**. The
comments live in the `.d.ts` files and the source, where they are useful and
free.

## Known defects

**None.** `framekraft/testdata/overflow-baseline.json` is `{ known: [], knownConsole: [] }`:
no panel clips at 390, 768 or 1440, and the runtime reports no hydration mismatch
on any route. The ratchet stays in place — the point of an empty baseline is that
the next defect cannot arrive quietly.

Two defects were closed on 20 December 2026 and both were the same shape: the
client's first paint disagreed with the prerender.

- **The 13px action-card clip.** The client hydrated with no records while the
  server had rendered with the source's records, so the panel was measured
  against content that was about to change. Fixed by seeding the client from
  `envelope.seed.records` — the records the prerender actually used.
- **Hydration replaced 1 node** on every route. Same cause, same fix.

## The bundle budget moved, deliberately

The budget was 25 KB. It moved to 26 KB when the dev-only layout-divergence
check landed, because the only ways to stay under 25 were to remove a working
feature or to hide the check behind a build flag that consumers would have to
set. Neither is worth 225 bytes.

The rule from here: **the next increase requires a removal.** If a change needs
more room, something else comes out in the same commit. A budget that can be
raised quietly is not a budget.

The rule has since been applied in the other direction. The router pushed the
bundle to 26.2 KB, and the honest fix was not another increase: the package
build was shipping every JSDoc comment in the runtime bundle. Minifying
whitespace and syntax (identifiers kept, so stack traces stay readable) took it
to **22.6 KB**, and the budget came down with it — 26 KB → **24 KB**. The
comments live in the `.d.ts` files and the source, where they are useful and
free.
