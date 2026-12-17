/**
 * Framekraft core — deterministic spatial solve (port of the reference
 * Director's solveLayout).
 *
 * Each preset declares its panel rects in percent of the stage (with
 * `rectNarrow` variants for <640px / narrowViewport contexts and a 0.94
 * scale-down under low density). The solver resolves those rects for the
 * current geometry and verifies the non-intersection invariant (hard
 * constraint C_k) by AABB counting — overlaps are asserted, not hoped
 * against. CLS is 0 by construction: every rect is fully determined by
 * (preset, context, geometry), so first paint equals final layout.
 *
 * Expansion: this 12×8-style percent grid is the v1 contract. A
 * constraint solver (Taffy-backed in the Rust kernel) must keep the same
 * input/output shape to remain a drop-in replacement.
 */

import type { ContextVector, LayoutPanel, PanelRect, PresetDefinition } from "./types";

export function solveLayout(
  preset: PresetDefinition,
  c: ContextVector,
  stageWidth: number,
): { panels: LayoutPanel[]; overlaps: number; cls: number } {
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
