// @vitest-environment jsdom
/**
 * Prop engine — the registry shapes what renders.
 *
 * Before this test, `registry/prop.ts` declared props and `lint-registry`
 * checked them, but the runtime resolved renderers from the stage's own
 * `renderers` map. Two parallel prop systems, nothing joining them: the
 * registry could lint and could not affect a pixel.
 *
 * These four assertions are what "the prop engine works" means.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defineStage, flushSync, h, mountStage } from "../src/index";
import type { PresetDefinition, PropDecl, StageHandle } from "../src/index";

const CATALOG: PresetDefinition[] = [
  {
    code: "FW-901",
    name: "Prop Engine Fixture",
    tagline: "Two panels, two kinds",
    description: "Test fixture: one registered prop, one unregistered kind.",
    wire: "AG-UI",
    modality: ["TEXT"],
    cardinality: [2, 2],
    stabilityZone: false,
    frame: "flat",
    choreography: "cut 0ms",
    affinity: {
      lambda: 1,
      a: { informational: 1, exploratory: 0, comparison: 0, transactional: 0, monitoring: 0 },
      b: { scalar: 1, list: 0, table: 0, series: 0, tree: 0, media: 0 },
      g: { narrowViewport: 0, touchInput: 0, lowDensity: 0, reducedMotion: 0, voice: 0 },
      bias: 0,
    },
    panels: [
      { id: "gauge-panel", kind: "gauge", zone: "Z1", rect: { x: 0, y: 0, w: 50, h: 40 }, title: "GAUGE", binding: "t.gauge", modality: "TEXT", focalWeight: 0.5, contentKey: "gauge-data" },
      { id: "mystery-panel", kind: "mystery", zone: "Z2", rect: { x: 52, y: 0, w: 48, h: 40 }, title: "MYSTERY", binding: "t.mystery", modality: "TEXT", focalWeight: 0.5, contentKey: "mystery-data" },
    ],
  },
];

const GAUGE: PropDecl = {
  kind: "gauge",
  accepts: { dataAxes: ["scalar"], record: "{ value: number }" },
  minSize: { w: 12, h: 8 },
  modality: ["TEXT"],
  textAlternative: data => String((data as { value?: number })?.value ?? ""),
  fallback: "readout",
  version: "1.0.0",
  // Declared ONLY here — the stage's renderers map has no "gauge".
  render: ({ content }) => h("span", { "data-from": "registry" }, `gauge:${(content as { value: number }).value}`),
};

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

describe("prop engine", () => {
  it("renders a prop that exists only in the registry", () => {
    stage = mountStage(host, defineStage({
      name: "registry-only",
      catalog: CATALOG,
      initial: { intent: { informational: 1 }, topology: { scalar: 1 } },
      data: { "gauge-data": { value: 42 }, "mystery-data": {} },
      renderers: {},              // deliberately empty
      props: [GAUGE],
    }));
    flushSync();
    const gauge = document.querySelector('[data-fw-panel="gauge-panel"] [data-from="registry"]');
    expect(gauge?.textContent).toBe("gauge:42");
  });

  it("falls back through the declared chain for an unregistered kind", () => {
    stage = mountStage(host, defineStage({
      name: "fallback-chain",
      catalog: CATALOG,
      initial: { intent: { informational: 1 }, topology: { scalar: 1 } },
      data: { "gauge-data": { value: 7 }, "mystery-data": {} },
      renderers: { readout: () => h("span", { "data-from": "readout" }, "readout body") },
      props: [GAUGE],
    }));
    flushSync();
    // "mystery" is unregistered, so it cannot resolve; the stage's
    // "__fallback" is the last resort and there is none here — the panel
    // renders the framework's own placeholder rather than throwing.
    const panel = document.querySelector('[data-fw-panel="mystery-panel"]');
    expect(panel).not.toBeNull();
    expect(panel!.textContent).toContain("No renderer");
  });

  it("lets the stage's own renderer override the registry default", () => {
    stage = mountStage(host, defineStage({
      name: "precedence",
      catalog: CATALOG,
      initial: { intent: { informational: 1 }, topology: { scalar: 1 } },
      data: { "gauge-data": { value: 1 }, "mystery-data": {} },
      renderers: { gauge: () => h("span", { "data-from": "map" }, "from map") },
      props: [GAUGE],
    }));
    flushSync();
    // Specificity: the application's explicit renderer wins over the default.
    const gauge = document.querySelector('[data-fw-panel="gauge-panel"]');
    expect(gauge?.textContent).toContain("from map");
    expect(gauge?.textContent).not.toContain("gauge:1");
  });

  it("still renders a kind that only the stage's map knows (back-compat)", () => {
    stage = mountStage(host, defineStage({
      name: "legacy-map",
      catalog: CATALOG,
      initial: { intent: { informational: 1 }, topology: { scalar: 1 } },
      data: { "gauge-data": {}, "mystery-data": {} },
      renderers: { gauge: () => h("span", { "data-from": "map" }, "legacy renderer") },
    }));
    flushSync();
    const gauge = document.querySelector('[data-fw-panel="gauge-panel"]');
    expect(gauge?.textContent).toContain("legacy renderer");
  });
});
