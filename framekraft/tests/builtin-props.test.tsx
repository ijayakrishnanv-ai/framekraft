// @vitest-environment jsdom
/**
 * Built-in props — the registry ships implementations, not just declarations.
 *
 * Before this, the eleven renderers lived in `examples/basic/components/panels.tsx`
 * and the registry held declarations only. A prop you can lint but not render is
 * documentation; these assertions are what make it a prop.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BUILTIN_PRESETS, BUILTIN_PROPS, defineStage, flushSync, mountStage,
} from "../src/index";
// The stylesheet is a build-time artefact, not part of the app bundle.
import { PROP_CSS } from "../src/registry/props.css";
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

describe("built-in props", () => {
  it("every declared prop ships a renderer", () => {
    const missing = BUILTIN_PROPS.filter(p => typeof p.render !== "function").map(p => p.kind);
    expect(missing).toEqual([]);
  });

  it("renders through the registry with no stage renderers map at all", () => {
    stage = mountStage(host, defineStage({
      name: "registry-defaults",
      catalog: BUILTIN_PRESETS,
      initial: {
        intent: { monitoring: 0.9, informational: 0.35 },
        topology: { series: 0.9, scalar: 0.7, list: 0.6, table: 0.4 },
      },
      data: {
        "ops-kpis": { items: [{ label: "QUEUE DEPTH", value: "37", delta: "-12" }] },
      },
      // no `renderers` — the registry supplies every kind
    }));
    flushSync();
    const panel = document.querySelector('[data-fw-panel="kpi-strip"]');
    expect(panel).not.toBeNull();
    expect(panel!.querySelector(".fw-kpi-value")?.textContent).toBe("37");
  });

  it("adapts layout with a container query, not a media query", () => {
    expect(PROP_CSS).toContain("container-type: inline-size");
    expect(PROP_CSS).toContain("@container panel");
    expect(PROP_CSS).not.toContain("@media (max-width");
  });
});
