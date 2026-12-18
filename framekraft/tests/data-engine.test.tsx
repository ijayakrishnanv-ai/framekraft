// @vitest-environment jsdom
/**
 * Data engine — a source supplies records AND the topology that decides.
 *
 * Before this, `def.data` was a literal in the stage file and the six data
 * axes were hand-typed. A DataSource is the only thing that can know the
 * shape of the data without a human guessing six floats, so it returns both.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BUILTIN_PRESETS, defineStage, deriveTopology, flushSync, mountStage, staticSource,
} from "../src/index";
import type { DataSource, StageHandle } from "../src/index";

let host: HTMLElement;
let stage: StageHandle | null = null;

beforeEach(() => {
  document.body.innerHTML = '<div id="stage"></div>';
  host = document.getElementById("stage") as HTMLElement;
});

afterEach(() => {
  stage?.destroy();
  stage = null;
});

describe("deriveTopology", () => {
  it("classifies record shapes into the six data axes", () => {
    const t = deriveTopology({
      kpis: { items: [{ label: "A", value: "1" }, { label: "B", value: "2" }] },
      chart: { series: [1, 4, 2, 8] },
      grid: { columns: ["a", "b"], rows: [[1, 2], [3, 4]] },
      hero: { url: "/hero.png" },
      one: "a single string",
    });
    expect(t.list).toBeGreaterThan(0);
    expect(t.series).toBeGreaterThan(0);
    expect(t.table).toBeGreaterThan(0);
    expect(t.media).toBeGreaterThan(0);
    expect(t.scalar).toBeGreaterThan(0);
  });

  it("returns an empty vector for an empty record map", () => {
    expect(deriveTopology({})).toEqual({ scalar: 0, list: 0, table: 0, series: 0, tree: 0, media: 0 });
  });
});

describe("data source", () => {
  it("resolves records into the panels and derives the topology", async () => {
    const source: DataSource = {
      id: "fixture",
      version: "1.0.0",
      async resolve() {
        return {
          source: "fixture",
          version: "1.0.0",
          // deliberately NOT the hand-typed topology below
          topology: { scalar: 1, list: 0, table: 0, series: 0.9, tree: 0, media: 0 },
          records: {
            "ops-kpis": { items: [{ label: "QUEUE", value: "37", delta: "-12" }] },
            "ops-chart": { series: [1, 4, 2, 8], labels: ["00", "08", "16", "24"] },
          },
        };
      },
    };

    stage = mountStage(host, defineStage({
      name: "data-source",
      catalog: BUILTIN_PRESETS,
      initial: { intent: { monitoring: 0.9 }, topology: { list: 0.1 } },
      source,
    }));
    flushSync();
    await new Promise(r => setTimeout(r, 20));
    flushSync();

    const panel = document.querySelector('[data-fw-panel="kpi-strip"]');
    expect(panel).not.toBeNull();
    expect(panel!.textContent).toContain("37");
  });

  it("staticSource wraps a literal map and derives its topology", async () => {
    const result = await staticSource({ "ops-kpis": { items: [{ label: "A", value: "1" }] } }).resolve({
      intent: { informational: 0, exploratory: 0, comparison: 0, transactional: 0, monitoring: 0 },
      context: { narrowViewport: 0, touchInput: 0, lowDensity: 0, reducedMotion: 0, voice: 0 },
    });
    expect(result.source).toBe("static");
    expect(result.topology.list).toBeGreaterThan(0);
    expect(result.records["ops-kpis"]).toBeDefined();
  });

  it("survives a failing source without taking the stage down", async () => {
    const failing: DataSource = {
      id: "broken",
      version: "1.0.0",
      async resolve() { throw new Error("connector down"); },
    };
    stage = mountStage(host, defineStage({
      name: "failing-source",
      catalog: BUILTIN_PRESETS,
      initial: { intent: { monitoring: 0.9 }, topology: { series: 0.9, scalar: 0.7 } },
      data: { "ops-kpis": { items: [{ label: "STATIC", value: "1" }] } },
      source: failing,
    }));
    flushSync();
    await new Promise(r => setTimeout(r, 20));
    flushSync();
    expect(document.querySelectorAll("[data-fw-panel]").length).toBeGreaterThan(0);
    expect(document.body.textContent).toContain("STATIC");
  });
});
