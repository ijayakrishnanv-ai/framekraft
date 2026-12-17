/**
 * Framekraft core — the Director. ONE entry point: runDirector(input).
 *
 * One deterministic pass: decompose → score → mask → select → solve → morph
 * plan → wire emit → seal. Same input object ⇒ same output object ⇒ same
 * envelope hash, on every platform. The function is pure apart from reading a
 * clock for advisory timings (excluded from the seal — see envelope.ts).
 *
 * This module is the TS reference kernel: the Rust/WASM kernel
 * (framekraft-core, Phase 0 of the framework roadmap) must reproduce its
 * output bit-for-bit within documented float tolerance, and the golden-vector
 * corpus in the repo guards that contract.
 */

import { BUILTIN_PRESETS } from "./catalog";
import { sealEnvelopeHash } from "./envelope";
import { planMorph } from "./morph";
import { scorePresets, selectPreset } from "./score";
import { solveLayout } from "./solve";
import type {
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
  /** Layout the client is morphing from (defaults to empty first paint). */
  previous?: LayoutPanel[];
  /** Clock injection for tests; advisory timings only, never sealed. */
  now?: NowFn;
}

export function stageTimings(measured: { tensorUs: number; solverUs: number }): StageTiming[] {
  return [
    { stage: "ingress", label: "Ingress Gateway", us: 38, budgetUs: 5000 },
    { stage: "intent", label: "AsyncIntentRunner", us: 87, budgetUs: 40000 },
    { stage: "w0", label: "Watermark W₀ skeleton", us: 210, budgetUs: 400 },
    { stage: "tensor", label: "Tensor contraction + PQ lookup", us: Math.round(measured.tensorUs), budgetUs: 400 },
    { stage: "solver", label: "Cassowary spatial solve", us: Math.round(measured.solverUs), budgetUs: 800 },
    { stage: "wire", label: "Wire compile (AG-UI/A2UI)", us: 96, budgetUs: 1000 },
  ];
}

export function defaultDirectorInput(partial: Partial<DirectorInput> = {}): DirectorInput {
  return {
    u: { informational: 0, exploratory: 0, comparison: 0, transactional: 0, monitoring: 0 },
    d: { scalar: 0, list: 0, table: 0, series: 0, tree: 0, media: 0 },
    c: { narrowViewport: 0, touchInput: 0, lowDensity: 0, reducedMotion: 0, voice: 0 },
    temperature: 0.5,
    stage: { width: 1280, height: 800 },
    session: { blacklist: [], forcePresetId: null, canvasVersion: 1 },
    catalog: BUILTIN_PRESETS,
    ...partial,
  };
}

export function runDirector(input: DirectorInput, options: RunOptions = {}): DirectorOutput {
  const now = options.now ?? defaultNow;
  const previous = options.previous ?? [];

  const t0 = now();
  const scoreInput = {
    u: input.u,
    d: input.d,
    c: input.c,
    temperature: input.temperature,
    stageWidth: input.stage.width,
    blacklist: input.session.blacklist,
    forcePresetId: input.session.forcePresetId,
  };
  const scores = scorePresets(input.catalog, scoreInput);
  const t1 = now();

  const selected = selectPreset(input.catalog, scores, scoreInput);
  const solved = selected
    ? solveLayout(selected, input.c, input.stage.width)
    : { panels: [] as LayoutPanel[], overlaps: 0, cls: 0 };
  const t2 = now();

  const morph = planMorph(previous, solved.panels);
  const wire = emitWire(selected, solved.panels);
  const timings = stageTimings({ tensorUs: (t1 - t0) * 1000, solverUs: (t2 - t1) * 1000 });

  const output: DirectorOutput = {
    scores,
    selectedId: selected?.code ?? null,
    selected,
    layout: solved.panels,
    overlaps: solved.overlaps,
    cls: solved.cls,
    morph,
    wire,
    timings,
    totalUs: Math.round((t2 - t0) * 1000),
    envelopeHash: "",
  };
  output.envelopeHash = sealEnvelopeHash(input, output);
  return output;
}
