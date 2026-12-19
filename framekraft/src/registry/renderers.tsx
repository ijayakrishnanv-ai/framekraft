/**
 * Framekraft — the eleven built-in prop renderers.
 *
 * These live in the framework (not in an example app) because the registry is
 * what makes a prop real: a declaration without an implementation can lint and
 * cannot render. Each renderer is registered against its PropDecl in
 * `builtin.ts`.
 *
 * Layout contract: a renderer never assumes a width. Panels are boxes whose
 * size the kernel decides, so every layout that can break at narrow widths is
 * expressed as a class, and `props.css.ts` adapts it with a CONTAINER query —
 * not a media query. A media query would adapt to the viewport, which is the
 * wrong box: a 40%-wide panel in a 1440px stage is 576px, and the same panel in
 * a sidebar is 320px on the same screen.
 */

import type { PropRenderer } from "./prop";

const title = (text: string) => <h3 className="fw-prop-title">{text}</h3>;

const kpi: PropRenderer = ({ panel, content }) => {
  const items = ((content ?? {}) as { items?: { label: string; value: string; delta?: string }[] }).items ?? [];
  return (
    <div className="fw-prop fw-kpi">
      {title(panel.title)}
      <div className="fw-kpi-grid">
        {items.map(item => (
          <div className="fw-kpi-item" key={item.label}>
            <div className="fw-kpi-label">{item.label}</div>
            <div className="fw-kpi-value">{item.value}</div>
            {item.delta && <div className="fw-kpi-delta">{item.delta}</div>}
          </div>
        ))}
      </div>
    </div>
  );
};

const chart: PropRenderer = ({ panel, content }) => {
  const record = (content ?? {}) as { labels?: string[]; series?: number[]; caption?: string };
  const series = record.series ?? [];
  const max = Math.max(...series, 1);
  const peak = series.indexOf(max);
  return (
    <div className="fw-prop fw-chart">
      {title(panel.title)}
      <div className="fw-chart-bars">
        {series.map((v, i) => (
          <span
            key={i}
            className={`fw-chart-bar${i === peak ? " is-peak" : ""}`}
            style={{ height: `${(v / max) * 100}%` }}
            title={String(v)}
          />
        ))}
      </div>
      <div className="fw-chart-labels">
        {(record.labels ?? []).map(l => <span key={l}>{l}</span>)}
      </div>
      {record.caption && <div className="fw-prop-caption">{record.caption}</div>}
    </div>
  );
};

const rail: PropRenderer = ({ panel, content }) => {
  const items = ((content ?? {}) as { items?: { title: string; body?: string; status?: string }[] }).items ?? [];
  return (
    <div className="fw-prop fw-rail">
      {title(panel.title)}
      <div className="fw-rail-list">
        {items.map(item => (
          <div className={`fw-rail-item is-${item.status ?? "ok"}`} key={item.title}>
            <div className="fw-rail-title">{item.title}</div>
            {item.body && <div className="fw-rail-body">{item.body}</div>}
          </div>
        ))}
      </div>
    </div>
  );
};

const action: PropRenderer = ({ content }) => {
  const record = (content ?? {}) as { headline?: string; body?: string; cta?: string; enabled?: boolean };
  return (
    <div className="fw-prop fw-action">
      <div className="fw-action-headline">{record.headline}</div>
      {record.body && <div className="fw-action-body">{record.body}</div>}
      <button className="fw-action-btn" type="button" disabled={record.enabled === false}>
        {record.cta}
      </button>
    </div>
  );
};

const table: PropRenderer = ({ panel, content }) => {
  const record = (content ?? { columns: [], rows: [] }) as { columns: string[]; rows: unknown[][] };
  return (
    <div className="fw-prop fw-table-panel">
      {title(panel.title)}
      <div className="fw-table-scroll">
        <table className="fw-table">
          <thead>
            <tr>{record.columns.map(c => <th key={c}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {record.rows.map((row, i) => (
              <tr key={i}>{row.map((cell, j) => <td key={j}>{String(cell)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const qa: PropRenderer = ({ panel, content }) => {
  const record = (content ?? {}) as { body?: string; items?: string[] };
  return (
    <div className="fw-prop fw-qa">
      {title(panel.title)}
      <p className="fw-qa-body">{record.body}</p>
      {record.items && <ul className="fw-qa-list">{record.items.map(i => <li key={i}>{i}</li>)}</ul>}
    </div>
  );
};

const steps: PropRenderer = ({ panel, content }) => {
  const record = (content ?? { steps: [] }) as { steps: { label: string; status: string }[] };
  return (
    <div className="fw-prop fw-steps">
      {title(panel.title)}
      <ol className="fw-step-list">
        {record.steps.map((step, i) => (
          <li className={`fw-step is-${step.status}`} key={step.label}>
            <span className="fw-step-no">{String(i + 1).padStart(2, "0")}</span>
            <span className="fw-step-label">{step.label}</span>
            <span className="fw-step-status">{step.status.toUpperCase()}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};

const media: PropRenderer = ({ panel, content }) => {
  const record = (content ?? {}) as { title?: string; subtitle?: string };
  return (
    <div className="fw-prop fw-media">
      {title(panel.title)}
      <div className="fw-media-title">{record.title}</div>
      {record.subtitle && <div className="fw-media-sub">{record.subtitle}</div>}
    </div>
  );
};

const carousel: PropRenderer = ({ panel, content }) => {
  const items = ((content ?? {}) as { items?: { title: string; tag: string }[] }).items ?? [];
  return (
    <div className="fw-prop fw-carousel">
      {title(panel.title)}
      <div className="fw-carousel-track">
        {items.map(item => (
          <div className="fw-carousel-card" key={item.title}>
            <span className="fw-carousel-tag">{item.tag}</span>
            <span className="fw-carousel-title">{item.title}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const readout: PropRenderer = ({ panel, content }) => {
  const record = (content ?? {}) as { text?: string; caption?: string };
  return (
    <div className="fw-prop fw-readout">
      {title(panel.title)}
      <p className="fw-readout-text">{record.text}</p>
      {record.caption && <div className="fw-readout-caption">{record.caption}</div>}
    </div>
  );
};

const waveform: PropRenderer = ({ panel, content }) => {
  const bars = ((content ?? {}) as { bars?: number[] }).bars ?? [];
  const max = Math.max(...bars, 1);
  return (
    <div className="fw-prop fw-waveform">
      {title(panel.title)}
      <div className="fw-wave-bars">
        {bars.map((v, i) => <span key={i} className="fw-wave-bar" style={{ height: `${(v / max) * 100}%` }} />)}
      </div>
    </div>
  );
};


/**
 * Form — the first prop with state of its own.
 *
 * The form is not kernel state: a keystroke is not a layout fact, so it must
 * not re-run the decision. The prop subscribes to the handle and calls
 * `ctx.refresh()`, which re-renders THIS panel and nothing else.
 *
 * The value write is guarded in the vdom (never on echo), which is what keeps
 * the caret where the user put it.
 */
const wired = new WeakSet<object>();

const form: PropRenderer = ({ panel, content, refresh }) => {
  const data = (content ?? {}) as {
    form?: unknown;
    fields?: { name: string; label: string; type?: string; placeholder?: string }[];
    submitLabel?: string;
  };
  const handle = data.form as
    | {
        values(): Record<string, unknown>;
        errors(): Record<string, string | undefined>;
        touched(): Record<string, boolean | undefined>;
        set(name: string, value: unknown): void;
        touch(name: string): void;
        submit(): Promise<boolean>;
      }
    | undefined;
  const fields = data.fields ?? [];

  if (!handle) {
    return (
      <div className="fw-prop fw-form">
        {title(panel.title)}
        <p className="fw-form-empty">No form handle supplied.</p>
      </div>
    );
  }

  // Subscribe once per form, not once per render.
  if (!wired.has(handle as object)) {
    wired.add(handle as object);
    handleSubscribe(handle, () => refresh?.());
  }

  const values = handle.values();
  const errors = handle.errors();
  const touched = handle.touched();

  return (
    <div className="fw-prop fw-form">
      {title(panel.title)}
      <form
        className="fw-form-body"
        onSubmit={(event: Event) => {
          event.preventDefault();
          void handle.submit();
        }}
      >
        {fields.map(field => {
          const error = touched[field.name] ? errors[field.name] : undefined;
          return (
            <label className="fw-field" key={field.name} data-fk-field={field.name}>
              <span className="fw-field-label">{field.label}</span>
              <input
                className={error ? "fw-input fw-input-invalid" : "fw-input"}
                type={field.type ?? "text"}
                name={field.name}
                placeholder={field.placeholder ?? ""}
                value={String(values[field.name] ?? "")}
                aria-invalid={error ? "true" : undefined}
                onInput={(event: Event) => {
                  const target = event.target as HTMLInputElement;
                  handle.set(field.name, target.value);
                }}
                onBlur={() => handle.touch(field.name)}
              />
              {error ? <span className="fw-field-error">{error}</span> : null}
            </label>
          );
        })}
        <button className="fw-button" type="submit">{data.submitLabel ?? "Save"}</button>
      </form>
    </div>
  );
};

/** Duck-typed so the renderer does not import the runtime's form module. */
function handleSubscribe(handle: unknown, listener: () => void) {
  const maybe = handle as { subscribe?: (fn: () => void) => void };
  maybe.subscribe?.(listener);
}

const fallback: PropRenderer = ({ panel }) => (
  <div className="fw-prop fw-fallback">
    No renderer for kind <code>{panel.kind}</code>.
  </div>
);

export const BUILTIN_RENDERERS: Record<string, PropRenderer> = {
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
  form,
  __fallback: fallback,
};
