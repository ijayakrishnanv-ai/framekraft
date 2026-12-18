/**
 * Framekraft core — the integer decision path (R1) + per-axis attribution.
 *
 * Why integers: two engines (TS today, Rust/WASM later) must reproduce a
 * decision bit-for-bit. Floats disagree on the last bit across platforms;
 * integers do not. So the ENTIRE scored path runs on a Q = 10⁴ lattice:
 *
 *   quantize:        xQ = round(clamp01(x) · Q)          (Q = 10⁴)
 *   per-axis:        (a·u)Q = Σ aᵢQ·uᵢQ ≤ 5·10⁸           (5 axes × Q²)
 *   normalize:       auN = floor(auQ / 100)              (≈ Q-scale)
 *   composite:       prod = floor(auN · bdN / Q)
 *   context gate:    gateQ = floor((Q + 3·floor(gcQ/100)) / 4)   (¼ + ¾·gc)
 *   gated:           gated = floor(prod · gateQ / Q)
 *   score:           sQ = floor(gated · λQ / Q) + biasQ
 *
 * Worst-case magnitudes stay below 2⁵³ ≈ 9·10¹⁵ at every stage: auQ ≤ 5·10⁸
 * (5 axes × Q²); auN·bdN ≤ 3·10¹³; prod ≤ 3·10⁹; prod·gateQ ≤ 3·10¹³;
 * gated·λQ ≤ 3·10¹³·λQ, so for any catalog with λ ≤ 100 the score fits
 * comfortably. The staged floors divide by 100 or Q before each next
 * multiply, keeping the bound unconditional for any quantized affinity.
 *
 * Per-axis attribution records aᵢ·uᵢ per axis (the same products that sum to
 * auQ), so the Auditor can say WHY a preset won, not only that it did.
 */

import { CONTEXT_AXES, DATA_AXES, INTENT_AXES } from "./axes";

/** Quantization lattice: all scores live on integer multiples of 1/Q. */
export const Q = 10_000;

/** clamp01 → Q-scale integer. */
export function q(v: number): number {
  return Math.round(Math.min(1, Math.max(0, v)) * Q);
}

export interface QuantizedAffinity {
  lambdaQ: number;
  biasQ: number;
  aQ: Record<string, number>;
  bQ: Record<string, number>;
  gQ: Record<string, number>;
}

/** Quantize a preset's float affinity once; scoring reuses the lattice. */
export function quantizeAffinity(p: {
  affinity: { lambda: number; bias: number; a: Record<string, number>; b: Record<string, number>; g: Record<string, number> };
}): QuantizedAffinity {
  return {
    lambdaQ: Math.round(p.affinity.lambda * Q),
    biasQ: Math.round(p.affinity.bias * Q),
    aQ: quantizeVector(p.affinity.a, INTENT_AXES),
    bQ: quantizeVector(p.affinity.b, DATA_AXES),
    gQ: quantizeVector(p.affinity.g, CONTEXT_AXES),
  };
}

export function quantizeVector(v: Record<string, number>, keys: readonly string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of keys) out[k] = q(v[k] ?? 0);
  return out;
}

export interface ScoreTerms {
  /** Integer score on the Q lattice: s = sQ / Q. */
  sQ: number;
  /** Quantized composite terms + per-axis products, for attribution and tests. */
  auQ: number;
  bdQ: number;
  gcQ: number;
  gateQ: number;
  attribution: {
    intent: Record<string, number>;
    data: Record<string, number>;
    context: Record<string, number>;
  };
}

/**
 * The integer core: quantized affinity × quantized input vectors → integer
 * score + full attribution. This function (with q() and quantizeAffinity) is
 * the complete arithmetic the standalone verifier re-implements — nothing else
 * in the kernel is allowed to influence WHICH preset wins.
 */
export function scoreTerms(
  aff: QuantizedAffinity,
  uQ: Record<string, number>,
  dQ: Record<string, number>,
  cQ: Record<string, number>,
): ScoreTerms {
  let auQ = 0;
  let bdQ = 0;
  let gcQ = 0;
  const intentAttr: Record<string, number> = {};
  const dataAttr: Record<string, number> = {};
  const contextAttr: Record<string, number> = {};

  for (const k of INTENT_AXES) {
    const prod = aff.aQ[k] * uQ[k];
    intentAttr[k] = prod;
    auQ += prod;
  }
  for (const k of DATA_AXES) {
    const prod = aff.bQ[k] * dQ[k];
    dataAttr[k] = prod;
    bdQ += prod;
  }
  for (const k of CONTEXT_AXES) {
    const prod = aff.gQ[k] * cQ[k];
    contextAttr[k] = prod;
    gcQ += prod;
  }

  const auN = Math.floor(auQ / 100);
  const bdN = Math.floor(bdQ / 100);
  const gcN = Math.floor(gcQ / 100);
  const prod = Math.floor((auN * bdN) / Q);
  const gateQ = Math.floor((Q + 3 * gcN) / 4);
  const gated = Math.floor((prod * gateQ) / Q);
  const sQ = Math.floor((gated * aff.lambdaQ) / Q) + aff.biasQ;

  return {
    sQ,
    auQ,
    bdQ,
    gcQ,
    gateQ,
    attribution: { intent: intentAttr, data: dataAttr, context: contextAttr },
  };
}
