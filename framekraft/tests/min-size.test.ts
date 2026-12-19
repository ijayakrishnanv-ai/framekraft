/**
 * Intrinsic minimum sizes — the rule the percentage floor could not enforce.
 *
 * A panel at 8% × 6% of the stage passes the old check at every width, which is
 * how a clipped action card survived a "minimum size" gate for months. The
 * rule now compares the solved box, in PIXELS, against what the prop declares.
 */
import { describe, expect, it } from "vitest";
import { lintPresets } from "../src/core/lint";
import { BUILTIN_PRESETS } from "../src/core/catalog";
import { BUILTIN_PROPS, propMinimums } from "../src/index";

const propMins = propMinimums(BUILTIN_PROPS);

describe("intrinsic minimum sizes", () => {
  it("is off by default, so the catalogue gate stays green while the debt is paid", () => {
    const violations = lintPresets(BUILTIN_PRESETS, { propMins });
    expect(violations.filter(v => v.rule === "min-size")).toEqual([]);
  });

  it("degrades instead of leaving a panel below its minimum", () => {
    const violations = lintPresets(BUILTIN_PRESETS, { propMins, enforceMinSize: true, step: 320 });
    // No panel survives below its minimum: the solver grows it, or drops it.
    expect(violations.filter(v => v.rule === "min-size")).toEqual([]);
    const degraded = violations.filter(v => v.rule === "degraded");
    expect(degraded.length).toBeGreaterThan(0);
    expect(degraded[0].detail).toMatch(/dropped — .*needed \d+×\d+px/);
  });

  it("declares minimums in pixels, not percent of stage", () => {
    for (const decl of BUILTIN_PROPS) {
      expect(decl.minSize.w).toBeGreaterThanOrEqual(120);
      expect(decl.minSize.h).toBeGreaterThanOrEqual(80);
    }
  });
});
