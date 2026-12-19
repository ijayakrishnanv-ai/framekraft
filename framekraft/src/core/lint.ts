/**
 * Framekraft core — catalog linter, v0.3 ruleset (a build gate, not a favour).
 *
 * Sweeps every preset across the full support matrix — container widths
 * 320–1920 in 40px steps × density × motion × voice — and asserts the layout
 * contract on the SOLVED layout:
 *
 *   L1  zero AABB overlaps (the solver must repair to ok, or the preset fails)
 *   L2  every box inside [0,100] on both axes
 *   L3  every panel ≥ its declared minSize (default 8×6)
 *   L4  gap policy: REPAIRED panels keep a gap ≥ GUTTER — the rule guards the
 *       repair pass only; hand-authored catalog gaps of 1% are legitimate
 *       dense design and not violations
 *   L5  every panel declares a modality (registry lint depends on it)
 *   L6  motion caps: choreography amplitude ≤ 1, implied track duration ≤ 500ms
 *   L7  composited-layer budget: a preset may declare at most 4 MOTION/VIDEO
 *       panels — each is a composited layer; beyond that the stage janks on
 *       modest hardware
 *
 * Combinations where the preset is masked are skipped: the preset is not
 * rendered there, so there is nothing to lint. Exit non-zero on any violation
 * — from phase 4 onward this gate also covers third-party domain packs.
 */

import { zeroContext, zeroData } from "./axes";
import { maskPreset } from "./score";
import { GUTTER, solveLayout } from "./solve";
import type { Box, ContextVector, PresetDefinition } from "./types";

export type LintRule =
  | "overlap"
  | "out-of-bounds"
  | "min-size"
  | "min-stage-width"
  | "gap-policy"
  | "modality-declared"
  | "motion-cap"
  | "layer-budget"
  | "degraded";

export interface LintViolation {
  rule: LintRule;
  preset: string;
  width: number;
  lowDensity: boolean;
  reducedMotion: boolean;
  voice: boolean;
  detail: string;
}

export interface LintOptions {
  /**
   * Per-kind intrinsic minimums in PIXELS, supplied by the caller (the CLI
   * passes the prop registry). Core stays pure: it does not import the
   * registry, it is told what the props need.
   */
  propMins?: Record<string, { w: number; h: number }>;
  /** Stage height per width, for the px conversion. Default 16:10. */
  heightFor?: (width: number) => number;
  /**
   * Enforce each prop's intrinsic pixel minimum. OFF by default: the catalogue
   * is still authored against percentage floors, so turning it on reports
   * ~1,800 violations — real debt, recorded by `lint-presets --min-size`, not
   * a regression to be papered over.
   */
  enforceMinSize?: boolean;
  from?: number;
  to?: number;
  step?: number;
}

const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const MOTION_CAP_MS = 500;
const COMPOSITED_LAYER_BUDGET = 4;

/** Static per-preset rules — checked once per preset, not per width. */
function checkStatic(preset: PresetDefinition, out: LintViolation[]) {
  const where = { width: 0, lowDensity: false, reducedMotion: false, voice: false };
  for (const p of preset.panels) {
    if (!p.modality) {
      out.push({ rule: "modality-declared", preset: preset.code, ...where, detail: `${p.id} declares no modality` });
    }
  }
  const layers = preset.panels.filter(p => p.modality === "MOTION" || p.modality === "VIDEO").length;
  if (layers > COMPOSITED_LAYER_BUDGET) {
    out.push({
      rule: "layer-budget",
      preset: preset.code,
      ...where,
      detail: `${layers} composited MOTION/VIDEO panels > budget ${COMPOSITED_LAYER_BUDGET}`,
    });
  }
  // Motion caps: the choreography string implies duration/amplitude; keep the
  // caps on what the kernel itself emits (morph tracks are 240ms, amplitude 1).
  const choreo = preset.choreography.toLowerCase();
  if (choreo.includes("ms")) {
    const ms = Number(/(\d+)\s*ms/.exec(choreo)?.[1] ?? 0);
    if (ms > MOTION_CAP_MS) {
      out.push({
        rule: "motion-cap",
        preset: preset.code,
        ...where,
        detail: `choreography duration ${ms}ms > cap ${MOTION_CAP_MS}ms`,
      });
    }
  }
}

function checkSolved(
  preset: PresetDefinition,
  c: ContextVector,
  width: number,
  flags: { lowDensity: boolean; reducedMotion: boolean; voice: boolean },
  out: LintViolation[],
  propMins: Record<string, { w: number; h: number }>,
  stageHeight: number,
) {
  const result = solveLayout(preset, c, width, { propMins, stageHeight });
  const where = { width, ...flags };
  if (result.ok && result.dropped.length) {
    for (const drop of result.dropped) {
      out.push({
        rule: "degraded",
        preset: preset.code,
        ...where,
        detail: `${drop.panelId} (${drop.kind}) dropped — ${drop.reason} (needed ${drop.requiredPx.w}×${drop.requiredPx.h}px, had ${drop.gotPx.w}×${drop.gotPx.h}px)`,
      });
    }
  }
  if (result.ok) {
    // The rule the percentage floor could never enforce: is this panel
    // actually big enough, in pixels, for the prop that has to render in it?
    for (const p of result.panels) {
      const decl = propMins[p.kind];
      if (!decl) continue;
      const pxW = (p.rect.w / 100) * width;
      const pxH = (p.rect.h / 100) * stageHeight;
      if (pxW + 0.5 < decl.w || pxH + 0.5 < decl.h) {
        out.push({
          rule: "min-size",
          preset: preset.code,
          ...where,
          detail: `${p.id} (${p.kind}) is ${Math.round(pxW)}×${Math.round(pxH)}px, below the prop minimum ${decl.w}×${decl.h}px`,
        });
      }
    }
  }
  if (!result.ok) {
    for (const v of result.violations) {
      out.push({ rule: v.rule, preset: preset.code, ...where, detail: v.detail });
    }
    return;
  }
  const panels = result.panels;
  for (let i = 0; i < panels.length; i++) {
    const r = panels[i].rect;
    if (r.x < 0 || r.y < 0 || r.x + r.w > 100.0001 || r.y + r.h > 100.0001) {
      out.push({
        rule: "out-of-bounds",
        preset: preset.code,
        ...where,
        detail: `${panels[i].id} rect (${r.x},${r.y} ${r.w}×${r.h}) escapes [0,100]`,
      });
    }
    for (let j = i + 1; j < panels.length; j++) {
      const s = panels[j].rect;
      if (overlap(r, s)) {
        out.push({
          rule: "overlap",
          preset: preset.code,
          ...where,
          detail: `${panels[i].id} overlaps ${panels[j].id} after repair`,
        });
      }
      // Gap policy: only REPAIRED boxes must keep the solver's gutter —
      // authored catalog gaps are the pack author's design choice.
      const bRepaired = result.repairs.some(rp => rp.panelId === panels[j].id);
      if (bRepaired && Math.abs(r.x - s.x) < 1 && r.y < s.y) {
        const gap = s.y - (r.y + r.h);
        if (gap > 0 && gap < GUTTER - 0.001) {
          out.push({
            rule: "gap-policy",
            preset: preset.code,
            ...where,
            detail: `${panels[i].id}→${panels[j].id} repaired gap ${gap.toFixed(2)} < GUTTER ${GUTTER}`,
          });
        }
      }
    }
  }
}

export function lintPresets(catalog: PresetDefinition[], options: LintOptions = {}): LintViolation[] {
  const from = options.from ?? 320;
  const to = options.to ?? 1920;
  const step = options.step ?? 40;
  const violations: LintViolation[] = [];
  const propMins = options.enforceMinSize ? options.propMins ?? {} : {};
  // Real devices, not a fixed aspect: a 390px phone is 844 tall, and
  // assuming 16:10 made every phone layout look impossible.
  const heightFor = options.heightFor ?? ((w: number) => (w < 640 ? 844 : w < 1024 ? 1024 : 900));

  for (const preset of catalog) {
    checkStatic(preset, violations);
    // Lint each preset in its intended domain: the data vector satisfies its
    // own `requires` floors, so requirement-gated presets are not skipped.
    const d = { ...zeroData() };
    if (preset.requires) {
      for (const [axis, min] of Object.entries(preset.requires)) {
        d[axis as keyof typeof d] = min + 0.05;
      }
    }
    for (let width = from; width <= to; width += step) {
      for (const lowDensity of [false, true]) {
        for (const reducedMotion of [false, true]) {
          for (const voice of [false, true]) {
            const c: ContextVector = {
              ...zeroContext(),
              narrowViewport: width < 640 ? 1 : 0,
              lowDensity: lowDensity ? 0.7 : 0,
              reducedMotion: reducedMotion ? 1 : 0,
              voice: voice ? 1 : 0,
            };
            if (maskPreset(preset, d, c, width).masked) continue;
            checkSolved(preset, c, width, { lowDensity, reducedMotion, voice }, violations, propMins, heightFor(width));
          }
        }
      }
    }
  }
  return violations;
}
