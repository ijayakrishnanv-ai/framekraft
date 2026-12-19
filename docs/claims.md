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
| No content clips at 390 / 768 / 1440 | `scripts/overflow-probe.mjs` (ratchet, `testdata/overflow-baseline.json`) |
| Every prop declares modality, size and a text alternative | `lint-registry` |
| An unregistered panel kind does not throw | `tests/prop-engine.test.tsx` |
| A data source's topology drives the decision | `tests/data-engine.test.tsx` |
| Reduced motion collapses motion instead of dropping a preset | `tests/choreography.test.tsx` |
| The DOM honours the decided box | `layoutDivergence` warning in dev; not yet a gate |
| The package stays under 26 KB gzipped | CI "bundle budget" step |
| The CLI runs after `npm i` | **no gate** — verify by hand until a publish smoke test exists |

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
