/**
 * Layout divergence check — the assertion that catches solve→render drift.
 *
 * The solver decides a box in percent; the DOM resolves that percentage against
 * the stage. When the two disagree — a stale measurement, the wrong container,
 * a transform written by someone else — the panel renders somewhere the
 * decision never said, and nothing complains. Three separate bugs in this
 * project were exactly that shape.
 *
 * Pure and DOM-free so it can be unit tested; the stage feeds it measurements.
 */

import type { LayoutPanel } from "../core/types";

export interface MeasuredBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Divergence {
  panelId: string;
  expected: MeasuredBox;
  actual: MeasuredBox;
  worstPx: number;
}

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Compare each panel's decided box (percent × stage) against what the DOM
 * actually laid out. Returns the panels that drifted by more than `tolerance`.
 */
export function layoutDivergence(
  panels: LayoutPanel[],
  stage: { width: number; height: number },
  measured: Map<string, MeasuredBox>,
  tolerance = 1.5,
): Divergence[] {
  const out: Divergence[] = [];
  for (const panel of panels) {
    const actual = measured.get(panel.id);
    if (!actual) continue;
    const expected: MeasuredBox = {
      x: (panel.rect.x / 100) * stage.width,
      y: (panel.rect.y / 100) * stage.height,
      w: (panel.rect.w / 100) * stage.width,
      h: (panel.rect.h / 100) * stage.height,
    };
    const worstPx = Math.max(
      Math.abs(expected.x - actual.x),
      Math.abs(expected.y - actual.y),
      Math.abs(expected.w - actual.w),
      Math.abs(expected.h - actual.h),
    );
    if (worstPx > tolerance) {
      out.push({
        panelId: panel.id,
        expected: { x: round(expected.x), y: round(expected.y), w: round(expected.w), h: round(expected.h) },
        actual: { x: round(actual.x), y: round(actual.y), w: round(actual.w), h: round(actual.h) },
        worstPx: round(worstPx),
      });
    }
  }
  return out;
}
