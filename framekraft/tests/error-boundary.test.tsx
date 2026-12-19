// @vitest-environment jsdom
/**
 * Error boundary — a broken prop must not take the page with it.
 *
 * A renderer is third-party code. When it throws, the panel substitutes the
 * declared fallback and the failure is recorded; the rest of the layout keeps
 * working and the decision is unchanged.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BUILTIN_PRESETS, defineStage, flushSync, h, mountStage } from "../src/index";
import type { StageHandle } from "../src/index";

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

const stageWith = (renderers: Record<string, () => never | unknown>) => defineStage({
  name: "boundary",
  catalog: BUILTIN_PRESETS,
  initial: { intent: { monitoring: 0.9 }, topology: { series: 0.9, scalar: 0.7, list: 0.6, table: 0.4 } },
  data: { "ops-kpis": { items: [{ label: "A", value: "1" }] } },
  renderers: renderers as never,
});

describe("error boundary", () => {
  it("substitutes the fallback and records the failure", () => {
    stage = mountStage(host, stageWith({
      kpi: () => { throw new Error("prop blew up"); },
      __fallback: () => h("div", { class: "safe" }, "fallback content"),
    }));
    flushSync();

    const panel = document.querySelector('[data-fw-panel="kpi-strip"]');
    expect(panel?.textContent).toContain("fallback content");
    const failures = stage.failures();
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatchObject({ kind: "kpi", message: "prop blew up", stage: "panel" });
  });

  it("keeps the rest of the layout alive", () => {
    stage = mountStage(host, stageWith({
      kpi: () => { throw new Error("only this one"); },
      __fallback: () => h("div", null, "safe"),
    }));
    flushSync();
    // every panel still mounted, none lost
    expect(stage.__debug.panelIds().length).toBeGreaterThan(1);
    expect(document.querySelectorAll("[data-fw-panel]").length).toBe(stage.__debug.panelIds().length);
  });

  it("survives a fallback that also throws", () => {
    stage = mountStage(host, stageWith({
      kpi: () => { throw new Error("first"); },
      __fallback: () => { throw new Error("second"); },
    }));
    flushSync();
    const panel = document.querySelector('[data-fw-panel="kpi-strip"]');
    expect(panel?.textContent).toMatch(/failed/i);
    expect(stage.failures()[0].stage).toBe("fallback");
  });
});
