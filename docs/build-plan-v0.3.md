**FRAMEKRAFT**

**Build plan v0.3**

from this repository to the agreed structure

A full read of the repository at commit 63d6d93, compared line by line
against the finalised six-layer structure, with the change plan for
every module

Prepared by Jayakrishnan V · Framekraft · 17 December 2026

Author: Jayakrishnan V · github.com/ijayakrishnanv-ai/framekraft

> Scope read: 81 source files, roughly 10,500 lines across six areas.
> Every module below was read, and the verdicts are based on what the
> code does rather than what its comments claim. Two files in the
> working copy (domtest.mjs, stages/second.tsx) are test artefacts and
> are not part of the repository.

# 1. What this document is

The structure is settled: six layers, four of them owned by Framekraft
and two open to other developers. This document is the bridge between
that structure and the code that exists today. It answers three
questions for every part of the repository: what stays, what changes,
and what is removed.

It is written to be worked from, not read once. Section 4 is a
file-by-file migration map and is the operative part. Sections 5 and 6
give the order and the specifications for the modules that do not exist
yet.

## The repository as it stands

  -------------------------------------------------------------------------------------------
  **Area**                 **Files**   **Lines**   **What it is**
  ------------------------ ----------- ----------- ------------------------------------------
  framekraft/src/core      12          1,190       The kernel. Pure, no DOM, real and tested.

  framekraft/src/runtime   4           758         Signals, VNode, stage runtime, theming.
                                                   The renderer that rebuilds content.

  framekraft/src/cli       7           945         new, dev, build, audit, lint, verify,
                                                   golden. Works end to end.

  framekraft/tests         2           301         20 tests. Real, passing, too shallow.

  src                      28          4,010       React demo console: Playground, Auditor,
                                                   Studio, Catalog. Duplicates the kernel
                                                   server-side.

  api                      23          2,213       tRPC server, auth, logging, plus a second
                                                   copy of the director and the presets.

  contracts                4           222         Shared types for the demo\'s
                                                   frontend/backend boundary. Superseded by
                                                   core/types.ts.

  db                       4           136         Drizzle schema for demo users. Not
                                                   framework code.

  examples                 14          633         The Meridian demo app: config, stage, 11
                                                   panel renderers, content.

  docs                     1           909         The v0.1 plan, in markdown.
  -------------------------------------------------------------------------------------------

# 2. The delta against the agreed structure

Six layers, four owned. Here is where each one stands, and what the gap
actually is.

  ------------------------------------------------------------------------
  **Layer**    **Required**             **Gap in the current code**
  ------------ ------------------------ ----------------------------------
  1\. Kernel   Decide. Integer,         Floats throughout; geometry inside
               versioned, sealed,       the seal; no chain; solver is a
               dimension-agnostic       rect lookup; unused schema fields

  2\.          Three contracts ---      None exist. Props are a 320-line
  Registries   data, prop, motion ---   file in examples; motion is a
               versioned and lintable   prose field nothing reads; no data
                                        layer at all

  3\. Runtime  Compile to bindings;     No compiler. applyOutput rebuilds
               content mounted once;    every panel body each run. Legacy
               geometry written to      signal API still drives the stage
               existing nodes           

  4\. Envelope Sealed, chained,         Seals without versions, chains
               offline-verifiable,      nothing, and can be resealed after
               version-carrying         tampering

  5\. Tools    CLI, Studio, Auditor,    CLI is real and works. Studio
               vision check --- thin    exists only as a React page
               views over layers 1--4   talking to a duplicate kernel. No
                                        Auditor, no verifier tool

  6\. Domain   Catalogues authored per  One catalogue of eight presets,
  packs        domain, validated by the authored for a cinematic ops
               framework                console, not for ERP density
  ------------------------------------------------------------------------

> The single most important number here: 3,540 lines of kernel, runtime
> and CLI against 6,581 lines of demo application. The demo is nearly
> twice the framework. That ratio is the real reason the framework feels
> unfinished --- the effort has been going into a product that proves
> the kernel works, instead of into the layers that would make it a
> framework.

# 3. The three structural problems worth naming

Everything in section 4 follows from these. If they are not fixed first,
the rest of the plan is decoration.

## 3.1 Content is destroyed on every decision

\`applyOutput\` calls \`paintPanelContent\` for every panel on every
kernel run, and that function calls \`renderInto\`, which calls
\`replaceChildren\`. Under jsdom, one \`setIntent\` replaces the input
node and drops focus. This single behaviour forecloses forms, hydration
quality, scroll retention and any interactive surface. It is not a
performance issue; it is the absence of a renderer.

## 3.2 The kernel is not yet a value you can trust

Three defects compound: floating-point scoring means two engines can
disagree on the last bit; geometry is inside the sealed input, so a
phone resumes a desktop layout and never re-solves; and verification
proves integrity but not origin, because a tampered envelope can be
resealed with the project\'s own function. Each is small. Together they
mean the envelope cannot yet be the governance artefact the structure
depends on.

## 3.3 There are two kernels and one of them is untested

\`api/lib/director.ts\` (210 lines) and \`framekraft/src/core\` (107
lines plus modules) implement the same contract. The demo console runs
the copy that has no tests. Every change must be made twice or the two
drift, and a reader cannot tell which is authoritative. This is the
highest-value deletion in the repository.

# 4. The migration map

Every file, with its verdict. Keep means unchanged. Refactor means the
file survives with specified changes. Port means the idea moves into the
framework and the original is deleted. Delete means remove it. New means
it does not exist yet.

## 4.1 Kernel --- framekraft/src/core

  -------------------------------------------------------------------------------
  **File**         **Verdict**    **Change**
  ---------------- -------------- -----------------------------------------------
  axes.ts          **Keep**       No change. The axis order is the compatibility
                                  contract; freeze it and version it.

  sha256.ts        **Keep**       Correct against FIPS vectors. Add a test vector
                                  file so it stays correct.

  types.ts         **Refactor**   Add Box (replacing Rect), Track for motion,
                                  Envelope v2 with kernel/catalog/axes versions
                                  and prevHash, and a Mask override record.

  score.ts         **Refactor**   Integer arithmetic (Q = 10⁴), argmax with
                                  explicit tie-break, additive axis contributions
                                  with per-axis attribution, probabilities
                                  renormalised over eligible presets only.

  solve.ts         **Refactor**   Accept a Box and a container width per panel.
                                  Replace rect/rectNarrow with a rect ladder
                                  keyed on the panel\'s own container. Return a
                                  Result: valid layout or a structured violation
                                  list. Never return a layout with overlaps.

  morph.ts         **Refactor**   Keep the delta diff. Add tracks: per-panel
                                  keyframes with time, position, scale, opacity.
                                  This is the choreography plan the runtime
                                  executes.

  wire.ts          **Refactor**   Take the previous layout and emit removals as
                                  well as upserts. Today a consumer keeps panels
                                  the decision dropped.

  envelope.ts      **Refactor**   v2. Seal the decision only; compute geometry as
                                  a projection and verify it by recomputation.
                                  Include kernel, catalog and axes versions in
                                  the sealed payload.

  chain.ts         **New**        Hash chaining: each envelope carries prevHash.
                                  Plus verifyChain(envelopes) returning the first
                                  index that breaks.

  director.ts      **Refactor**   Delete stageTimings entirely, or measure it.
                                  Wire chain and attribution. Keep one entry
                                  point.

  lint.ts          **Refactor**   Add rules: minimum panel size, gap policy,
                                  motion amplitude and duration caps,
                                  composited-layer budget, declared modality on
                                  every panel. Exit non-zero on any violation.

  catalog.ts       **Refactor**   Keep as the seed catalogue for tests. The ERP
                                  catalogue becomes a separate domain pack, not
                                  an edit to this file.

  intent.ts        **Keep**       Becomes the rules-based adapter behind the
                                  intent interface. Keep the chips; they are good
                                  fixtures.

  attribution.ts   **New**        Per-axis contribution to each score, so the
                                  Auditor can say why a preset won rather than
                                  only that it did.
  -------------------------------------------------------------------------------

## 4.2 Runtime --- framekraft/src/runtime

  -------------------------------------------------------------------------------
  **File**         **Verdict**    **Change**
  ---------------- -------------- -----------------------------------------------
  signal.ts        **Refactor**   Keep the owner-tree graph. Delete the legacy
                                  signal()/subscribe API once stage.ts is ported.
                                  Add flushSync() --- the prerenderer needs it.

  vdom.ts          **Refactor**   Keep h() as the SSR and component shape. Add
                                  renderToString sharing the same templates as
                                  the client.

  bindings.ts      **New**        The compiled binding applier: text, attribute,
                                  property, class, style, event, keyed list, ref.
                                  One effect per binding, guarded writes.

  compiler/        **New**        Build-time TSX → { template, bindings }.
                                  Template parsed once, cloned per instance.
                                  Emits a manifest for the bundler.

  hydrate.ts       **New**        Walk prerendered DOM, attach bindings to
                                  existing nodes, count replacements and fail in
                                  dev if the count is not zero.

  motion.ts        **New**        Sample tracks on one rAF loop, write
                                  transforms, handle interruption by sampling
                                  current state and rebuilding the remainder.

  stage.ts         **Refactor**   The rewrite. applyOutput writes geometry only.
                                  Content mounts once and updates through its own
                                  bindings. Port to createSignal/createEffect.
                                  Keep destroy().

  theme.ts         **Keep**       Palette to CSS variables. Add a build-time
                                  contrast gate.
  -------------------------------------------------------------------------------

## 4.3 CLI --- framekraft/src/cli

  -------------------------------------------------------------------------------
  **File**         **Verdict**    **Change**
  ---------------- -------------- -----------------------------------------------
  index.ts         **Keep**       Add bench, doctor and registry commands. Fix
                                  the bin shebang in the package build.

  build.ts         **Refactor**   Prerender real markup via renderToString.
                                  Escape every interpolated string --- preset
                                  names and titles currently break out of the
                                  script tag and the meta attribute. Emit
                                  per-route directories (already fixed) plus a
                                  content hash per panel.

  dev.ts           **Refactor**   Hot replacement, an error overlay, source maps.
                                  Harden the path check to compare against outDir
                                  plus a separator.

  golden.ts        **Keep**       Works. Regenerate once after the integer change
                                  and tag the corpus with the kernel version.

  audit.ts         **Keep**       Works. Extend to verify chains and to print
                                  attribution.

  scaffold.ts      **Keep**       Works. Update the generated app to the new
                                  runtime.

  registry.ts      **New**        Validate prop, data and motion registries:
                                  declared modality, minimum size, text
                                  alternative, version compatibility. This is
                                  what stops third-party contributions from
                                  silently breaking the masks.
  -------------------------------------------------------------------------------

## 4.4 The demo application --- src/, api/, contracts/, db/

This is 6,581 lines that exist to demonstrate the kernel. Most of it
should go, and three ideas should be rescued first.

  -----------------------------------------------------------------------------------------
  **Area**                   **Verdict**    **Change**
  -------------------------- ----------- ------------------------------------------
  src/pages/Studio.tsx       **Port**       The palette composer with client-side contrast
                                            maths and preset derivation
                                            (FW-D\<palette\>-\<base\>) is a real design.
                                            Port the logic into the framework Studio; do
                                            not port the tRPC plumbing.

  src/pages/Auditor.tsx      **Port**       The score readout with reasons and the rollback
                                            control. Port as the devtools overlay; rebuild
                                            against the framework kernel.

  src/pages/Playground.tsx   **Port**       The intent controls and pipeline readout. Port
                                            as the Studio\'s live panel.

  src/ (remainder)           **Delete**     Landing, Home, Login, AuthLayout, tRPC
                                            provider, auth hook, shadcn components, logger.
                                            Not framework code.

  api/lib/director.ts        **Delete**     The duplicate kernel. This is the single
                                            highest-value deletion in the repository.

  api/lib/presets.ts         **Delete**     Duplicate catalogue. The framework catalogue is
                                            authoritative.

  api/framekraft-router.ts   **Delete**     The server that exists to serve the duplicate
                                            kernel.

  api/ (remainder)           **Delete**     Auth, cookies, kimi integration, logging, boot.
                                            Keep lib/logger.ts in a branch if the logging
                                            pattern is wanted later.

  contracts/                 **Delete**     Superseded by core/types.ts. Two type
                                            definitions for one contract is how drift
                                            starts.

  db/                        **Delete**     Drizzle schema for demo users. Nothing in the
                                            framework needs a database.

  examples/basic             **Refactor**   Keep as the canonical example. Rewrite the
                                            stage against the new runtime, and move the
                                            eleven renderers into the prop registry where
                                            they belong.
  -----------------------------------------------------------------------------------------

> Before deleting, tag the commit. The Studio and Auditor pages contain
> design decisions that took real work, and you will want to read them
> again when you build the real ones.

# 5. Build sequence

Six phases, each with a test that has to pass before the next begins.
Estimates assume one developer with AI assistance, which is the honest
assumption given how this repository was made.

  -----------------------------------------------------------------------------
  **Phase**   **Work**                  **Exit test**               **Weeks**
  ----------- ------------------------- --------------------------- -----------
  1\.         Compiler, bindings, keyed An input keeps focus, caret 5
  Renderer    lists; stage rewritten on and selection across 1,000
              the new graph; content    intent changes; node
              mounts once               identity preserved

  2\. Kernel  Integer path,             Same decision at 390 and    3
              attribution, Box solver,  1440 yields one hash and
              hard-fail overlaps,       two correct layouts; tamper
              envelope v2, chain,       at record 400 breaks at 400
              verifier

  3\. Static  renderToString, per-route JS-disabled page is         3
              prerender, hydration with complete; hydration reports
              zero replacements,        zero replacements;
              escaping, zero-JS mode    injection probe passes

  4\. Prop    The five-field            A prop written by someone   4
  contract    declaration, registry     else cannot break
              lint, the twelve props    reduced-motion or contrast
              rebuilt inside the
              framework

  5\. Domain  ERP catalogue: ten to     Ten real ERP screens built  5
  pack        fifteen archetypes, dense without touching core/
              and keyboard-first, plus
              the Studio as a view over
              the same JSON

  6\. Proof   A second catalogue for a  Second domain works with no 4
              different domain; Auditor kernel changes; a visual
              as verifier; vision check finding is reproducible
              at build time             from its envelope
  -----------------------------------------------------------------------------

Twenty-four weeks to the point where the word framework is defensible.
Phases 1 and 2 can run in parallel if there are two people, because they
touch different halves of the codebase.

# 6. Specifications for the modules that do not exist

## 6.1 The compiler

Build-time only. Input: a TSX module. Output: a template string, a
binding list, and a manifest entry. Runtime never parses JSX.

> // source: \<div
> class=\"kpi\"\>\<span\>{item().value}\</span\>\<button
> on:click={inc}\>+\</button\>\</div\>
>
> template = \`\<div
> class=\"kpi\"\>\<span\>\</span\>\<button\>+\</button\>\</div\>\`
>
> bindings = \[
>
> { path: \[0,0\], kind: \"text\", expr: () =\> item().value },
>
> { path: \[0,1\], kind: \"event\", name: \"click\", expr: () =\> inc },
>
> \]

Eight binding kinds, and no more: text, attribute, property, class,
style, event, list, ref. A feature that does not fit one of the eight is
a design problem, not a missing kind.

## 6.2 The binding runtime

> interface RenderNode {
>
> setProp(name: string, value: unknown): void; // guarded: write only on
> change
>
> setText(value: string): void;
>
> setGeometry(box: Box): void; // the only layout write
>
> on(event: string, fn: EventListener): () =\> void;
>
> dispose(): void;
>
> }

Targeting this interface rather than HTMLElement is what keeps a second
renderer possible: DOM today, React host and WebGPU later, without
touching bindings or the kernel.

## 6.3 The three registries

> type PropDecl = {
>
> kind: string;
>
> accepts: Schema; // data shape it can render
>
> minSize: { w: number; h: number };
>
> modality: (\"TEXT\"\|\"MOTION\"\|\"VIDEO\"\|\"AUDIO\")\[\];
>
> textAlternative: (data) =\> string;
>
> fallback: string; // kind to use when data does not fit
>
> version: string;
>
> };
>
> // DataSource: (descriptor) =\> { topology: DataVector, records:
> unknown }
>
> // MotionRecipe: (params) =\> Track\[\] with amplitude, duration, loop
> caps

One rule governs all three: an extension may never change a decision. A
data source changes what exists before the decision; a prop changes how
it looks after; a motion changes how it moves. None changes which preset
wins.

## 6.4 The envelope, version 2

> type Envelope = {
>
> v: 2;
>
> kernel: string; catalog: string; axes: number;
>
> decision: { descriptor, scores, selectedId, panels, attribution }; //
> sealed
>
> geometry?: Projection; // recomputed per client, verified by
> recomputation
>
> content: Record\<string, string\>; // panel id -\> content hash
>
> prevHash: string \| null;
>
> hash: string;
>
> };

The verifier is a separate, dependency-free script under forty lines. If
it needs the framework to run, it is not a verifier.

# 7. Scope guard

The risk in this project is not ambition, it is surface area. Each item
below is a plausible next step that would consume a quarter and add no
defensibility.

-   **No 3D canvas.** Keep the one-day Box abstraction so a spatial
    renderer stays possible, and build a model3d panel only when a
    screen needs one.

-   **No infrastructure manager.** Run on an existing edge platform
    until fifty customers exist.

-   **No second kernel.** One implementation, one corpus, one oracle.

-   **No Studio before the preset schema is stable.** A tool built on a
    moving schema is a tool you rebuild.

-   **No three npm packages.** One install, three registries, subpath
    exports.

-   **No new presets until the renderer is fixed.** More arrangements of
    content that cannot hold focus is more of the same problem.

# 8. Risks

  -----------------------------------------------------------------------
  **Risk**       **Why it bites**           **Mitigation**
  -------------- -------------------------- -----------------------------
  The demo keeps It is more fun than the    Freeze src/ and api/ at the
  winning the    renderer and produces      tag; no new demo features
  hours          visible progress           until phase 1 passes

  Two reactivity Doubles every later        Phase 1 ends with the legacy
  models         change; the shipped one is API deleted, not deprecated
                 the older one

  Hash churn     Every envelope made before Land phase 2 before any
                 the integer path becomes   envelope leaves the machine
                 invalid

  Prop ecosystem Third-party props without  Registry lint is a build gate
  fragments      declared modality silently from phase 4 onward
                 break masks

  ERP pressure   Real delivery dates will   The ERP screens are phase
                 push the framework aside   5\'s exit test; they are the
                                            same work, not competing work

  One maintainer Every unowned module is    Delete aggressively; the
                 negative value             migration map removes more
                                            than it adds
  -----------------------------------------------------------------------

# 9. What done looks like

The plan has worked when all of these are true and testable.

-   A screen keeps its state through any number of decisions, and a test
    proves it across a thousand.

-   One decision, one hash, any viewport --- and a geometry that is
    correct on the device it is viewed on.

-   A third party verifies a decision offline with a script that does
    not import the framework.

-   A page renders completely without JavaScript, and hydration replaces
    nothing.

-   A prop contributed by someone else cannot break reduced-motion,
    contrast or the layout contract.

-   Ten ERP screens are built from the catalogue without touching the
    kernel.

-   A second domain builds a convincing catalogue in a weekend, also
    without touching the kernel.

-   The repository is smaller than it is today, and every file in it is
    read by someone.

## The first commit

Not the compiler. Delete \`api/lib/director.ts\` and the four files that
depend on it, tag the demo, and write the failing test that asserts a
panel\'s DOM node survives an intent change. That test is the whole plan
in one assertion: everything after it is making it pass.
