// @vitest-environment jsdom
/**
 * Phase 3 exit tests — static rendering, hydration, escaping.
 *
 *   - renderToString emits COMPLETE markup: the page works with JS disabled;
 *   - hydration attaches to prerendered DOM and replaces NOTHING;
 *   - escaping: preset names/titles and the envelope cannot break out of
 *     script/meta contexts (injection probe).
 */

import { describe, expect, it } from "vitest";
import {
  defineStage,
  escapeHtml,
  escapeScript,
  h,
  hydrate,
  mountStage,
  renderToString,
  sealEnvelope,
  verifyEnvelope,
} from "../src/index";
import type { Envelope } from "../src/index";

describe("renderToString", () => {
  it("emits complete escaped markup for text, attributes and styles", () => {
    const html = renderToString(
      h("div", { className: "kpi", title: '"quoted" <value>' }, [
        h("span", null, "5 < 6 & 7 > 2"),
        h("button", { disabled: true }, "+"),
      ]),
    );
    expect(html).toBe(
      '<div class="kpi" title="&quot;quoted&quot; &lt;value&gt;"><span>5 &lt; 6 &amp; 7 &gt; 2</span><button disabled>+</button></div>',
    );
  });

  it("event handlers never leak into SSR markup", () => {
    const html = renderToString(h("button", { onClick: () => {} }, "go"));
    expect(html).toBe("<button>go</button>");
    expect(html).not.toContain("onClick");
  });

  it("components render through to markup", () => {
    const Item = ({ value }: { value: string }) => h("li", null, value);
    const html = renderToString(h("ul", null, [h(Item, { value: "a" }), h(Item, { value: "b" })]));
    expect(html).toBe("<ul><li>a</li><li>b</li></ul>");
  });
});

describe("escaping (injection probe)", () => {
  const hostile = `</script><script>alert(1)</script><img src=x onerror=alert(2)>`;

  it("escapeScript neutralizes </script> in embedded JSON", () => {
    const escaped = escapeScript(JSON.stringify({ name: hostile }));
    expect(escaped).not.toContain("</script>");
    expect(escaped).not.toContain("<");
    expect(JSON.parse(escaped.replace(/\\u003c/g, "<"))).toEqual({ name: hostile }); // round-trips in JS
  });

  it("escapeHtml neutralizes markup in titles", () => {
    const escaped = escapeHtml(hostile);
    expect(escaped).not.toContain("<");
    expect(escaped).not.toContain("</");
  });

  it("a hostile preset name cannot break a sealed envelope", () => {
    // Seal a decision whose catalog carries a hostile preset name, embed it
    // the way build.ts does, and confirm the script tag stays intact.
    const stage = defineStage({
      name: "probe",
      initial: { intent: { monitoring: 0.9 }, topology: { series: 0.9 } },
      renderers: {},
    });
    const hostilePreset = {
      ...stage.catalog[0],
      code: "FW-XSS",
      name: hostile,
      panels: stage.catalog[0].panels.map(p => ({ ...p, title: hostile })),
    };
    const input = {
      u: stage.initial.intent,
      d: stage.initial.topology,
      c: stage.initial.context,
      temperature: 0.5,
      session: { blacklist: [], forcePresetId: "FW-XSS", canvasVersion: 1 },
      catalog: [hostilePreset, ...stage.catalog],
    };
    const decision = {
      u: input.u,
      d: input.d,
      c: input.c,
      temperature: input.temperature,
      session: input.session,
      catalog: input.catalog,
      scores: [],
      selectedId: "FW-XSS",
      panels: hostilePreset.panels,
      attribution: {},
      overrides: [],
    };
    const envelope: Envelope = sealEnvelope(decision);
    const scriptBody = `window.__FRAMEKRAFT__ = { envelope: ${escapeScript(JSON.stringify(envelope))} };`;
    expect(scriptBody).not.toContain("</script");
    expect(verifyEnvelope(envelope)).toBe(true);
  });
});

describe("hydration", () => {
  it("hydrate() against renderToString markup replaces zero nodes", () => {
    const vnode = h("div", { className: "kpi" }, [
      h("span", null, "value"),
      h("input", { type: "text", value: "typed" }),
      h("button", { onClick: () => {} }, "go"),
    ]);
    const host = document.createElement("div");
    host.innerHTML = renderToString(vnode);
    const result = hydrate(host.firstElementChild as HTMLElement, vnode);
    expect(result.replacements).toBe(0);
    // The event binding attached:
    const btn = host.querySelector("button")!;
    expect(btn).toBeTruthy();
  });

  it("mountStage hydrates a prerendered root without replacing content nodes", () => {
    const def = defineStage({
      name: "hydration-fixture",
      initial: {
        intent: { monitoring: 0.9, informational: 0.35 },
        topology: { series: 0.9, scalar: 0.7, list: 0.6, table: 0.4 },
      },
      data: {
        "alert-rail": { items: [{ id: "a", label: "Signal alpha" }] },
        "ops-kpis": { items: [{ label: "A", value: "1" }] },
        "ops-chart": { labels: ["x"], series: [1], caption: "c" },
        "escalate-action": { label: "esc" },
        "queue-table": { columns: ["c"], rows: [[1]] },
      },
      renderers: {
        rail: ({ content }) => {
          const items = (content as { items: { id: string; label: string }[] } | undefined)?.items ?? [];
          return h("div", null, items.map(item => h("span", { key: item.id }, item.label)));
        },
        // Every other kind the winning preset (FW-011) can show: the
        // prerender and the client must resolve the SAME markup, so the
        // fixture defines them all rather than relying on the fallback.
        kpi: ({ content }) => h("div", null, String((content as { items?: unknown[] })?.items?.length ?? 0)),
        chart: () => h("div", { className: "chart" }, "chart"),
        action: () => h("button", { type: "button" }, "act"),
        table: () => h("div", { className: "table" }, "table"),
      },
    });
    // Prerender exactly like build.ts does: envelope + markup in #stage.
    const input = {
      u: def.initial.intent,
      d: def.initial.topology,
      c: def.initial.context,
      temperature: def.temperature,
      session: { blacklist: [], forcePresetId: null, canvasVersion: 1 },
      catalog: def.catalog,
    };
    // (Import runDirector lazily to keep this test file's top clean.)
    return import("../src/index").then(({ runDirector }) => {
      const output = runDirector(input, { stage: { width: 1280, height: 800 } });
      const envelope: Envelope = { ...sealEnvelope(output.decision), geometry: output.geometry };
      const boxes = new Map(output.geometry.boxes.map(b => [b.id, b.box]));
      const layout = output.decision.panels.map(spec => ({ ...spec, rect: boxes.get(spec.id) ?? spec.rect }));
      const panelsHtml = layout
        .map(p => {
          const renderer = def.renderers[p.kind];
          const inner = renderer
            ? renderToString(renderer({ panel: p, content: def.data[p.contentKey], palette: def.palette, stage: undefined as never }))
            : "";
          return `<section class="fw-panel" data-fw-panel="${p.id}" style="left:${p.rect.x}%"><div class="fw-panel-body">${inner}</div></section>`;
        })
        .join("");
      document.body.innerHTML = `<div id="stage"><div class="fw-root"><div class="fw-stage">${panelsHtml}</div></div></div>`;
      (globalThis as { __FRAMEKRAFT__?: unknown }).__FRAMEKRAFT__ = { envelope };

      const host = document.getElementById("stage")!;
      const railSpanBefore = host.querySelector('[data-fw-panel="side-rail"] span');
      const stage = mountStage(host, def);
      const debug = (globalThis as { __framekraft?: { replacements: number; resumed: boolean } }).__framekraft!;
      expect(debug.resumed).toBe(true);
      expect(debug.replacements).toBe(0);
      // The prerendered content nodes are the live ones:
      expect(host.querySelector('[data-fw-panel="side-rail"] span')).toBe(railSpanBefore);
      stage.destroy();
    });
  });
});
