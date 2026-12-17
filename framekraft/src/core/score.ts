/**
 * Framekraft core — CP rank-1 tensor scoring + masking (port of the
 * reference Director, api/lib/director.ts).
 *
 * s_k = λ (a·u)(b·d)(g·c) + b_k, with the context gate offset
 * (0.25 + 0.75·g·c) so a neutral context vector degrades to intent ×
 * topology ranking instead of collapsing to bias order. Softmax temperature
 * τ (floored at 0.02) produces the selection probabilities; τ→0 approaches
 * argmax. Masking is a hard schema-compatibility bitmask with reasons.
 *
 * Testing: pure functions — property-test ranking stability, mask
 * monotonicity, and the τ→0 argmax limit against the frozen TS oracle.
 */

import { CONTEXT_AXES, DATA_AXES, INTENT_AXES } from "./axes";
import type {
  ContextVector,
  DataVector,
  IntentVector,
  PresetDefinition,
  ScoreBreakdown,
} from "./types";

const dot = (a: Record<string, number>, b: Record<string, number>, keys: readonly string[]) => {
  let s = 0;
  for (const k of keys) s += (a[k] ?? 0) * (b[k] ?? 0);
  return s;
};

export interface ScoreInput {
  u: IntentVector;
  d: DataVector;
  c: ContextVector;
  temperature: number;
  stageWidth: number;
  blacklist: string[];
  forcePresetId?: string | null;
}

/** Hard schema compatibility M_k(d, c) ∈ {0,1} with a human-readable reason. */
export function maskPreset(
  p: PresetDefinition,
  d: DataVector,
  c: ContextVector,
  stageWidth: number,
): { masked: boolean; reason?: string } {
  if (p.requires) {
    for (const [axis, min] of Object.entries(p.requires)) {
      if ((d[axis as keyof DataVector] ?? 0) < min) {
        return { masked: true, reason: `M_k(d)=0 — requires d.${axis} ≥ ${min}` };
      }
    }
  }
  if (p.minStageWidth && stageWidth > 0 && stageWidth < p.minStageWidth) {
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

export function scorePresets(presets: PresetDefinition[], input: ScoreInput): ScoreBreakdown[] {
  const rows = presets.map(p => {
    const au = dot(p.affinity.a, input.u, INTENT_AXES);
    const bd = dot(p.affinity.b, input.d, DATA_AXES);
    const gcRaw = dot(p.affinity.g, input.c, CONTEXT_AXES);
    const gc = 0.25 + 0.75 * gcRaw;
    const affinityDot = au * bd * gc;
    const s = p.affinity.lambda * affinityDot + p.affinity.bias;
    return { p, s, affinityDot };
  });

  const tau = Math.max(0.02, input.temperature);
  const expMax = Math.max(...rows.map(r => r.s / tau));
  const exps = rows.map(r => Math.exp(r.s / tau - expMax));
  const sum = exps.reduce((a, b) => a + b, 0);

  return rows.map((r, i) => {
    const mask = maskPreset(r.p, input.d, input.c, input.stageWidth);
    const blacklisted = input.blacklist.includes(r.p.code);
    return {
      code: r.p.code,
      name: r.p.name,
      s: r.s,
      p: exps[i] / sum,
      masked: mask.masked || blacklisted,
      maskReason: blacklisted ? "blacklisted by Auditor (DIRECTOR_ROLLBACK)" : mask.reason,
      affinityDot: r.affinityDot,
    };
  });
}

export function selectPreset(
  presets: PresetDefinition[],
  scores: ScoreBreakdown[],
  input: ScoreInput,
): PresetDefinition | null {
  if (input.forcePresetId) {
    return presets.find(p => p.code === input.forcePresetId) ?? null;
  }
  const eligible = scores.filter(s => !s.masked);
  if (!eligible.length) return null;
  eligible.sort((a, b) => b.p - a.p); // stable: ties keep catalog order
  return presets.find(p => p.code === eligible[0].code) ?? null;
}
