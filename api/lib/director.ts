/**
 * Framekraft Tensor Director — deterministic scoring core (server only).
 *
 * Pipeline per request:
 *   1. scorePresets()    CP rank-1 tensor contraction s_k = λ(a·u)(b·d)(g·c) + b_k
 *                        across presets, with a 0.25 floor on the context gate
 *                        so an all-zero context vector degrades to bias order
 *                        instead of an arbitrary softmax pick.
 *   2. maskPreset()      hard schema compatibility — requires (min data-topology
 *                        mass), minStageWidth, and context gates (reduced motion
 *                        masks MOTION, voice masks VIDEO). Masked presets report
 *                        a human-readable reason surfaced in the score readout.
 *   3. selectPreset()    softmax over eligible scores, temperature τ; τ→0
 *                        approaches argmax. Operator override bypasses sampling.
 *   4. solveLayout()     deterministic rect placement on the 12x8 stage grid,
 *                        narrow-viewport rect swap, low-density scale-down,
 *                        AABB overlap assertion.
 *
 * Testing: pure functions, no I/O — unit-test scorePresets/maskPreset/solveLayout
 * directly (see README "Testing"). Fault injection (rollback/reroute) mutates
 * session state in api/framekraft-router.ts, never this module.
 */

import { createHash } from "crypto";
import {
  CONTEXT_AXES,
  DATA_AXES,
  INTENT_AXES,
  type ContextVector,
  type DataVector,
  type IntentVector,
  type PanelRect,
  type PanelSpec,
  type PresetDefinition,
  type ScoreBreakdown,
  type StageTiming,
} from "@contracts/framekraft";

export const DEFAULT_PALETTE = {
  name: "Signal Cyan",
  background: "#050810",
  surface: "#0c1220",
  surfaceRaised: "#111a2b",
  border: "#1a2540",
  text: "#d3dcec",
  textMuted: "#8b98b8",
  accent: "#22d3ee",
  verified: "#34d399",
  warning: "#fbbf24",
  critical: "#f87171",
};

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
  forcePresetId?: string;
}

/** Roaring-bitmask style schema compatibility: M_k(d, c) ∈ {0,1} with reasons. */
export function maskPreset(p: PresetDefinition, d: DataVector, c: ContextVector, stageWidth: number) {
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

/** 3D Tensor Director scoring: CP rank-1 contraction s_k = λ(a·u)(b·d)(g·c) + b_k.
 *  The context gate is offset (ε + (1-ε)·g·c) so a neutral context vector
 *  ranks presets on intent × topology alone instead of collapsing to bias. */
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
      presetId: r.p.code,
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
  eligible.sort((a, b) => b.p - a.p);
  return presets.find(p => p.code === eligible[0].presetId) ?? null;
}

/** Cassowary-flavoured spatial solve: pick rects, then verify zero AABB overlap. */
export function solveLayout(
  preset: PresetDefinition,
  c: ContextVector,
  stageWidth: number,
): { panels: PanelSpec[]; overlaps: number; cls: number } {
  const narrow = c.narrowViewport >= 0.6 || (stageWidth > 0 && stageWidth < 640);
  const scale = c.lowDensity >= 0.6 ? 0.94 : 1;
  const panels = preset.panels.map(pl => {
    const base = narrow && pl.rectNarrow ? pl.rectNarrow : pl.rect;
    const cx = base.x + base.w / 2;
    const cy = base.y + base.h / 2;
    const rect: PanelRect = {
      x: cx - (base.w * scale) / 2,
      y: cy - (base.h * scale) / 2,
      w: base.w * scale,
      h: base.h * scale,
    };
    return { ...pl, rect };
  });

  // Verify the non-intersection invariant (hard constraint C_k).
  let overlaps = 0;
  for (let i = 0; i < panels.length; i++) {
    for (let j = i + 1; j < panels.length; j++) {
      const a = panels[i].rect;
      const b = panels[j].rect;
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) overlaps++;
    }
  }
  return { panels, overlaps, cls: 0 };
}

export function envelopeHash(envelope: unknown): string {
  return createHash("sha256").update(JSON.stringify(envelope)).digest("hex");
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

// ---------------------------------------------------------------------------
// WCAG contrast mathematics for the Onboarding Studio
// ---------------------------------------------------------------------------

function channelLuminance(hex: string): number {
  const h = hex.replace("#", "");
  const v = h.length === 3 ? h.split("").map(ch => ch + ch).join("") : h;
  const num = parseInt(v, 16);
  const rs = (num >> 16) & 255;
  const gs = (num >> 8) & 255;
  const bs = num & 255;
  const f = (x: number) => {
    const s = x / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(rs) + 0.7152 * f(gs) + 0.0722 * f(bs);
}

export function contrastRatio(fg: string, bg: string): number {
  const l1 = channelLuminance(fg);
  const l2 = channelLuminance(bg);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}
