/**
 * Framekraft core — integer scoring, masking, selection (v0.3).
 *
 * The scored path is 100% integer (attribution.ts): affinity and input
 * vectors are quantized to the Q = 10⁴ lattice once per run, scores are
 * integer lattice values, and selection is argmax with an EXPLICIT catalog-
 * order tie-break (strict `>` while scanning — the first maximal row wins,
 * deterministically, on every engine).
 *
 * Probabilities are display-only: softmax with τ floored at 0.02, computed
 * with Math.exp, renormalized over ELIGIBLE presets only (masked rows get
 * p = 0 and are excluded from the normalizer). Math.exp never crosses the
 * seal — the sealed score is the integer sQ.
 *
 * Masking is a hard schema-compatibility decision with reasons, and session
 * overrides (force/blacklist) are recorded as MaskOverride rows so the
 * Auditor can show who touched the ranking.
 *
 * Testing: pure functions — ranking stability, tie-break order, mask
 * monotonicity, integer-path invariants (all s are integers on the lattice).
 */

import { CONTEXT_AXES, DATA_AXES, INTENT_AXES } from "./axes";
import { quantizeAffinity, quantizeVector, scoreTerms } from "./attribution";
import type {
  Attribution,
  ContextVector,
  DataVector,
  IntentVector,
  MaskOverride,
  PresetDefinition,
  ScoreBreakdown,
} from "./types";

export interface ScoreInput {
  u: IntentVector;
  d: DataVector;
  c: ContextVector;
  temperature: number;
  blacklist: string[];
  forcePresetId?: string | null;
  /** Container width — required for C_k (minStageWidth) masks to fire. */
  stageWidth?: number;
}

/** What scorePresets returns: the rows plus any overrides the session applied. */
export interface ScoredCatalog {
  rows: ScoreBreakdown[];
  overrides: MaskOverride[];
}

/**
 * Hard schema compatibility M_k(d, c) ∈ {0,1} with a human-readable reason.
 * Dimension-agnostic by constitution: masking depends ONLY on the input
 * vectors (d, c) — a narrow viewport is signalled through c.narrowViewport,
 * never through raw pixels, so one decision hashes identically at 390 and
 * 1440. The px-level minStageWidth gate lives at projection time (solve.ts).
 */
export function maskPreset(
  p: PresetDefinition,
  d: DataVector,
  c: ContextVector,
  stageWidth?: number,
): { masked: boolean; reason?: string } {
  if (p.requires) {
    for (const [axis, min] of Object.entries(p.requires)) {
      if ((d[axis as keyof DataVector] ?? 0) < min) {
        return { masked: true, reason: `M_k(d)=0 — requires d.${axis} ≥ ${min}` };
      }
    }
  }
  // C_k: a preset that declares a minimum stage width is not renderable below
  // it. Callers that know the width must pass it — the linter and the runtime
  // both do; a bare unit test may omit it and only exercises the data gates.
  if (p.minStageWidth && stageWidth !== undefined && stageWidth < p.minStageWidth) {
    return { masked: true, reason: `C_k violated — min stage width ${p.minStageWidth}px` };
  }
  if (c.reducedMotion >= 0.6 && p.modality.includes("MOTION")) {
    return { masked: true, reason: "reduced-motion fallback — MOTION channel locked" };
  }
  if (c.voice >= 0.6 && p.modality.includes("VIDEO")) {
    return { masked: true, reason: "voice modality — visual-first VIDEO preset" };
  }
  return { masked: false, reason: undefined };
}

export function scorePresets(presets: PresetDefinition[], input: ScoreInput): ScoredCatalog {
  // Quantize the input vectors once — they are shared by every preset.
  const uQ = quantizeVector(input.u, INTENT_AXES);
  const dQ = quantizeVector(input.d, DATA_AXES);
  const cQ = quantizeVector(input.c, CONTEXT_AXES);

  const rows: ScoreBreakdown[] = presets.map(p => {
    const quant = quantizeAffinity(p);
    const terms = scoreTerms(quant, uQ, dQ, cQ);
    const attribution: Attribution = {
      intent: terms.attribution.intent,
      data: terms.attribution.data,
      context: terms.attribution.context,
      gateQ: terms.gateQ,
      lambdaQ: quant.lambdaQ,
      biasQ: quant.biasQ,
      totalQ: terms.sQ,
    };
    const mask = maskPreset(p, input.d, input.c, input.stageWidth);
    const blacklisted = input.blacklist.includes(p.code);
    return {
      code: p.code,
      name: p.name,
      s: terms.sQ,
      p: 0, // filled below, over eligible rows only
      masked: mask.masked || blacklisted,
      maskReason: blacklisted ? "blacklisted by session override" : mask.reason,
      overridden: blacklisted || input.forcePresetId === p.code,
      attribution,
    };
  });

  // Display-only softmax, renormalized over ELIGIBLE presets only (R3).
  const eligibleIdx: number[] = [];
  for (let i = 0; i < rows.length; i++) if (!rows[i].masked) eligibleIdx.push(i);
  if (eligibleIdx.length) {
    const tau = Math.max(0.02, input.temperature);
    // Scores are integer Q-scaled (order 10^7), so raw differences must be
    // normalised to the observed span before the exponent — otherwise every
    // softmax saturates to 1.0/0.0 and the confidence column means nothing.
    // tau is then "sharpness across the eligible range": small tau = sharp.
    const sMax = Math.max(...eligibleIdx.map(i => rows[i].s));
    const sMin = Math.min(...eligibleIdx.map(i => rows[i].s));
    const span = sMax - sMin || 1;
    let sum = 0;
    const exps = new Map<number, number>();
    for (const i of eligibleIdx) {
      const e = Math.exp((rows[i].s - sMax) / span / tau);
      exps.set(i, e);
      sum += e;
    }
    for (const i of eligibleIdx) rows[i].p = exps.get(i)! / sum;
  }

  const overrides: MaskOverride[] = [];
  for (const code of input.blacklist) {
    overrides.push({ presetId: code, action: "blacklist", by: "operator", reason: "session blacklist" });
  }
  if (input.forcePresetId) {
    overrides.push({
      presetId: input.forcePresetId,
      action: "force",
      by: "operator",
      reason: "session forcePresetId",
    });
  }
  return { rows, overrides };
}

/**
 * Selection: force wins outright; otherwise argmax over unmasked rows with an
 * explicit catalog-order tie-break — strict `>` while scanning, so the first
 * maximal row in catalog order wins deterministically on any engine (R2).
 */
export function selectPreset(
  presets: PresetDefinition[],
  scored: ScoredCatalog,
  input: ScoreInput,
): PresetDefinition | null {
  if (input.forcePresetId) {
    return presets.find(p => p.code === input.forcePresetId) ?? null;
  }
  let best: ScoreBreakdown | null = null;
  for (const row of scored.rows) {
    if (row.masked) continue;
    if (!best || row.s > best.s) best = row;
  }
  return best ? (presets.find(p => p.code === best!.code) ?? null) : null;
}
