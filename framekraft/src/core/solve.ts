/**
 * Framekraft core — deterministic spatial solve, v0.3 (Box + Result contract).
 *
 * Contract: solveLayout NEVER returns a layout with overlaps. The return is a
 * union — either ok (with the deterministic repairs it applied) or a
 * structured violation list. A caller that receives {ok:false} must escalate;
 * it must not paint.
 *
 * Resolution model: each panel declares its rect on a percent grid, with a
 * narrow variant (rectNarrow) selected below 640px or when narrowViewport ≥
 * 0.6, and a 0.94 scale-down under low density. Every panel also declares
 * (or inherits) a minSize. The solver checks bounds and min-size first, then
 * resolves overlaps by a deterministic repair: push the LATER-ORDERED panel
 * of each overlapping pair straight down by GUTTER percent, repeating up to
 * MAX_REPAIR_PASSES. If a repair would push a panel out of bounds, the pass
 * fails and the whole solve reports violations — no almost-layouts.
 *
 * CLS is 0 by construction: every box is fully determined by (preset,
 * context, container width), so first paint equals final layout.
 *
 * Testing: lint.ts sweeps every preset × width 320–1920 × density × motion
 * flags and asserts the union is always ok with zero residual overlaps.
 */

import type {
  Box,
  ContextVector,
  LayoutPanel,
  PresetDefinition,
  SolveDrop,
  SolveResult,
  SolveRepair,
  SolveViolation,
} from "./types";

export const GUTTER = 2;
export const LOW_DENSITY_SCALE = 0.94;
export const MAX_REPAIR_PASSES = 4;
export const DEFAULT_MIN = { w: 8, h: 6 } as const;

const EPS = 1e-6;

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w - EPS && b.x < a.x + a.w - EPS && a.y < b.y + b.h - EPS && b.y < a.y + a.h - EPS;
}

function inBounds(r: Box): boolean {
  return r.x >= -EPS && r.y >= -EPS && r.x + r.w <= 100 + EPS && r.y + r.h <= 100 + EPS;
}

/**
 * Solve one preset against (context, container width). Container-keyed: the
 * caller projects per container — the kernel never assumes one stage size.
 */
export interface SolveOptions {
  /** Per-kind intrinsic minimums in pixels (from the prop registry). */
  propMins?: Record<string, { w: number; h: number }>;
  /** Stage height, needed to turn a pixel minimum into a percentage. */
  stageHeight?: number;
}

export function solveLayout(
  preset: PresetDefinition,
  c: ContextVector,
  containerWidth: number,
  options: SolveOptions = {},
): SolveResult {
  const propMins = options.propMins;
  const stageHeight = options.stageHeight;
  const degrade = Boolean(propMins && stageHeight && containerWidth > 0);
  const dropped: SolveDrop[] = [];
  const minPctFor = (kind: string): { w: number; h: number } | null => {
    const decl = propMins?.[kind];
    if (!decl || !stageHeight || !containerWidth) return null;
    return { w: (decl.w / containerWidth) * 100, h: (decl.h / stageHeight) * 100 };
  };
  const narrow = c.narrowViewport >= 0.6 || (containerWidth > 0 && containerWidth < 640);
  // Container fitness is a PROJECTION concern, never a scoring one: the same
  // decision at 390px and 1440px must seal one hash — a too-narrow container
  // gets a structured violation to escalate, not a different ranking. A
  // preset with complete narrow variants supports narrow containers; the
  // width floor only bites when a panel has no narrow fallback.
  if (narrow && preset.minStageWidth && containerWidth > 0 && containerWidth < preset.minStageWidth) {
    const missing = preset.panels.filter(p => !p.rectNarrow);
    if (missing.length) {
      return {
        ok: false,
        violations: [
          {
            rule: "min-stage-width",
            panelId: missing[0].id,
            detail: `${preset.code}: ${missing.map(p => p.id).join(",")} lack rectNarrow below ${preset.minStageWidth}px`,
          },
        ],
      };
    }
  }
  const scale = c.lowDensity >= 0.6 ? LOW_DENSITY_SCALE : 1;

  const violations: SolveViolation[] = [];
  const repairs: SolveRepair[] = [];
  const panels: LayoutPanel[] = preset.panels.map(pl => {
    const base = narrow && pl.rectNarrow ? pl.rectNarrow : pl.rect;
    const cx = base.x + base.w / 2;
    const cy = base.y + base.h / 2;
    const rect: Box = {
      x: cx - (base.w * scale) / 2,
      y: cy - (base.h * scale) / 2,
      w: base.w * scale,
      h: base.h * scale,
    };
    return { ...pl, rect };
  });

  // Grow-to-minimum. A prop's intrinsic size is a requirement, not a
  // preference: if the preset's rect is smaller, the panel is enlarged to fit
  // before anything else is considered. Growth is clamped to the stage and
  // anchored at the panel's centre, so the composition shifts as little as
  // possible.
  if (degrade) {
    for (const p of panels) {
      const want = minPctFor(p.kind);
      if (!want) continue;
      const minW = Math.min(100, want.w);
      const minH = Math.min(100, want.h);
      if (p.rect.w + EPS >= minW && p.rect.h + EPS >= minH) continue;
      const cx = p.rect.x + p.rect.w / 2;
      const cy = p.rect.y + p.rect.h / 2;
      const w = Math.max(p.rect.w, minW);
      const h = Math.max(p.rect.h, minH);
      p.rect = {
        x: Math.max(0, Math.min(100 - w, cx - w / 2)),
        y: Math.max(0, Math.min(100 - h, cy - h / 2)),
        w,
        h,
      };
    }
  }

  // Structural checks before repair: bounds + declared min size.
  for (const p of panels) {
    if (!inBounds(p.rect)) {
      violations.push({
        rule: "out-of-bounds",
        panelId: p.id,
        detail: `${p.id} rect (${p.rect.x.toFixed(2)},${p.rect.y.toFixed(2)} ${p.rect.w.toFixed(2)}×${p.rect.h.toFixed(2)}) escapes [0,100]`,
      });
    }
    const min = p.minSize ?? DEFAULT_MIN;
    if (p.rect.w < min.w - EPS || p.rect.h < min.h - EPS) {
      violations.push({
        rule: "min-size",
        panelId: p.id,
        detail: `${p.id} ${p.rect.w.toFixed(2)}×${p.rect.h.toFixed(2)} below min ${min.w}×${min.h}`,
      });
    }
  }
  if (violations.length) return { ok: false, violations };

  const finish = (kept: LayoutPanel[], reps: SolveRepair[]): SolveResult => {
    if (!degrade) return { ok: true, panels: kept, repairs: reps, dropped: [] };
    const survivors: LayoutPanel[] = [];
    for (const p of kept) {
      const want = minPctFor(p.kind);
      const decl = propMins?.[p.kind];
      const withinBounds = inBounds(p.rect);
      const meetsMin = !want
        || (p.rect.w + EPS >= Math.min(100, want.w) && p.rect.h + EPS >= Math.min(100, want.h));
      if (withinBounds && meetsMin) {
        survivors.push(p);
        continue;
      }
      dropped.push({
        panelId: p.id,
        kind: p.kind,
        reason: !withinBounds
          ? "out of bounds after repair"
          : "container cannot give this prop its intrinsic size",
        requiredPx: decl ?? { w: 0, h: 0 },
        gotPx: {
          w: Math.round((p.rect.w / 100) * containerWidth),
          h: Math.round((p.rect.h / 100) * (stageHeight ?? 0)),
        },
      });
    }
    return { ok: true, panels: survivors, repairs: reps, dropped };
  };

  // Deterministic repair: push the later panel of each overlapping pair down
  // by GUTTER, preserving the catalog's visual priority order.
  for (let pass = 1; pass <= MAX_REPAIR_PASSES; pass++) {
    let anyOverlap = false;
    let boundsBroken = false;
    for (let i = 0; i < panels.length; i++) {
      for (let j = i + 1; j < panels.length; j++) {
        const first = panels[i];
        const second = panels[j];
        if (!overlaps(first.rect, second.rect)) continue;
        anyOverlap = true;
        // The panel with the lower focal weight is the one that moves: a
        // composition should lose its least valuable element, not whichever
        // happens to sit later in the catalogue. Ties keep catalogue order.
        const firstYields = (first.focalWeight ?? 0.5) <= (second.focalWeight ?? 0.5);
        const held = firstYields ? second : first;
        const mover = firstYields ? first : second;
        const from: Box = { ...mover.rect };
        mover.rect = { ...mover.rect, y: held.rect.y + held.rect.h + GUTTER };

        if (!inBounds(mover.rect)) {
          boundsBroken = true;
          if (degrade) continue; // finish() drops it, with a reason
          violations.push({
            rule: "out-of-bounds",
            panelId: mover.id,
            detail: `repair pass ${pass} pushed ${mover.id} out of bounds (y=${mover.rect.y.toFixed(2)}, h=${mover.rect.h.toFixed(2)})`,
          });
          continue;
        }
        const existing = repairs.find(r => r.panelId === mover.id);
        if (existing) {
          existing.to = { ...mover.rect };
          existing.passes = pass;
        } else {
          repairs.push({ panelId: mover.id, from, to: { ...mover.rect }, passes: pass, reason: `overlap with ${held.id}` });
        }
      }
    }
    if (violations.length) return { ok: false, violations };
    if (!anyOverlap) return finish(panels, repairs);
    if (boundsBroken) break;
  }

  // Unrepairable within the pass budget: report what's still touching.
  for (let i = 0; i < panels.length; i++) {
    for (let j = i + 1; j < panels.length; j++) {
      if (overlaps(panels[i].rect, panels[j].rect)) {
        violations.push({
          rule: "overlap",
          panelId: panels[j].id,
          detail: `${panels[i].id} still overlaps ${panels[j].id} after ${MAX_REPAIR_PASSES} repair passes`,
        });
      }
    }
  }
  return violations.length ? { ok: false, violations } : finish(panels, repairs);
}
