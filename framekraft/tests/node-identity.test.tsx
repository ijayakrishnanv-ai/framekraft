// @vitest-environment jsdom
/**
 * Phase 1 exit test — node identity across decisions.
 *
 * "An input keeps focus, caret and selection across 1,000 intent changes;
 * panel DOM node identity preserved."
 *
 * The plan: "write the failing test that asserts a panel's DOM node survives
 * an intent change. That test is the whole plan in one assertion:
 * assert.strictEqual(stage.__debug.panelNode('side-rail'), before)."
 * Everything after that assertion is making it pass — this file IS the plan.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BUILTIN_PRESETS, defineStage, flushSync, mountStage } from "../src/index";
import type { StageHandle } from "../src/index";

const railContent = {
  items: [
    { id: "a", label: "Signal alpha", state: "open" },
    { id: "b", label: "Signal beta", state: "open" },
  ],
};

const def = defineStage({
  name: "identity-fixture",
  initial: {
    intent: { monitoring: 0.9, informational: 0.35 },
    topology: { series: 0.9, scalar: 0.7, list: 0.6, table: 0.4 },
  },
  data: {
    "alert-rail": railContent,
    "policy-rail": railContent,
    "criteria-rail": railContent,
    "discovery-rail": railContent,
    "source-rail": railContent,
    "entitlement-rail": railContent,
  },
  renderers: {
    // The interactive surface: an input whose focus/caret must survive.
    rail: ({ content }) => {
      const items = (content as typeof railContent | undefined)?.items ?? [];
      return (
        <div>
          {items.map(item => (
            <div key={item.id}>
              <span>{item.label}</span>
              <input type="text" defaultValue={item.state} aria-label={item.label} />
            </div>
          ))}
        </div>
      );
    },
  },
});

let host: HTMLElement;
let stage: StageHandle;

beforeEach(() => {
  document.body.innerHTML = "";
  host = document.createElement("div");
  document.body.appendChild(host);
  stage = mountStage(host, def);
});

afterEach(() => {
  stage.destroy();
});

/** One microtask wave: effects flush, then the scheduled rerun runs. */
async function settle(): Promise<void> {
  flushSync();
  await Promise.resolve();
  flushSync();
  await Promise.resolve();
}

describe("panel DOM node identity", () => {
  it("a panel's DOM node survives an intent change", async () => {
    const before = stage.__debug.panelNode("side-rail");
    expect(before).not.toBeNull();
    stage.setIntent({ comparison: 0.95, monitoring: 0.1 });
    await settle();
    // The whole plan in one assertion:
    expect(stage.__debug.panelNode("side-rail")).toBe(before);
  });

  it("panel node identity is preserved across 1,000 intent changes", async () => {
    const before = stage.__debug.panelNode("side-rail");
    const intents = [
      { monitoring: 0.9, informational: 0.35 },
      { comparison: 0.95, informational: 0.4 },
      { transactional: 0.95, informational: 0.3 },
      { exploratory: 0.9, monitoring: 0.2 },
    ];
    for (let i = 0; i < 1000; i++) {
      const intent = intents[i % intents.length];
      stage.setIntent({
        informational: 0,
        exploratory: 0,
        comparison: 0,
        transactional: 0,
        monitoring: 0,
        ...intent,
      });
      await settle();
    }
    expect(stage.__debug.panelNode("side-rail")).toBe(before);
    // 1,000 decisions is a deliberately heavy test: it is the one that would
    // catch a per-run DOM rebuild. Budget for a slow CI runner rather than
    // trimming the iteration count, which is the whole point of the assertion.
  }, 60_000);

  it("input focus, value and caret survive intent changes", async () => {
    const rail = stage.__debug.panelNode("side-rail")!;
    const input = rail.querySelector("input")!;
    input.focus();
    input.value = "typed-by-user";
    input.setSelectionRange(13, 13);

    stage.setIntent({ comparison: 0.95, monitoring: 0.1 });
    await settle();

    const railAfter = stage.__debug.panelNode("side-rail")!;
    expect(railAfter).toBe(rail);
    const inputAfter = railAfter.querySelector("input")!;
    expect(inputAfter).toBe(input); // same DOM node — nothing under its feet moved
    expect(document.activeElement).toBe(inputAfter);
    expect((inputAfter as HTMLInputElement).value).toBe("typed-by-user");
    expect((inputAfter as HTMLInputElement).selectionStart).toBe(13);
  });

  it("the panel body content is not re-mounted when the content identity is unchanged", async () => {
    const rail = stage.__debug.panelNode("side-rail")!;
    const body = rail.querySelector(".fw-panel-body")!;
    const input = rail.querySelector("input")!;
    input.value = "preserved";
    // An intent nudge that does NOT change the winning preset: the body node
    // must be untouched — no reconcile, no render.
    stage.setIntent({ monitoring: 0.8 });
    await settle();
    expect(stage.__debug.panelNode("side-rail")!.querySelector(".fw-panel-body")).toBe(body);
    expect((stage.__debug.panelNode("side-rail")!.querySelector("input") as HTMLInputElement).value).toBe("preserved");
  });
});

describe("catalog sanity", () => {
  it("side-rail exists in every preset the identity fixture can reach", () => {
    // FW-033 is the voice readout — a deliberate two-column exception with
    // no rail. Every other archetype carries one, which is what the fixture
    // relies on across its intent sweep.
    for (const preset of BUILTIN_PRESETS) {
      if (preset.code === "FW-033") continue;
      expect(preset.panels.some(p => p.id === "side-rail"), preset.code).toBe(true);
    }
  });
});
