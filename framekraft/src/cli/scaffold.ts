/**
 * Framekraft CLI — `framekraft new <dir>`.
 *
 * Scaffolds a minimal Framekraft app: config, one stage file, panel
 * renderers, styles. The generated stage is a working kernel-driven UI out
 * of the box — `cd <dir> && framekraft dev .` shows a morphing console.
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const CONFIG = `import { defineConfig } from "framekraft";

export default defineConfig({
  title: "My Framekraft App",
  stages: ["./stages/main.tsx"],
  styles: "./styles.css",
});
`;

const STAGE = `/**
 * The stage file IS the app: define the vectors, the data, the renderers —
 * the kernel decides which preset wins and where every panel sits.
 */
import { defineStage, INTENT_CHIPS, mountStage } from "framekraft";
import { renderers } from "../components/panels";

const stage = defineStage({
  name: "main",
  initial: {
    intent: { monitoring: 0.9, informational: 0.3 },
    topology: { series: 0.9, scalar: 0.6, list: 0.5 },
    context: {},
  },
  chips: INTENT_CHIPS.map(c => ({ label: c.label, intent: c.intent, context: c.context })),
  data: {
    "ops-kpis": {
      items: [
        { label: "CONTACT RATE", value: "1,204", delta: "+4.2%" },
        { label: "SLA COMPLIANCE", value: "99.2%", delta: "+0.1pt" },
        { label: "QUEUE DEPTH", value: "37", delta: "-12" },
        { label: "ACTIVE AGENTS", value: "86", delta: "+3" },
      ],
    },
    "alert-rail": {
      items: [
        { title: "SLA breach risk — Billing", body: "Predicted in 18 min", status: "warn" },
        { title: "Refund spike — EU region", body: "+31% hour-over-hour", status: "crit" },
        { title: "Staffing nominal — APAC", body: "Coverage 104%", status: "ok" },
      ],
    },
  },
  renderers,
});

export default stage;

if (typeof document !== "undefined") {
  const host = document.getElementById("stage");
  if (host) mountStage(host, stage);
}
`;

const PANELS = `import type { PanelRenderer } from "framekraft";

export const kpi: PanelRenderer = ({ content }) => {
  const { items } = (content ?? { items: [] }) as {
    items: { label: string; value: string; delta: string }[];
  };
  return (
    <div style={{ display: "flex", gap: "12px", height: "100%" }}>
      {items.map(item => (
        <div key={item.label} style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <span style={{ fontSize: "9px", letterSpacing: "0.14em", color: "var(--fw-text-muted)" }}>{item.label}</span>
          <span style={{ fontSize: "22px", fontWeight: 600 }}>{item.value}</span>
          <span style={{ fontSize: "10px", color: "var(--fw-verified)" }}>{item.delta}</span>
        </div>
      ))}
    </div>
  );
};

export const rail: PanelRenderer = ({ content }) => {
  const { items } = (content ?? { items: [] }) as {
    items: { title: string; body?: string; status?: string }[];
  };
  const color = (s?: string) => (s === "crit" ? "var(--fw-critical)" : s === "warn" ? "var(--fw-warning)" : "var(--fw-verified)");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      {items.map(item => (
        <div key={item.title} style={{ borderLeft: "2px solid " + color(item.status), paddingLeft: "8px" }}>
          <div style={{ fontSize: "11px" }}>{item.title}</div>
          {item.body && <div style={{ fontSize: "10px", color: "var(--fw-text-muted)" }}>{item.body}</div>}
        </div>
      ))}
    </div>
  );
};

export const renderers = { kpi, rail };
`;

const STYLES = `/* App-level styles. Panels are positioned by the kernel; style their
   interiors here. Colors always come from the palette CSS variables. */
.fw-panel-body h3 { margin: 0; font-size: 10px; letter-spacing: 0.2em; color: var(--fw-text-muted); }
`;

export async function scaffoldApp(dirArg: string) {
  const dir = resolve(dirArg);
  mkdirSync(join(dir, "stages"), { recursive: true });
  mkdirSync(join(dir, "components"), { recursive: true });
  writeFileSync(join(dir, "framekraft.config.ts"), CONFIG);
  writeFileSync(join(dir, "stages", "main.tsx"), STAGE);
  writeFileSync(join(dir, "components", "panels.tsx"), PANELS);
  writeFileSync(join(dir, "styles.css"), STYLES);
  console.log(`[framekraft] scaffolded ${dir}`);
  console.log(`  framekraft.config.ts · stages/main.tsx · components/panels.tsx · styles.css`);
  console.log(`  next: framekraft dev ${dir}`);
}
