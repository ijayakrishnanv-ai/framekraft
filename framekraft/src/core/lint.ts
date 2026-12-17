/**
 * Framekraft core — preset matrix linter (the cheapest quality gate).
 *
 * Sweeps every preset across the full support matrix — container widths
 * 320–1920 in 40px steps × both density settings × both motion flags — and
 * asserts the layout contract:
 *
 *   L1  zero AABB overlaps between solved panels
 *   L2  every rect inside [0,100] on both axes
 *
 * Combinations where the preset is masked at that width (minStageWidth,
 * context gates) are skipped: the preset is not rendered there, so there is
 * nothing to lint. `lintPresets` returns violations; the CLI exits non-zero
 * when any exist. Run it in CI on every catalog change — it is what catches
 * narrow-rect arithmetic errors before they ship.
 *
 * See docs/end-to-end-framework-plan.md §5 ("a preset linter is the cheapest
 * quality gate you can build").
 */

import { zeroContext, zeroData } from "./axes";
import { maskPreset } from "./score";
import { solveLayout } from "./solve";
import type { ContextVector, PanelRect, PresetDefinition } from "./types";

export type LintRule = "overlap" | "out-of-bounds";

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
  from?: number;
  to?: number;
  step?: number;
}

const overlap = (a: PanelRect, b: PanelRect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function checkPreset(
  preset: PresetDefinition,
  c: ContextVector,
  width: number,
  flags: { lowDensity: boolean; reducedMotion: boolean; voice: boolean },
  out: LintViolation[],
) {
  const solved = solveLayout(preset, c, width);
  const where = { width, ...flags };

  for (const p of solved.panels) {
    const r = p.rect;
    if (r.x < 0 || r.y < 0 || r.x + r.w > 100.0001 || r.y + r.h > 100.0001) {
      out.push({
        rule: "out-of-bounds",
        preset: preset.code,
        ...where,
        detail: `${p.id} rect (${r.x},${r.y} ${r.w}×${r.h}) escapes [0,100]`,
      });
    }
  }
  for (let i = 0; i < solved.panels.length; i++) {
    for (let j = i + 1; j < solved.panels.length; j++) {
      const a = solved.panels[i];
      const b = solved.panels[j];
      if (overlap(a.rect, b.rect)) {
        out.push({
          rule: "overlap",
          preset: preset.code,
          ...where,
          detail: `${a.id} (${a.rect.y}–${(a.rect.y + a.rect.h).toFixed(1)}) overlaps ${b.id} (${b.rect.y}–${(b.rect.y + b.rect.h).toFixed(1)})`,
        });
      }
    }
  }
}

export function lintPresets(catalog: PresetDefinition[], options: LintOptions = {}): LintViolation[] {
  const from = options.from ?? 320;
  const to = options.to ?? 1920;
  const step = options.step ?? 40;
  const violations: LintViolation[] = [];

  for (const preset of catalog) {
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
            // Masked presets are not rendered at this width — nothing to lint.
            if (maskPreset(preset, d, c, width).masked) continue;
            checkPreset(preset, c, width, { lowDensity, reducedMotion, voice }, violations);
          }
        }
      }
    }
  }
  return violations;
}
