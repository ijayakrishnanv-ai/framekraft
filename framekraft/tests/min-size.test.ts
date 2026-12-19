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

  it("reports the debt when enforcement is on", () => {
    const violations = lintPresets(BUILTIN_PRESETS, { propMins, enforceMinSize: true, step: 320 });
    const minSize = violations.filter(v => v.rule === "min-size");
    expect(minSize.length).toBeGreaterThan(0);
    // the message names the panel, the kind and both boxes
    expect(minSize[0].detail).toMatch(/below the prop minimum \d+×\d+px/);
  });

  it("declares minimums in pixels, not percent of stage", () => {
    for (const decl of BUILTIN_PROPS) {
      expect(decl.minSize.w).toBeGreaterThanOrEqual(120);
      expect(decl.minSize.h).toBeGreaterThanOrEqual(80);
    }
  });
});
