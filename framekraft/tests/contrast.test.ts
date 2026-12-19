/**
 * Contrast — the palette claim, as a number.
 *
 * A dark theme reads as "designed" and can still put muted grey on near-black.
 * These tests pin the maths and the palette, so "accessible" is a gate.
 */
import { describe, expect, it } from "vitest";
import { auditPalette, contrastRatio, luminance, parseHex } from "../src/core/contrast";
import { DEFAULT_PALETTE } from "../src/core/catalog";

describe("WCAG maths", () => {
  it("knows the two anchors", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });

  it("is symmetric", () => {
    expect(contrastRatio("#0c1220", "#d3dcec")).toBeCloseTo(contrastRatio("#d3dcec", "#0c1220"), 6);
  });

  it("computes relative luminance per the spec", () => {
    expect(luminance("#000000")).toBeCloseTo(0, 6);
    expect(luminance("#ffffff")).toBeCloseTo(1, 6);
    // mid grey 0x80 is ~0.2158 by the WCAG curve, not 0.5
    expect(luminance("#808080")).toBeGreaterThan(0.2);
    expect(luminance("#808080")).toBeLessThan(0.23);
  });

  it("parses short and long hex, and rejects anything else", () => {
    expect(parseHex("#fff")).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseHex("0c1220")).toEqual({ r: 12, g: 18, b: 32 });
    expect(() => parseHex("#12345")).toThrow();
    expect(() => parseHex("rebeccapurple")).toThrow();
  });
});

describe("the shipped palette", () => {
  it("passes every pair the runtime paints", () => {
    const failed = auditPalette(DEFAULT_PALETTE).filter(c => !c.pass);
    expect(failed.map(f => `${f.label}: ${f.ratio} < ${f.required}`)).toEqual([]);
  });

  it("keeps body text well clear of the minimum, not scraping it", () => {
    const textOnSurface = auditPalette(DEFAULT_PALETTE).find(c => c.label === "text on surface")!;
    expect(textOnSurface.ratio).toBeGreaterThan(8);
  });
});
