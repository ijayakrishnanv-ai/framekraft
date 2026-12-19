/**
 * Framekraft core — the Director. ONE entry point: runDirector(input).
 *
 * One deterministic pass: quantize → score (integer, attributed) → mask →
 * select (catalog-order tie-break) → seal → project → morph → wire. Same
 * input object ⇒ same Decision ⇒ same envelope hash, on every platform, at
 * every viewport. Geometry is projected AFTER the seal, per container — the
 * decision never carries a stage size.
 *
 * Honesty contract (build-plan ticket 4): timings are MEASURED with an
 * injected clock and labelled source:"measured". The v1 fabricated
 * stageTimings table (constants dressed as telemetry) is deleted; the only
 * budgets retained are the honest performance envelopes, labelled modelled.
 *
 * This module is the TS reference kernel: any second engine must reproduce
 * its envelope hashes bit-for-bit, and the golden corpus guards that.
 */

import { BUILTIN_PRESETS } from "./catalog";
import { sealEnvelope } from "./envelope";
import { planMorph } from "./morph";
import { scorePresets, selectPreset } from "./score";
import { solveLayout } from "./solve";
import type {
  Attribution,
  Decision,
  DirectorInput,
  DirectorOutput,
  LayoutPanel,
  StageTiming,
} from "./types";
import { emitWire } from "./wire";

type NowFn = () => number;
const defaultNow: NowFn =
  typeof performance !== "undefined" && typeof performance.now === "function"
    ? () => performance.now()
    : () => Date.now();

export interface RunOptions {
  /** Per-kind intrinsic pixel minimums — enables degrade-instead-of-clip. */
  propMins?: Record<string, { w: number; h: number }>;
  /** Layout the client is morphing from (defaults to empty first paint). */
  previous?: LayoutPanel[];
  /** Chain the new envelope after this one (decision-log continuity). */
  prevHash?: string | null;
  /** Geometry projection container; omit on pure server-side runs. */
  stage?: { width: number; height: number };
  /** Clock injection for tests; advisory timings only, never sealed. */
  now?: NowFn;
}

export function defaultDirectorInput(partial: Partial<DirectorInput> = {}): DirectorInput {
  return {
    u: { informational: 0, exploratory: 0, comparison: 0, transactional: 0, monitoring: 0 },
    d: { scalar: 0, list: 0, table: 0, series: 0, tree: 0, media: 0 },
    c: { narrowViewport: 0, touchInput: 0, lowDensity: 0, reducedMotion: 0, voice: 0 },
    temperature: 0.5,
    session: { blacklist: [], forcePresetId: null, canvasVersion: 1 },
    catalog: BUILTIN_PRESETS,
    ...partial,
  };
}

/** Honest performance envelopes — labelled modelled, never presented as telemetry. */
export const BUDGETS: StageTiming[] = [
  { stage: "tensor", label: "Tensor contraction + PQ lookup", us: 400, budgetUs: 400, source: "modelled" },
  { stage: "solver", label: "Spatial solve (Box projection)", us: 800, budgetUs: 800, source: "modelled" },
  { stage: "wire", label: "Wire compile (AG-UI/A2UI)", us: 1000, budgetUs: 1000, source: "modelled" },
];

export function runDirector(input: DirectorInput, options: RunOptions = {}): DirectorOutput {
  const now = options.now ?? defaultNow;
  const previous = options.previous ?? [];

  const t0 = now();
  const scoreInput = {
    u: input.u,
    d: input.d,
    c: input.c,
    temperature: input.temperature,
    blacklist: input.session.blacklist,
    forcePresetId: input.session.forcePresetId,
    // Deliberately no stageWidth: container fitness is a PROJECTION concern
    // (see solveLayout), so the sealed decision stays viewport-independent.
  };
  const scored = scorePresets(input.catalog, scoreInput);
  const t1 = now();

  const selected = selectPreset(input.catalog, scored, scoreInput);
  const t2 = now();

  // The sealed decision: WHAT, not WHERE. panels is the selected preset's
  // declarative panel list — geometry is projected from it per container.
  const attribution: Record<string, Attribution> = {};
  for (const row of scored.rows) if (row.attribution) attribution[row.code] = row.attribution;
  const decision: Decision = {
    u: input.u,
    d: input.d,
    c: input.c,
    temperature: input.temperature,
    session: input.session,
    catalog: input.catalog,
    scores: scored.rows,
    selectedId: selected?.code ?? null,
    panels: selected?.panels ?? [],
    attribution,
    overrides: scored.overrides,
  };

  const envelope = sealEnvelope(decision, options.prevHash ?? null);

  // Projection + morph + wire: client-side derivatives of the sealed decision.
  const stage = options.stage ?? { width: 1280, height: 800 };
  const solved = selected
    ? solveLayout(selected, input.c, stage.width, {
        propMins: options.propMins,
        stageHeight: stage.height,
      })
    : null;
  if (solved && !solved.ok) {
    // The solver never returns an overlapping layout; a failed solve means the
    // catalog itself is invalid — escalate loudly rather than paint garbage.
    throw new Error(
      `solve failed for ${selected?.code}: ${solved.violations.map(v => v.detail).join("; ")}`,
    );
  }
  const layout: LayoutPanel[] = solved?.panels ?? [];
  const t3 = now();
  const geometry: DirectorOutput["geometry"] = {
    stage,
    boxes: layout.map(p => ({ id: p.id, box: p.rect })),
  };
  if (solved?.ok && solved.dropped.length) geometry.dropped = solved.dropped;

  const morph = planMorph(previous, layout, input.c);
  const wire = emitWire(selected, layout, previous);

  const measured: StageTiming[] = [
    {
      stage: "tensor",
      label: "Tensor contraction + PQ lookup",
      us: Math.max(0, Math.round((t1 - t0) * 1000)),
      budgetUs: 400,
      source: "measured",
    },
    {
      stage: "solver",
      label: "Spatial solve (Box projection)",
      us: Math.max(0, Math.round((t3 - t2) * 1000)),
      budgetUs: 800,
      source: "measured",
    },
  ];
  const timings = [...measured, ...BUDGETS.filter(b => !measured.some(m => m.stage === b.stage))];

  return {
    decision,
    geometry,
    repairs: solved?.repairs ?? [],
    morph,
    wire,
    timings,
    totalUs: Math.max(0, Math.round((t3 - t0) * 1000)),
    envelopeHash: envelope.hash,
  };
}
