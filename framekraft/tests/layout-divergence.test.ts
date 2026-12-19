/**
 * The assertion that turns solve→render drift into a message instead of a
 * mystery. Pure, so it runs in node with no browser.
 */
import { describe, expect, it } from "vitest";
import { layoutDivergence } from "../src/runtime/layout-check";
import type { LayoutPanel } from "../src/core/types";

const panel = (id: string, rect: { x: number; y: number; w: number; h: number }) =>
  ({ id, kind: "kpi", rect }) as unknown as LayoutPanel;

describe("layoutDivergence", () => {
  it("is silent when the DOM honours the decision", () => {
    const panels = [panel("a", { x: 0, y: 0, w: 50, h: 25 })];
    const measured = new Map([["a", { x: 0, y: 0, w: 195, h: 211 }]]);
    expect(layoutDivergence(panels, { width: 390, height: 844 }, measured)).toEqual([]);
  });

  it("reports a panel rendered short — the clipping class of bug", () => {
    const panels = [panel("action", { x: 0, y: 50, w: 100, h: 20 })];
    // decided 168.8px tall, rendered 103
    const measured = new Map([["action", { x: 0, y: 422, w: 390, h: 103 }]]);
    const [drift] = layoutDivergence(panels, { width: 390, height: 844 }, measured);
    expect(drift.panelId).toBe("action");
    expect(drift.expected.h).toBe(168.8);
    expect(drift.actual.h).toBe(103);
    expect(drift.worstPx).toBeGreaterThan(60);
  });

  it("ignores panels the projection dropped", () => {
    const panels = [panel("gone", { x: 0, y: 0, w: 100, h: 100 })];
    expect(layoutDivergence(panels, { width: 390, height: 844 }, new Map())).toEqual([]);
  });
});
