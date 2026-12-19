/**
 * Solver properties — the invariants that must hold for ANY input, not just
 * the eight presets in the catalogue.
 *
 * These are the assertions that would have caught every layout bug found so
 * far: an overlap, a box outside the stage, a panel below its prop's minimum,
 * or two runs of the same input disagreeing.
 */
import { describe, expect, it } from "vitest";
import { solveLayout } from "../src/core/solve";
import { zeroContext } from "../src/core/axes";
import type { Box, PresetDefinition } from "../src/core/types";

/** Deterministic PRNG so a failure reproduces exactly. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const KINDS = ["kpi", "table", "chart", "rail", "action", "qa"] as const;
const propMins = {
  kpi: { w: 220, h: 96 },
  table: { w: 320, h: 200 },
  chart: { w: 280, h: 160 },
  rail: { w: 220, h: 120 },
  action: { w: 240, h: 140 },
  qa: { w: 260, h: 140 },
};

function randomPreset(rand: () => number, i: number): PresetDefinition {
  const count = 2 + Math.floor(rand() * 4);
  const panels = Array.from({ length: count }, (_, k) => {
    const w = 20 + rand() * 60;
    const h = 10 + rand() * 40;
    return {
      id: `p${k}`,
      kind: KINDS[Math.floor(rand() * KINDS.length)],
      zone: "Z1" as const,
      rect: { x: rand() * (100 - w), y: rand() * (100 - h), w, h },
      rectNarrow: { x: 0, y: rand() * 60, w: 100, h: 10 + rand() * 20 },
      title: `P${k}`,
      binding: `b${k}`,
      modality: "TEXT" as const,
      focalWeight: rand(),
      contentKey: `c${k}`,
    };
  });
  return {
    code: `FW-9${String(i).padStart(2, "0")}`,
    name: `Random ${i}`,
    tagline: "",
    description: "",
    wire: "AG-UI",
    modality: ["TEXT"],
    cardinality: [count, count],
    stabilityZone: false,
    frame: "flat",
    choreography: "cut 0ms",
    affinity: {
      lambda: 1,
      a: { informational: 1, exploratory: 0, comparison: 0, transactional: 0, monitoring: 0 },
      b: { scalar: 1, list: 1, table: 1, series: 1, tree: 1, media: 1 },
      g: { narrowViewport: 0, touchInput: 0, lowDensity: 0, reducedMotion: 0, voice: 0 },
      bias: 0,
    },
    panels,
  };
}

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.h - 1e-6 && b.y < a.y + a.h - 1e-6;

describe("solver properties (100 random compositions)", () => {
  it("never overlaps, never leaves the stage, never ships a panel below its minimum", () => {
    const rand = rng(20261219);
    const widths = [320, 390, 768, 1024, 1440];
    let checked = 0;
    for (let i = 0; i < 100; i++) {
      const preset = randomPreset(rand, i);
      const width = widths[Math.floor(rand() * widths.length)];
      const height = width < 640 ? 844 : width < 1024 ? 1024 : 900;
      const c = { ...zeroContext(), narrowViewport: width < 640 ? 1 : 0 };
      const result = solveLayout(preset, c, width, { propMins, stageHeight: height });
      if (!result.ok) continue;
      checked++;

      for (let a = 0; a < result.panels.length; a++) {
        const pa = result.panels[a].rect;
        expect(pa.x).toBeGreaterThanOrEqual(-1e-6);
        expect(pa.y).toBeGreaterThanOrEqual(-1e-6);
        expect(pa.x + pa.w).toBeLessThanOrEqual(100 + 1e-6);
        expect(pa.y + pa.h).toBeLessThanOrEqual(100 + 1e-6);

        const decl = propMins[result.panels[a].kind as keyof typeof propMins];
        expect((pa.w / 100) * width + 0.5).toBeGreaterThanOrEqual(decl.w);
        expect((pa.h / 100) * height + 0.5).toBeGreaterThanOrEqual(decl.h);

        for (let b = a + 1; b < result.panels.length; b++) {
          expect(overlaps(pa, result.panels[b].rect)).toBe(false);
        }
      }
      // every panel is either placed or recorded as dropped — never lost
      expect(result.panels.length + result.dropped.length).toBe(preset.panels.length);
    }
    expect(checked).toBeGreaterThan(50);
  });

  it("is deterministic: same input, same output", () => {
    const rand = rng(7);
    for (let i = 0; i < 20; i++) {
      const preset = randomPreset(rand, i);
      const c = { ...zeroContext(), narrowViewport: i % 2 };
      const a = solveLayout(preset, c, 390, { propMins, stageHeight: 844 });
      const b = solveLayout(preset, c, 390, { propMins, stageHeight: 844 });
      expect(a).toEqual(b);
    }
  });
});
