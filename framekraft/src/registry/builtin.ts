/**
 * Framekraft registry — the twelve built-in props.
 *
 * The reference console's panel renderers, rebuilt inside the framework as
 * DECLARATIONS. The example app's renderers remain user-authored; these are
 * the contract-carrying defaults any domain pack can rely on: every kind a
 * preset may name is registered here with modality, minSize, fallback and a
 * text alternative — so masks, the solver and voice mode all hold without
 * the app doing anything.
 */

import type { PropDecl } from "./prop";
import { BUILTIN_RENDERERS } from "./renderers";
import { PropRegistry } from "./prop";

const items = (data: unknown): { label?: string; value?: unknown }[] =>
  (data as { items?: { label?: string; value?: unknown }[] } | undefined)?.items ?? [];

/** data → "label: value" lines; the universal text-alternative helper. */
function lines(data: unknown): string {
  const rows = items(data);
  if (!rows.length) return String((data as { text?: string } | undefined)?.text ?? "").trim();
  return rows.map(r => `${r.label ?? ""}: ${String(r.value ?? "")}`).join("; ");
}

export const BUILTIN_PROPS: PropDecl[] = [
  {
    kind: "readout",
    render: BUILTIN_RENDERERS["readout"],
    accepts: { dataAxes: ["scalar"], record: "{ text: string }" },
    minSize: { w: 260, h: 120 },
    modality: ["TEXT"],
    textAlternative: data => String((data as { text?: string } | undefined)?.text ?? ""),
    fallback: "readout", // terminal: a pure-text prop falls back to itself
    version: "1.0.0",
  },
  {
    kind: "kpi",
    render: BUILTIN_RENDERERS["kpi"],
    accepts: { dataAxes: ["scalar"], record: "{ items: [{ label, value, delta? }] }" },
    minSize: { w: 220, h: 96 },
    modality: ["TEXT"],
    textAlternative: lines,
    fallback: "readout",
    version: "1.0.0",
  },
  {
    kind: "table",
    render: BUILTIN_RENDERERS["table"],
    accepts: { dataAxes: ["table", "list"], record: "{ columns: string[], rows: unknown[][] }" },
    minSize: { w: 320, h: 200 },
    modality: ["TEXT"],
    textAlternative: data => {
      const t = data as { columns?: string[]; rows?: unknown[][] } | undefined;
      if (!t?.columns || !t.rows) return "";
      return `${t.columns.join(" | ")} — ${t.rows.length} rows`;
    },
    fallback: "readout",
    version: "1.0.0",
  },
  {
    kind: "chart",
    render: BUILTIN_RENDERERS["chart"],
    accepts: { dataAxes: ["series"], record: "{ labels: string[], series: number[] }" },
    minSize: { w: 280, h: 160 },
    modality: ["MOTION"],
    textAlternative: data => {
      const c = data as { labels?: string[]; series?: number[] } | undefined;
      if (!c?.labels || !c.series) return "";
      return c.labels.map((l, i) => `${l}: ${c.series?.[i] ?? ""}`).join(", ");
    },
    fallback: "table",
    version: "1.0.0",
  },
  {
    kind: "steps",
    render: BUILTIN_RENDERERS["steps"],
    accepts: { dataAxes: ["tree", "list"], record: "{ steps: [{ title, state }] }" },
    minSize: { w: 240, h: 160 },
    modality: ["MOTION"],
    textAlternative: data =>
      items(data)
        .map((s, i) => `${i + 1}. ${s.label ?? ""}${s.value ? ` (${String(s.value)})` : ""}`)
        .join("; "),
    fallback: "readout",
    version: "1.0.0",
  },
  {
    kind: "rail",
    render: BUILTIN_RENDERERS["rail"],
    accepts: { dataAxes: ["list"], record: "{ items: [{ label, state? }] }" },
    minSize: { w: 220, h: 120 },
    modality: ["TEXT"],
    textAlternative: lines,
    fallback: "readout",
    version: "1.0.0",
  },
  {
    kind: "qa",
    render: BUILTIN_RENDERERS["qa"],
    accepts: { dataAxes: ["list"], record: "{ text: string, items?: [...] }" },
    minSize: { w: 260, h: 140 },
    modality: ["TEXT"],
    textAlternative: data => String((data as { text?: string } | undefined)?.text ?? lines(data)),
    fallback: "readout",
    version: "1.0.0",
  },
  {
    kind: "action",
    render: BUILTIN_RENDERERS["action"],
    accepts: { dataAxes: [], record: "{ label, cta, disabled? }" },
    minSize: { w: 240, h: 140 },
    modality: ["TEXT"],
    textAlternative: data => {
      const a = data as { label?: string; cta?: string } | undefined;
      return [a?.label, a?.cta].filter(Boolean).join(" — ");
    },
    fallback: "readout",
    version: "1.0.0",
  },
  {
    kind: "media",
    render: BUILTIN_RENDERERS["media"],
    accepts: { dataAxes: ["media"], record: "{ src, caption?, poster? }" },
    minSize: { w: 280, h: 180 },
    modality: ["VIDEO"],
    textAlternative: data => String((data as { caption?: string } | undefined)?.caption ?? "video content"),
    fallback: "qa",
    version: "1.0.0",
  },
  {
    kind: "carousel",
    render: BUILTIN_RENDERERS["carousel"],
    accepts: { dataAxes: ["media", "list"], record: "{ items: [{ src, caption }] }" },
    minSize: { w: 300, h: 160 },
    modality: ["VIDEO", "MOTION"],
    textAlternative: data =>
      items(data)
        .map((m, i) => `${i + 1}. ${m.label ?? ""}`)
        .join("; "),
    fallback: "qa",
    version: "1.0.0",
  },
  {
    kind: "waveform",
    render: BUILTIN_RENDERERS["waveform"],
    accepts: { dataAxes: ["series"], record: "{ samples: number[], caption? }" },
    minSize: { w: 260, h: 100 },
    modality: ["AUDIO"],
    textAlternative: data =>
      String((data as { caption?: string } | undefined)?.caption ?? "audio waveform"),
    fallback: "readout",
    version: "1.0.0",
  },
  {
    kind: "form",
    render: BUILTIN_RENDERERS["form"],
    accepts: {
      dataAxes: [],
      record: "{ form, fields: [{ name, label, type?, placeholder? }], submitLabel? }",
    },
    minSize: { w: 280, h: 220 },
    modality: ["TEXT"],
    textAlternative: data => `Form: ${String((data as { title?: string } | undefined)?.title ?? "form")}`,
    fallback: "readout",
    version: "1.0.0",
  },
];

export function builtinPropRegistry(): PropRegistry {
  const reg = new PropRegistry();
  for (const decl of BUILTIN_PROPS) reg.register(decl);
  return reg;
}
