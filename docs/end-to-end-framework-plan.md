**FRAMEKRAFT**

**From prototype to an**

**end-to-end frontend framework**

Gap analysis, target architecture and a four-phase build plan

Repository: github.com/ijayakrishnanv-ai/framekraft · commit 3830f80

Prepared for Jayakrishnan V · 17 December 2026

> Basis: the repository was cloned, built and executed. The CLI was run
> end to end, the kernel was probed with a purpose-built test harness,
> and the findings below come from that run, not from the README.

# 1. The decision in front of you

Framekraft today is a layout decision engine with a demo application
attached. An end-to-end framework is a different product: it owns the
path from a source file to a painted pixel, and it has to do that for
the least interesting ninety percent of an application — forms, tables,
routing, focus, loading states, errors, hydration.

The distance between the two is not a feature list. It is three
technical commitments, and almost every item in this document follows
from them.

-   **Content DOM must be created once and updated in place.** The
    current renderer calls replaceChildren on every panel body during
    every kernel run, so focus, caret, scroll and selection are
    destroyed on each intent change and on each resize frame. No
    framework can be layered on top of that; it is a foundation problem,
    not a performance problem.

-   **The kernel must stay out of the content path.** A layout decision
    should write four numbers onto nodes that already exist. The moment
    a layout decision re-renders content, every subsequent feature —
    morphing, hydration, forms, caching — inherits that coupling.

-   **Determinism must be exact, not approximate.** A SHA-256 computed
    over floating-point scores produced by Math.exp cannot be
    bit-identical across JavaScript engines, let alone across a Rust
    port. Either the decision path uses integer arithmetic or the audit
    claim stays a claim.

Everything else — routing, hydration, DevTools, packaging — is
conventional engineering with known shapes and public reference
implementations. The three bets above are the ones that must be made
before more surface area is added, because each of them gets more
expensive to change later.

## What “end-to-end” has to mean

A framework earns the name when a developer can run one command, write
components, add routes, handle async data and forms, ship an accessible
page that renders without JavaScript, and deploy it — without adding a
second framework. That is the definition of done this plan is written
against. It is deliberately strict, because the alternative is a library
that calls itself a framework and loses every comparison on the second
question a buyer asks.

> A positioning note that affects the engineering: this should not be
> sold as a replacement for React. It is a deterministic layout and
> audit layer that can run on any renderer, with its own zero-dependency
> renderer when you want one. That framing keeps the door open to
> adopting React apps instead of asking them to migrate, and it is the
> only framing in which the audit story is the headline rather than a
> footnote.

# 2. Capability scorecard

Twenty capabilities a framework is expected to provide, scored against
the current commit. “Partial” means something exists but would not
survive contact with a real application.

## Part 1 — Authoring, rendering and layout

| **Capability**       | **What end-to-end requires**                           | **Current state**                                        | **Verdict** |
|----------------------|--------------------------------------------------------|----------------------------------------------------------|-------------|
| Authoring            | JSX/TSX, components, props, children, fragments        | Automatic JSX runtime, component functions, fragments    | **Partial** |
| Rendering and update | Create once, update in place, keyed lists              | renderInto → replaceChildren on every run                | **Missing** |
| Reactivity           | Signals, memos, effects, ownership, cleanup, batching  | Signal with subscriber set; effect() is a no-op stub     | **Partial** |
| State and data       | Async resources, stores, context, error states         | Signals only; no async primitive                         | **Missing** |
| Layout adaptation    | Per-container constraints, hard non-overlap            | Viewport-keyed rect swap; overlaps counted, not enforced | **Partial** |
| Styling              | Token pipeline, scoping, extraction, container queries | One CSS string inside build.ts                           | **Missing** |
| Forms                | Controlled inputs that keep caret and focus            | Impossible today: DOM is rebuilt per run                 | **Missing** |
| Accessibility        | Focus on morph, live regions, motion, contrast gate    | CSS reduced-motion, chip labels, 44px targets            | **Partial** |

Three of these are load-bearing and should be closed first, because
everything else assumes them: rendering, hydration and kernel exactness.
The rest can be sequenced. A verdict of “Partial” is not a compliment in
this table — it means the shape is right and the substance is missing,
which is the most expensive state to leave a subsystem in.

> Read the verdict column as a queue, not a score. The seven “Missing”
> rows in Part 1 are not seven projects; five of them collapse into one
> change — compiled bindings — because a rendering model that preserves
> DOM identity is what makes forms, styling and accessibility tractable
> at all. The other two are the async primitive and the token pipeline.

Every verdict above was reached by reading the module and running it,
not by reading the README. The rendering verdict comes from tracing
renderInto through applyOutput; the layout verdict from sweeping all
eight presets across container widths; the reactivity verdict from
calling effect() and observing that it registers nothing. Where a
docstring and the code disagreed, the code decided the score — which is
the standard any evaluator will apply.

## Part 2 — Platform, operations and ecosystem

| **Capability**     | **What end-to-end requires**                       | **Current state**                                           | **Verdict** |
|--------------------|----------------------------------------------------|-------------------------------------------------------------|-------------|
| Routing            | Routes, links, per-route envelopes, code splitting | None                                                        | **Missing** |
| Prerender          | Real HTML at build time                            | Envelope only; index.html has an empty div                  | **Partial** |
| Hydration          | Attach to existing DOM, never recreate             | None; client paints from scratch                            | **Missing** |
| Error handling     | Error boundaries, fallback UI, dev overlay         | Build-time throw only                                       | **Missing** |
| Dev server         | Fast rebuild, HMR, source maps, overlay            | Full rebuild, static serve, no HMR                          | **Partial** |
| DevTools           | Decision inspector, replay, attribution            | None                                                        | **Missing** |
| Testing            | Unit, golden vectors, DOM, E2E, visual             | Zero tests; the config includes a glob that matches nothing | **Missing** |
| Packaging          | Built dist, types, license, publish                | private:true, exports point at .ts, no license              | **Missing** |
| Kernel determinism | Bit-identical across engines, versioned            | In-process only; float path                                 | **Partial** |
| Kernel audit       | Authenticity, chaining, kernel version             | Integrity only; reseal defeats it                           | **Partial** |
| Interop            | Adopt inside an existing React app                 | None                                                        | **Missing** |
| Ecosystem          | Preset registry, validators, authoring tools       | A hardcoded array of 8 presets                              | **Missing** |

Four of these — testing, packaging, hydration and determinism — are the
ones a technical evaluator will check first, because they are cheap to
verify and expensive to fake. Each is addressed in a later section with
a concrete acceptance criterion.

# 3. Rendering: compile bindings, do not diff

The single most important architectural decision. The current model
builds a VNode tree, then throws it away and rebuilds the DOM on every
update. Two viable replacements exist, and the choice determines how
much work the rest of the framework costs.

## Option A: a keyed VDOM diff

Familiar, well-understood, and the wrong fit here. It costs eight to
twelve kilobytes before your own code, adds a permanent per-update
traversal, and — critically — abandons the fine-grained signal model the
runtime already commits to. You would be rebuilding React to avoid
React.

## Option B: compiled fine-grained bindings

The compiler turns each component into a static HTML template plus a
list of binding descriptors. At mount, the template is cloned once and
each dynamic expression gets its own tiny effect that writes directly to
a text node, an attribute, or a property. There is no tree at runtime
and nothing to diff. This is roughly two to three thousand lines and it
gives exact DOM preservation, which is the property the framework needs
and cannot fake.

> // source: \<div class="kpi"\>\<span\>{item().value}\</span\>\</div\>
>
> // compile-time output:
>
> const template = \`\<div class="kpi"\>\<span\>\</span\>\</div\>\`;
>
> function mount() {
>
> const root = template.cloneNode(true); // parsed once, cloned per
> instance
>
> const span = root.firstChild.firstChild; // resolved at compile time,
> no query
>
> createEffect(() =\> { span.data = String(item().value); });
>
> return root;
>
> }

Rules that make this work, and that should go into the contributor
guide:

-   **Static structure becomes a string.** Parsed once per component
    definition, cloned per instance. No createElement walks at mount.

-   **Dynamic text writes node.data.** Never textContent on a parent —
    that would destroy sibling nodes and any selection inside them.

-   **Dynamic attributes get one effect each.** Guarded: write only when
    the value differs from the live DOM value.

-   **Lists reconcile inside themselves.** A keyed reconcile scoped to
    one list, so an item update never touches its siblings or the panel
    around it.

-   **Components are plain functions, run once per mount.** No props
    diffing, because there is nothing to diff.

## The panel contract that follows

With bindings in place, the stage runtime gets dramatically simpler, and
the kernel is structurally prevented from touching content:

> function applyOutput(output, handle) {
>
> for (const panel of output.layout) {
>
> const node = panelNode(panel); // created once, keyed by panel.id
>
> node.style.left = \`${panel.rect.x}%\`; // four writes, children
> untouched
>
> node.style.top = \`${panel.rect.y}%\`;
>
> node.style.width = \`${panel.rect.w}%\`;
>
> node.style.height = \`${panel.rect.h}%\`;
>
> }
>
> // content never updates here. Content has its own signals.
>
> }

The renderer for a panel runs once, when the panel mounts. If a panel's
contentKey changes, swap the content signal — do not re-run the
renderer. That single rule preserves every piece of state a user cares
about: focus, caret, scroll offset, text selection, media playback, open
disclosure, half-typed form input.

## Morphing without fighting focus

Two constraints on the FLIP implementation. First, animate transform on
a wrapper, never left/top on a node that contains focus — moving a
focused element by layout triggers scroll-into-view jumps on some
browsers. Second, a panel that is about to exit should not be removed
while it contains the active element; move focus to the panel that
inherits its zone before starting the exit animation. Both are small,
and both are invisible until someone tries to use the product with a
keyboard.

# 4. Reactivity: finish the graph

Signals are the right primitive and the implementation is sound — a
getter, a setter, a subscriber set, Object.is equality. What is missing
is the graph around them. Right now effect() runs its function once and
returns a no-op dispose function, and it is exported as public API. Any
early adopter who imports it gets silence instead of reactivity, which
is worse than not shipping it.

## What has to exist

-   **Owner tree and disposal.** Every effect, memo and root has an
    owner; disposal walks children. Without it there is no cleanup path,
    and the current ResizeObserver is never disconnected — fine for a
    single-page demo, a leak in any application.

-   **createMemo.** Derived values with equality short-circuit. The
    Director output should be a memo over (intent, topology, context,
    geometry), which also gives you free change detection.

-   **batch().** Writes inside one tick coalesce into one effect pass.
    rAF batching at the stage level is too coarse for input latency;
    batching belongs in the graph.

-   **untrack().** Read a signal without subscribing. Needed the moment
    anyone writes imperative code that also reads reactive state.

-   **createResource.** The async primitive: { data, loading, error,
    refetch }. Without it every app hand-rolls loading and error states,
    and hand-rolled loading states are where layout shift comes back.

-   **createContext / useContext.** The stage handle, palette and kernel
    output all need to reach deep components without prop drilling.

-   **createStore.** A fine-grained proxy for nested objects, so a table
    row update does not invalidate the table.

## The shape of the core

> let Owner: Owner \| null = null;
>
> function createEffect(fn: () =\> void) {
>
> const o: Owner = { cleanups: [], children: [], disposed: false,
> parent: Owner };
>
> o.parent?.children.push(o);
>
> const prev = Owner;
>
> Owner = o;
>
> try { trackAndRun(fn, o); } // registers reads, re-runs on change
>
> finally { Owner = prev; }
>
> return () =\> dispose(o); // runs cleanups bottom-up
>
> }
>
> function onCleanup(fn: () =\> void) { Owner?.cleanups.push(fn); }

One design rule worth writing down: a signal write must never
synchronously re-enter the kernel. Kernel runs are scheduled, content
writes are synchronous. Mixing them produces feedback loops that are
very hard to debug — a morph changes a container size, which changes
geometry, which re-runs the kernel mid-morph.

# 5. Layout adaptation: key on the container, not the viewport

This is the second half of the kernel's job and the place where the
current design has the largest conceptual gap. Presets declare rect and
rectNarrow, and the solver chooses between them using viewport width.
But a panel is a box inside a stage, and the stage is often not the
viewport — it is a route, a modal, a sidebar, an embedded widget inside
someone else's dashboard.

The primitive should be the panel's own container width. That change
does three things at once: presets become reusable across container
sizes, adaptation becomes monotone per panel instead of all-or-nothing
per viewport, and the same preset can be embedded in a 400px widget and
a 1600px surface without a second definition.

> panels: [{ id: "side-rail",
>
> rects: [ // first match wins, widest first
>
> { minW: 900, rect: { x: 65, y: 17, w: 35, h: 55 } },
>
> { minW: 560, rect: { x: 62, y: 17, w: 38, h: 55 } },
>
> { minW: 0, rect: { x: 0, y: 61, w: 100, h: 19 } },
>
> ],
>
> minSize: { w: 240, h: 120 }, // hard floor; below this the panel drops
>
> }]

## Make the constraint real

solveLayout currently counts intersecting pairs and returns the number.
A hard constraint that only increments a counter is not a constraint —
and in the shipped catalog it already fails: at a 390px container,
FW-011 places side-rail at y 53–79 and bottom-drawer at 61–80, and
FW-014 places kpi-strip at 64–80 over side-rail at 70–81. Both are
invisible in audit because the build only ever prerenders at 1280×800.

The contract should be: solve returns either a valid layout or a
structured violation list, and the caller decides. In development,
throw. In production, run a deterministic repair — push the later panel
down by the declared gutter, or fall back to a declared stack preset —
and record what happened inside the envelope so the audit shows the
repair rather than hiding it.

> type SolveResult =
>
> \| { ok: true; panels: LayoutPanel[]; repairs: Repair[] }
>
> \| { ok: false; violations: Violation[] }; // overlap \|
> out-of-bounds \| under-min-size

## A preset linter is the cheapest quality gate you can build

One command, run in CI, that sweeps the whole matrix: every preset,
container widths from 320 to 1920 in 40px steps, both density settings,
both motion flags. Assert zero overlaps, every rect inside [0,100], no
panel under its declared minimum, and no gap larger than the declared
gutter policy. That is roughly forty lines of code and it would have
caught both defects above before they shipped.

# 6. Styling: tokens, not hex

Styling today is a single BASE_CSS string inside the build file plus one
user stylesheet. It is honest for a prototype and unusable as a
framework: no scoping, no extraction, no per-component styles, no
container queries, no theming beyond one palette.

The design constraint that matters most is this: presets must not
contain colors. They reference roles — surface, raised, border, text,
muted, accent, verified, warning, critical — and the palette maps roles
to values. Without that rule the catalog cannot be re-themed, and every
new brand becomes a fork of the catalog.

## What the style layer needs

-   **Token pipeline.** Palette → CSS custom properties on :root,
    already half-done. Add a build step that validates every palette:
    contrast ratio per foreground/background pair, and a hard failure
    below 4.5:1 for text and 3:1 for large text and UI borders. The
    contrast helper already exists in the demo app (src/lib/contrast.ts)
    — move it into the kernel and make the build fail on it.

-   **Compile-time CSS extraction.** A css tagged template or CSS
    modules, emitted to a real stylesheet at build time rather than
    injected at runtime. Keeps first paint correct and keeps the bundle
    small.

-   **Container queries for panel internals.** The browser can now adapt
    a panel's interior to the panel's own width. That removes an entire
    category of JavaScript from app code and pairs exactly with the
    container-keyed solver in section 5.

-   **Media preferences into context.** prefers-reduced-motion,
    prefers-contrast and prefers-color-scheme should be read at mount
    and written into the context vector, so the kernel's masks actually
    fire. Today reducedMotion only ever reaches the kernel if the app
    author types it, while CSS handles the real preference separately —
    two sources of truth that can disagree.

# 7. Events, forms and accessibility

Forms are the acid test for a rendering model. If a controlled input
loses its caret when a sibling panel moves, the framework is not usable
for anything transactional, which is exactly the domain the presets are
designed for — escalation, approval, refund workflows.

## The input guard

> // write the value only when the DOM has drifted from the signal
>
> createEffect(() =\> {
>
> const v = value();
>
> if (el.value !== v) el.value = v; // echo writes would jump the caret
>
> });

That four-line guard is the difference between a framework that handles
forms and one that does not. It only works if the element is never
recreated, which is why section 3 comes first.

## Events

Per-node addEventListener is acceptable at this scale, but with
persistent nodes it now requires cleanup on unmount — register the
remover through onCleanup. Add delegation for lists, and a small
modifier vocabulary (outside, once, prevent, stop) because every
application needs at least three of them and hand-rolling them in user
code is where bugs live.

## Accessibility is your differentiator, not a checklist

No generative-UI product handles the accessibility of a relayout,
because in most of them the layout is a stream of text and nobody
thought about it. Framekraft relocates panels, which is a far more
disruptive event for a screen-reader user than a new paragraph. Six
things, all cheap, all differentiating:

-   **Focus survives a morph.** If the focused element is inside a panel
    that moves, keep focus and keep the element on screen; if the panel
    exits, move focus to the panel that inherits its zone.

-   **Zone order is tab order.** The Z0–Z4 depths already encode reading
    order. Expose them as a roving tabindex so keyboard users can move
    between panels the way the design intends, instead of tabbing
    through every control in DOM order.

-   **Announce layout changes.** A relayout is the spatial equivalent of
    a route change. A polite live region saying “layout changed to
    Comparison Matrix, 4 panels” is the single highest-value
    accessibility feature you can ship.

-   **Live regions for content updates.** Panels whose content changed
    as a result of a kernel decision should be marked, or a
    screen-reader user experiences a silent rearrangement.

-   **Motion preference from the environment.** Read matchMedia at mount
    into context, and keep the CSS rule as the second line of defence
    rather than the only one.

-   **Target size and contrast enforced by the linter.** The chips
    already use 44px targets — good instinct. Make it a rule the build
    checks rather than a habit.

# 8. Routing and multiple surfaces

There is no routing, and the build cannot currently emit more than one
page: buildApp writes index.html and envelope.json inside the stage
loop, so with two stages configured the second silently overwrites the
first and the first bundle is orphaned. I reproduced this — two stages
in, one index.html out, pointing at the second bundle.

The fix is small and unlocks the rest: emit per-stage output
directories, each with its own HTML, its own envelope, and its own
code-split bundle.

> dist/
>
> assets/ shared chunks + framework runtime
>
> dashboard/index.html dashboard/envelope.json dashboard/route.js
>
> compare/index.html compare/envelope.json compare/route.js

## The unit should be a surface, not a page

Framekraft's real use case is an adaptive surface that may be a full
page, a route inside someone else's app, a modal, or an embedded widget.
Name the unit accordingly: a surface has an id, a catalog subset,
initial vectors, renderers and a sealed decision. A route is just a
surface mounted at a URL. That one abstraction makes the React-interop
story in section 12 fall out naturally, because mounting a surface into
an arbitrary host element is the same operation in every case.

Routing then needs the ordinary things: a manifest, a Link primitive
that intercepts navigation, scroll restoration, per-route data loading
through createResource, an error route, and a 404. None of it is novel;
all of it is required.

# 9. Prerender, hydration and the first-paint hole

This is the largest gap between the claim and the behaviour. The built
index.html contains a div with id stage and a JSON envelope. There is no
markup, no text, no headings. So the page has nothing to paint until
JavaScript runs, which means: no SEO, no useful first paint, and the
“zero layout shift by construction” claim is false — the document goes
from empty to a full layout, which is the definition of shift.

## Two fixes, both required

First, prerender real markup. The same VNode tree that renders in the
browser must render to an HTML string at build time, with the solved
rects inlined as styles. Then hydrate: walk the existing DOM, attach
bindings to the nodes that are already there, and never recreate them.
In development, count node replacements during hydration and fail the
build if the number is not zero — that assertion is the whole contract.

Second, split the envelope. Geometry is currently inside the sealed
input, so a phone resumes the 1280×800 layout and then jumps when the
ResizeObserver fires a rerun. I measured it: the same intent at 1280 and
at 390 produces different hashes (a04ea31c… versus 7fbf97e8…) and
different rects.

> Decision envelope (sealed, audited, viewport-independent)
>
> in: { u, d, c, catalogVersion, kernelVersion }
>
> out: { scores, selectedId, panels[], wire }
>
> Geometry projection (deterministic, computed per client, not sealed)
>
> in: { selectedId, panel, containerWidth, density }
>
> out: rect

The audit artifact becomes viewport-independent, which is what an
auditor actually wants — the decision, not the device. The client
recomputes geometry in microseconds from the sealed decision, so first
paint is correct on the device it is viewed on, and the client's
decision hash still equals the server's. A verifier recomputes geometry
from (decision, container) and checks the result against what was
rendered.

> Be honest about the trade-off in the documentation: geometry is no
> longer covered by the signature, because it is a pure function of the
> sealed decision and the container. If a deployment needs the rendered
> pixels to be attested too, seal the projection separately and label it
> as a projection, not a decision.

# 10. The determinism contract

This is the differentiator, so it deserves a written specification with
numbered rules and a conformance suite — not a paragraph in a README.
The current claim, “bit-for-bit on every platform”, cannot hold while
the decision path uses Math.exp and floating-point multiplication:
ECMAScript does not specify the bit-exactness of transcendental
functions, and a Rust port has no obligation to match V8's last mantissa
bit.

## Rules

-   **R1 — Integer decision path.** Affinities and vectors are stored as
    integers scaled by 10,000. Dot products are integer sums: six axes
    at 10⁴ × 10⁴ is 6×10⁸, comfortably inside int32. No float appears in
    the sealed computation.

-   **R2 — Selection is argmax with an explicit tie-break.** Equal
    scores resolve by catalog order, stated as a rule rather than
    inherited from sort stability.

-   **R3 — Softmax is display only.** Probabilities are computed for the
    readout, never for selection and never inside the hash.

-   **R4 — Canonical serialization.** Sorted keys at every depth,
    integers as integers, non-finite values rejected. The existing
    canonicalStringify is close; it needs to stop accepting floats in
    the decision path.

-   **R5 — Version everything.** The sealed payload carries kernel
    version, catalog version and axes version. A hash without a version
    is uninterpretable six months later, and cannot be replayed against
    a changed catalog.

-   **R6 — Chain the envelopes.** Each envelope carries prevHash. That
    turns a pile of seals into an append-only log: altering any
    historical decision breaks every subsequent hash, which gives
    tamper-evidence with no server and no key management. This is the
    feature nobody else has.

-   **R7 — Say what the seal proves.** A bare SHA-256 proves integrity,
    not origin. I resealed a tampered envelope with your own
    sealEnvelopeHash and it verified. Either add an HMAC for hosted
    deployments or state the limitation in the docs — reviewers find
    this in minutes, and it costs more credibility to be caught than to
    disclose.

-   **R8 — Draw the LLM boundary explicitly.** Anything
    non-deterministic resolves before the kernel: an intent adapter
    turns text or telemetry into vectors, and the vectors are what gets
    sealed. Replay re-runs the kernel from sealed vectors and never
    calls the model. That is how you get generative input with a
    reproducible decision.

> const Q = 10_000; // fixed point, four decimals
>
> const dotQ = (a: Int32Array, b: Int32Array) =\>
> a.reduce((s, v, i) =\> s + v \* b\[i\], 0); // \|s\| \< 6e8, exact in int32
>
> // selection: deterministic, no float, no transcendental
>
> let best = 0;
> for (let i = 1; i \< scores.length; i++)
> if (!masked\[i\] && scores\[i\] \> scores\[best\]) best = i;

This change is smaller than it looks and it pays three times: the hash
becomes genuinely reproducible, the Rust kernel becomes a mechanical
port, and the conformance suite becomes possible — a corpus of vectors
with expected integer scores and expected hashes, runnable against both
implementations.

## Scoring robustness

Two smaller defects in the same area. The score is multiplicative — s =
λ(a·u)(b·d)(g·c) + bias — so an all-zero data vector collapses every
preset to its bias; I measured five distinct values across eight
presets, meaning selection degenerates to catalog bias order. And masked
presets keep their softmax mass, so 19.3% of probability sat on masked
presets in my run and the confidence figure the auditor displays is
deflated.

Fix both by making the score additive over normalised axis
contributions, keeping the product as an optional interaction term,
renormalising probabilities across eligible presets only, and emitting
per-axis attribution. Attribution is nearly free and it is what an
auditor actually asks for: not “why this preset” but “monitoring
contributed 0.42, series 0.31, narrow viewport −0.05, bias 0.06”.

# 11. Tooling: dev server, DevTools, tests

## Dev server

The current one rebuilds everything on any file change and serves static
files. For a framework that is a competitive liability — React and Vite
set the expectation at sub-100ms updates with preserved state.
Requirements: incremental rebuild, hot replacement that keeps signal
state across an edit, an error overlay that names the failing stage file
and line, and source maps.

## DevTools is your best marketing asset

An overlay that shows the selected preset, the full score table with
per-axis attribution, every mask reason, the envelope hash and its chain
position, the morph delta set, and a paste-an-envelope replay box. For a
product whose value proposition is “you can see why the UI is like
this”, the inspector is not a developer convenience — it is the demo.
Ship it as a separate package so the production bundle stays at
seventeen kilobytes.

## The test pyramid, and what each layer must assert

| **Layer**      | **Scope**                                       | **Assertion that matters**                                                                        |
|----------------|-------------------------------------------------|---------------------------------------------------------------------------------------------------|
| Kernel unit    | score, mask, solve, morph, envelope             | Property tests for mask monotonicity and the τ→0 limit                                            |
| Golden vectors | 25–50 fixed inputs                              | Expected integer scores, selected preset and hash; any drift fails CI                             |
| Preset matrix  | Every preset × width 320–1920 × density × flags | Zero overlaps, all rects in bounds, no panel under its minimum size                               |
| DOM            | Mount, update, unmount                          | Node identity preserved across reruns; focus and caret survive; zero listener leaks after destroy |
| Hydration      | Prerendered HTML → hydrate                      | Zero node replacements; final DOM equals prerendered DOM at the canonical width                   |
| E2E            | Real browser                                    | Resume without recompute, morph completes, keyboard order matches zones, reduced motion respected |
| Visual         | 8 presets × 6 widths × 2 densities              | Perceptual diff within budget; catches the layout regressions unit tests cannot see               |

One test deserves to be named explicitly, because it protects the entire
architecture: after an intent change, the DOM node for a panel must be
the same object as before. If that assertion ever fails, the framework
has silently regressed to the current behaviour.

> const before = stage._\_debug.panelNode("side-rail");
>
> stage.setIntent({ comparison: 0.9 });
>
> assert.strictEqual(stage._\_debug.panelNode("side-rail"), before);

There are zero tests in the repository today, while several docstrings
refer to a golden-vector corpus “in the repo” that does not exist. Fix
the corpus or fix the sentences in the first week; a technical reviewer
checks exactly this, and it is the cheapest credibility you will ever
buy.

# 12. Packaging, distribution and interop

## Publishable package

Today package.json is private, exports point at TypeScript source files,
and the bin points at a dist file that is never built. Nobody outside
the repository can install this. The minimum:

-   **Build outputs.** dist/index.mjs, dist/jsx-runtime.mjs,
    dist/cli.mjs, plus .d.ts from tsc --emitDeclarationOnly. An exports
    map with the types condition first, sideEffects: false, and a files
    allowlist.

-   **A license.** Apache-2.0 is the better choice than MIT for a
    framework others embed, because of the explicit patent grant. No
    license file is a hard blocker in any company's evaluation, before a
    single line is reviewed.

-   **Release discipline.** Changesets, a changelog, semver, and 0.x
    versioning until the kernel contract freezes. Tag the exact commit
    whose envelopes the golden corpus was generated from.

-   **A create command.** npm create framekraft@latest with three
    templates: agent console, dashboard, marketing surface. The first
    five minutes decide adoption.

## Interop is the adoption wedge

The fastest route to a real user base is to let people adopt the kernel
without adopting the framework. Two small packages: a React component
that mounts a Framekraft surface into a ref'd div and hands back the
envelope, and a panel host that mounts an arbitrary DOM or React subtree
inside a Framekraft panel. That means a team can take one dashboard, get
the audit trail and the adaptive layout, and keep every other route on
React.

It also solves a positioning problem honestly. You are not asking anyone
to rewrite their application; you are offering them a layer that React
does not have. When the renderer is good enough, adoption converts
naturally rather than being demanded up front.

## Documentation worth writing

Four pages and nothing else until they are excellent: why deterministic
layout matters, the kernel contract (the rules in section 10), authoring
a surface, and authoring a preset. Plus one guide that matters more than
all of them — “migrate one screen in twenty minutes”.

# 13. Target architecture

A module map that keeps the kernel pure and puts every DOM dependency
behind the runtime boundary. The rule to enforce mechanically: nothing
under core/ may import from runtime/, reference window, or read a clock.

> src/
>
> core/ pure kernel: axes, score, mask, solve, morph, wire, envelope, sha256
>
> integer arithmetic, no DOM, no I/O, no clock ← conformance-tested
>
> compiler/ TSX → { template, bindings } (build time)
>
> runtime/ signals, owner, bindings, mount, hydrate, morph, focus
>
> router/ route manifest, surface mounting, links, scroll restoration
>
> style/ token layer, CSS extraction, contrast gate
>
> cli/ new, dev, build, audit, lint-presets
>
> interop/ react, vue adapters
>
> packages/
>
> framekraft/ core + runtime + cli
>
> @framekraft/devtools, @framekraft/react, create-framekraft

# 14. Roadmap

Four phases, each with an exit criterion you can test rather than
assert. Effort assumes two to three engineers; the estimates are
engineering time, not calendar time with other commitments.

| **Phase**             | **Scope**                                                                                                                                               | **Exit criterion**                                                                                                                                              | **Effort** |
|-----------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|------------|
| 0 — Truth and hygiene | Overlaps hard-fail; multi-stage build; force-preset bypass; effect() and destroy(); golden vectors; CI; license; publishable package                    | npm i framekraft works in an empty directory; CI green; lint-presets reports zero violations; no docstring claims an artifact that does not exist               | 2 weeks    |
| 1 — Rendering core    | Compiler and bindings; owner tree, memos, batching; panel DOM persistence; renderToString and hydrate; decision/geometry envelope split                 | A controlled input keeps focus and caret across intent changes, morphs and resize; the page has text with JS disabled; hydration reports zero node replacements | 6–8 weeks  |
| 2 — Framework surface | Routing and per-route envelopes; resources and error boundaries; styling pipeline with contrast gate; accessibility pass; DevTools overlay; HMR         | A five-route app with forms, tables and async data; Lighthouse accessibility ≥ 95; CLS 0 at every viewport                                                      | 8–10 weeks |
| 3 — Kernel depth      | Integer kernel and written contract; hash chaining; preset schema, validator and generator; LLM intent adapter; AG-UI/A2UI wire adapters; React interop | An outside developer authors a preset without reading framework source; a third party verifies a decision offline with a 30-line script                         | 8–12 weeks |
| 4 — Rust kernel       | Port against the frozen corpus; ship as optional WASM/napi for SSR throughput                                                                           | 10,000 golden vectors byte-identical; the TypeScript kernel becomes the reference oracle                                                                        | later      |

Phase 0 is not optional and should not be compressed. Everything after
it assumes a test harness exists, and every week spent building features
on top of untested constraints costs more than the week saved.

# 15. Definition of done for 1.0

Ship 1.0 when all of the following are true. This list is the contract
with yourself; publish it and hold to it.

-   A new project goes from npm create to a deployed page with no other
    framework.

-   Content DOM is created once and never recreated by a layout
    decision.

-   A controlled input survives intent changes, morphs, resizes and
    hydration without losing focus or caret.

-   The page renders meaningful HTML with JavaScript disabled, and
    hydration replaces zero nodes.

-   Every preset passes the matrix linter at every supported container
    width.

-   The decision path is integer-only, versioned, and reproducible
    across at least two independent implementations.

-   Envelopes chain, and tampering with any historical decision is
    detectable.

-   The documentation states precisely what the seal proves and what it
    does not.

-   Focus, tab order, live announcements and reduced motion are handled
    by the runtime, not by app authors.

-   Palette contrast is validated at build time and the build fails
    below threshold.

-   The production bundle stays under 25 KB gzipped for a real
    application.

-   Test coverage exists at all six layers, including visual regression
    per preset and width.

-   The package installs from npm with types, a license, and a
    changelog.

-   A React application can adopt one surface without rewriting anything
    else.

# 16. Scope discipline: what not to build

The risk in this project is not ambition, it is surface area. Each of
the following is a plausible next step that would consume a quarter and
add no defensibility.

-   **Do not build a VDOM diff.** It contradicts the signal model, costs
    size, and is the one thing React has already perfected.

-   **Do not chase CRUD and forms-heavy applications head-on.** React's
    ecosystem wins there and will keep winning. Own adaptive,
    agent-driven, auditable surfaces, then expand.

-   **Do not write a CSS engine.** Tokens plus container queries plus
    the platform cover it.

-   **Do not start the Rust kernel before the contract is frozen and the
    corpus exists.** You will port a moving target twice.

-   **Do not build a preset editor before the preset schema is stable.**
    A tool built on a schema that is still changing is a tool you throw
    away.

-   **Do not grow the catalog to fifty presets.** Eight tested presets
    beat fifty untested ones, and composition — presets that nest inside
    panels — is the real scaling answer.

-   **Do not call it a React alternative in the README.** It invites a
    comparison on React's terms and buries the one claim nobody else can
    make.

Each of these has a tempting justification, and each would be right in a
different project. Here they are wrong because the framework is one
architecture decision away from being defensible, and every quarter
spent on adjacent surface area is a quarter not spent making that
decision true.

# 17. Start here: the next ten tickets

Ordered, small, and each one independently shippable. The first four are
defects found by running the current code.

| **#** | **Ticket**                                            | **Acceptance**                                                                                    |
|-------|-------------------------------------------------------|---------------------------------------------------------------------------------------------------|
| 1     | Make overlap a hard failure with deterministic repair | lint-presets clean across 8 presets × widths 320–1920 × densities; FW-011 and FW-014 narrow fixed |
| 2     | Emit per-stage build output                           | Two configured stages produce two index.html and two envelopes; no orphan bundles                 |
| 3     | Record forced-preset overrides in the envelope        | A masked force writes override {by, reason}; the auditor surfaces it instead of hiding it         |
| 4     | Replace fabricated stage timings                     | Either measured, or labelled modelled in the readout; no constant presented as telemetry          |
| 5     | Add the golden-vector corpus and CI                   | 25 vectors, committed hashes, typecheck + lint + test + matrix + bundle budget on every PR        |
| 6     | Implement createEffect with an owner tree             | Cleanup test proves zero listener and observer leaks after destroy                                |
| 7     | Persist panel DOM across kernel runs                  | Node identity test passes across intent changes and resize                                        |
| 8     | renderToString plus hydrate                           | JS-disabled page contains panel text; hydration reports zero replacements                         |
| 9     | Move geometry out of the seal                         | Same decision at 1280 and 390 yields one hash and two correct layouts                             |
| 10    | License, package build, publish 0.1.0                 | npm i framekraft in an empty directory; new, dev and build all work                               |

Tickets one through five take roughly two weeks and convert the
repository from a prototype with claims into a project with a baseline.
That is the right first move, because every item in section 3 through
section 12 is easier to build once the harness exists to prove it works.

## The one thing that decides this

Of everything above, the audit chain is the part that cannot be copied
quickly. Deterministic layout is achievable by anyone willing to remove
a language model from the loop; a sealed, chained, offline-verifiable
record of why a UI became what it became is a property that takes a year
to retrofit and that no current framework or generative-UI product
offers. Build the renderer because you must, but spend your narrative
budget on the envelope.
