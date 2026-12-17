/**
 * User-authored panel renderers — one component per PanelKind.
 *
 * A renderer receives the solved panel (the kernel decided WHERE it lives),
 * its bound content record, the palette, and the stage handle. It returns a
 * VNode; the framework mounts it inside the panel chrome. Colors always come
 * from var(--fw-*) — the Prop Engine contract: a palette swap re-themes every
 * renderer without code changes.
 *
 * To add a panel kind: extend PanelKind in core/types, add a renderer here,
 * and reference the kind from a preset's panels.
 */

import type { PanelRenderer } from "framekraft";
import type {
  ActionRecord,
  KpiItem,
  QaRecord,
  RailItem,
  StepRecord,
  TableRecord,
} from "./content";

const muted = "var(--fw-text-muted)";
const accent = "var(--fw-accent)";

const Title = ({ children }: { children: unknown }) => (
  <h3 style={{ margin: 0, fontSize: 10, letterSpacing: "0.22em", color: muted }}>{children}</h3>
);

export const kpi: PanelRenderer = ({ panel, content }) => {
  const { items } = (content ?? { items: [] }) as { items: KpiItem[] };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, height: "100%" }}>
      <Title>{panel.title}</Title>
      <div style={{ flex: 1, display: "flex", gap: 16, alignItems: "center", minHeight: 0 }}>
        {items.map(item => (
          <div key={item.label} style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 9, letterSpacing: "0.14em", color: muted }}>{item.label}</div>
            <div style={{ fontSize: 20, fontWeight: 600, color: "var(--fw-text)" }}>{item.value}</div>
            <div style={{ fontSize: 10, color: "var(--fw-verified)" }}>{item.delta}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const chart: PanelRenderer = ({ panel, content }) => {
  const record = content as { labels?: string[]; series?: number[]; caption?: string } | undefined;
  const series = record?.series ?? [];
  const max = Math.max(...series, 1);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, height: "100%" }}>
      <Title>{panel.title}</Title>
      <div style={{ flex: 1, display: "flex", alignItems: "flex-end", gap: 6, minHeight: 0, padding: "4px 2px" }}>
        {series.map((v, i) => (
          <div
            key={i}
            title={String(v)}
            style={{
              flex: 1,
              height: `${(v / max) * 100}%`,
              background: i === series.length - 3 ? accent : "color-mix(in srgb, var(--fw-accent) 35%, transparent)",
              borderRadius: 2,
              minWidth: 4,
            }}
          />
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, color: muted }}>
        {(record?.labels ?? []).map(l => (
          <span key={l}>{l}</span>
        ))}
      </div>
      {record?.caption && <div style={{ fontSize: 10, color: muted }}>{record.caption}</div>}
    </div>
  );
};

export const rail: PanelRenderer = ({ panel, content }) => {
  const { items } = (content ?? { items: [] }) as { items: RailItem[] };
  const statusColor = (s?: RailItem["status"]) =>
    s === "crit" ? "var(--fw-critical)" : s === "warn" ? "var(--fw-warning)" : "var(--fw-verified)";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, height: "100%" }}>
      <Title>{panel.title}</Title>
      <div style={{ flex: 1, overflow: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
        {items.map(item => (
          <div key={item.title} style={{ borderLeft: `2px solid ${statusColor(item.status)}`, paddingLeft: 10 }}>
            <div style={{ fontSize: 12, color: "var(--fw-text)" }}>{item.title}</div>
            {item.body && <div style={{ fontSize: 10, color: muted, marginTop: 2 }}>{item.body}</div>}
          </div>
        ))}
      </div>
    </div>
  );
};

export const action: PanelRenderer = ({ content }) => {
  const record = (content ?? {}) as Partial<ActionRecord>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, height: "100%", justifyContent: "center" }}>
      <div style={{ fontSize: 14, fontWeight: 600, color: "var(--fw-text)" }}>{record.headline}</div>
      {record.body && <div style={{ fontSize: 11, color: muted, lineHeight: 1.6 }}>{record.body}</div>}
      <button
        type="button"
        disabled={record.enabled === false}
        style={{
          alignSelf: "flex-start",
          minHeight: 44,
          padding: "0 18px",
          borderRadius: 4,
          border: "none",
          cursor: record.enabled === false ? "not-allowed" : "pointer",
          background: "var(--fw-accent)",
          color: "var(--fw-bg)",
          font: "inherit",
          fontSize: 11,
          letterSpacing: "0.14em",
          fontWeight: 600,
          opacity: record.enabled === false ? 0.4 : 1,
        }}
      >
        {record.cta}
      </button>
    </div>
  );
};

export const table: PanelRenderer = ({ panel, content }) => {
  const record = (content ?? { columns: [], rows: [] }) as TableRecord;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, height: "100%" }}>
      <Title>{panel.title}</Title>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
        <thead>
          <tr>
            {record.columns.map(col => (
              <th
                key={col}
                style={{
                  textAlign: "left",
                  fontSize: 9,
                  letterSpacing: "0.16em",
                  color: muted,
                  padding: "4px 8px 4px 0",
                  borderBottom: "1px solid var(--fw-border)",
                  fontWeight: 500,
                }}
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {record.rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td
                  key={j}
                  style={{
                    padding: "5px 8px 5px 0",
                    borderBottom: "1px solid color-mix(in srgb, var(--fw-border) 50%, transparent)",
                    color: j === 0 ? "var(--fw-text)" : muted,
                  }}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const qa: PanelRenderer = ({ panel, content }) => {
  const record = (content ?? {}) as Partial<QaRecord>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, height: "100%" }}>
      <Title>{panel.title}</Title>
      <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.7, color: "var(--fw-text)", maxWidth: "72ch" }}>
        {record.body}
      </p>
      {record.items && (
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 11, color: muted, lineHeight: 1.8 }}>
          {record.items.map(item => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
};

export const steps: PanelRenderer = ({ panel, content }) => {
  const record = (content ?? { steps: [] }) as StepRecord;
  const color = (s: StepRecord["steps"][number]["status"]) =>
    s === "done" ? "var(--fw-verified)" : s === "active" ? accent : muted;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, height: "100%" }}>
      <Title>{panel.title}</Title>
      <ol style={{ margin: 0, padding: 0, listStyle: "none", flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
        {record.steps.map((step, i) => (
          <li key={step.label} style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
            <span style={{ color: color(step.status), fontSize: 11 }}>{String(i + 1).padStart(2, "0")}</span>
            <span style={{ fontSize: 12.5, color: step.status === "todo" ? muted : "var(--fw-text)" }}>{step.label}</span>
            <span style={{ fontSize: 9, letterSpacing: "0.14em", color: color(step.status) }}>{step.status.toUpperCase()}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};

export const media: PanelRenderer = ({ panel, content }) => {
  const record = (content ?? {}) as { title?: string; subtitle?: string };
  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
        gap: 4,
        padding: 16,
        borderRadius: 4,
        background:
          "radial-gradient(ellipse 90% 70% at 30% 20%, color-mix(in srgb, var(--fw-accent) 22%, transparent), transparent 70%), var(--fw-surface-raised)",
        border: "1px solid var(--fw-border)",
      }}
    >
      <Title>{panel.title}</Title>
      <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.01em" }}>{record.title}</div>
      {record.subtitle && <div style={{ fontSize: 12, color: muted }}>{record.subtitle}</div>}
    </div>
  );
};

export const carousel: PanelRenderer = ({ panel, content }) => {
  const { items } = (content ?? { items: [] }) as { items: { title: string; tag: string }[] };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, height: "100%" }}>
      <Title>{panel.title}</Title>
      <div style={{ flex: 1, display: "flex", gap: 10, overflow: "hidden", alignItems: "stretch" }}>
        {items.map(item => (
          <div
            key={item.title}
            style={{
              flex: "0 0 31%",
              minWidth: 120,
              borderRadius: 4,
              border: "1px solid var(--fw-border)",
              background: "var(--fw-surface-raised)",
              padding: 12,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <span style={{ fontSize: 8, letterSpacing: "0.18em", color: accent }}>{item.tag}</span>
            <span style={{ fontSize: 13, fontWeight: 600 }}>{item.title}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const readout: PanelRenderer = ({ panel, content }) => {
  const record = (content ?? {}) as { text?: string; caption?: string };
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 10, height: "100%" }}>
      <Title>{panel.title}</Title>
      <p style={{ margin: 0, fontSize: 24, lineHeight: 1.45, fontWeight: 500, maxWidth: "60ch" }}>{record.text}</p>
      {record.caption && <div style={{ fontSize: 10, color: muted, letterSpacing: "0.12em" }}>{record.caption}</div>}
    </div>
  );
};

export const waveform: PanelRenderer = ({ panel, content }) => {
  const { bars } = (content ?? { bars: [] }) as { bars: number[] };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, height: "100%" }}>
      <Title>{panel.title}</Title>
      <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 3 }}>
        {bars.map((v, i) => (
          <span
            key={i}
            style={{ flex: 1, height: `${(v / Math.max(...bars, 1)) * 100}%`, background: accent, borderRadius: 1, opacity: 0.8 }}
          />
        ))}
      </div>
    </div>
  );
};

export const fallback: PanelRenderer = ({ panel }) => (
  <div style={{ fontSize: 11, color: muted }}>
    No renderer for kind <code>{panel.kind}</code> — add one in components/panels.tsx.
  </div>
);

export const renderers = {
  kpi,
  chart,
  rail,
  action,
  table,
  qa,
  steps,
  media,
  carousel,
  readout,
  waveform,
  __fallback: fallback,
};
