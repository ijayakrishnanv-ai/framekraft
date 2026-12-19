/**
 * Framekraft — built-in prop stylesheet.
 *
 * Everything here is expressed with a CONTAINER query, never a media query.
 * The box that matters is the panel, not the viewport: a 35%-wide rail is
 * 500px in a 1440px stage and 137px on a phone, and a panel inside a sidebar
 * can be narrow on a desktop. `container-type: inline-size` on the panel body
 * makes `@container` measure the right box, so a prop adapts without the
 * runtime re-rendering it — which matters, because content mounts once.
 *
 * Emitted into every built page by the CLI alongside the base styles.
 */
export const PROP_CSS = `
.fw-panel-body { container-type: inline-size; container-name: panel; }
.fw-prop { display: flex; flex-direction: column; gap: 8px; height: 100%; min-height: 0; }
.fw-prop-title { margin: 0; font-size: 10px; letter-spacing: .22em; color: var(--fw-text-muted); font-weight: 500; }
.fw-prop-caption { font-size: 10px; color: var(--fw-text-muted); }

/* kpi — a row that becomes a grid, then a single column, as the panel narrows */
.fw-kpi-grid { flex: 1; display: grid; gap: 12px 16px; align-content: center;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); min-height: 0; }
.fw-kpi-item { min-width: 0; }
.fw-kpi-label { font-size: 9px; letter-spacing: .14em; color: var(--fw-text-muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fw-kpi-value { font-size: 20px; font-weight: 600; color: var(--fw-text); font-variant-numeric: tabular-nums; }
.fw-kpi-delta { font-size: 10px; color: var(--fw-verified); }

/* chart */
.fw-chart-bars { flex: 1; display: flex; align-items: flex-end; gap: 6px; min-height: 0; padding: 4px 2px; }
.fw-chart-bar { flex: 1; min-width: 3px; border-radius: 2px; background: color-mix(in srgb, var(--fw-accent) 35%, transparent); }
.fw-chart-bar.is-peak { background: var(--fw-accent); }
.fw-chart-labels { display: flex; justify-content: space-between; font-size: 9px; color: var(--fw-text-muted); }

/* rail */
.fw-rail-list { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 10px; }
.fw-rail-item { border-left: 2px solid var(--fw-verified); padding-left: 10px; }
.fw-rail-item.is-warn { border-left-color: var(--fw-warning); }
.fw-rail-item.is-crit { border-left-color: var(--fw-critical); }
.fw-rail-title { font-size: 12px; color: var(--fw-text); }
.fw-rail-body { font-size: 10px; color: var(--fw-text-muted); margin-top: 2px; }

/* action */
.fw-action { justify-content: center; }
.fw-action-headline { font-size: 14px; font-weight: 600; color: var(--fw-text); }
.fw-action-body { font-size: 11px; color: var(--fw-text-muted); line-height: 1.6; }
.fw-action-btn { align-self: flex-start; min-height: 44px; padding: 0 18px; border-radius: 4px; border: 0;
  background: var(--fw-accent); color: var(--fw-bg); font: inherit; font-size: 11px; letter-spacing: .14em;
  font-weight: 600; cursor: pointer; }
.fw-action-btn[disabled] { opacity: .4; cursor: not-allowed; }
.fw-action-btn:focus-visible { outline: 2px solid var(--fw-accent); outline-offset: 2px; }

/* table — scrolls inside its panel instead of clipping */
.fw-table-scroll { flex: 1; min-height: 0; overflow: auto; }
.fw-table { width: 100%; border-collapse: collapse; font-size: 11px; }
.fw-table th { text-align: left; font-size: 9px; letter-spacing: .16em; color: var(--fw-text-muted);
  font-weight: 500; padding: 4px 8px 4px 0; border-bottom: 1px solid var(--fw-border); white-space: nowrap; }
.fw-table td { padding: 5px 8px 5px 0; border-bottom: 1px solid color-mix(in srgb, var(--fw-border) 50%, transparent);
  color: var(--fw-text-muted); }
.fw-table td:first-child { color: var(--fw-text); }

/* qa */
.fw-qa-body { margin: 0; font-size: 12.5px; line-height: 1.7; color: var(--fw-text); max-width: 72ch; }
.fw-qa-list { margin: 0; padding-left: 18px; font-size: 11px; color: var(--fw-text-muted); line-height: 1.8; }

/* steps */
.fw-step-list { margin: 0; padding: 0; list-style: none; flex: 1; display: flex; flex-direction: column; gap: 10px; }
.fw-step { display: flex; gap: 10px; align-items: baseline; }
.fw-step-no { font-size: 11px; color: var(--fw-text-muted); font-variant-numeric: tabular-nums; }
.fw-step.is-done .fw-step-no, .fw-step.is-done .fw-step-status { color: var(--fw-verified); }
.fw-step.is-active .fw-step-no, .fw-step.is-active .fw-step-status { color: var(--fw-accent); }
.fw-step-label { font-size: 12.5px; color: var(--fw-text); }
.fw-step.is-todo .fw-step-label { color: var(--fw-text-muted); }
.fw-step-status { font-size: 9px; letter-spacing: .14em; color: var(--fw-text-muted); margin-left: auto; }

/* media */
.fw-media { justify-content: flex-end; padding: 16px; border-radius: 4px; border: 1px solid var(--fw-border);
  background: radial-gradient(ellipse 90% 70% at 30% 20%,
    color-mix(in srgb, var(--fw-accent) 22%, transparent), transparent 70%), var(--fw-surface-raised); }
.fw-media-title { font-size: 22px; font-weight: 700; letter-spacing: -.01em; }
.fw-media-sub { font-size: 12px; color: var(--fw-text-muted); }

/* carousel — cards resize with the panel, never a fixed 31% */
.fw-carousel-track { flex: 1; display: flex; gap: 10px; overflow: auto; align-items: stretch; min-height: 0; }
.fw-carousel-card { flex: 0 0 clamp(120px, 31%, 260px); border-radius: 4px; border: 1px solid var(--fw-border);
  background: var(--fw-surface-raised); padding: 12px; display: flex; flex-direction: column;
  justify-content: space-between; gap: 8px; }
.fw-carousel-tag { font-size: 8px; letter-spacing: .18em; color: var(--fw-accent); }
.fw-carousel-title { font-size: 13px; font-weight: 600; }

/* readout */
.fw-readout { justify-content: center; }
.fw-readout-text { margin: 0; font-size: 24px; line-height: 1.45; font-weight: 500; max-width: 60ch; }
.fw-readout-caption { font-size: 10px; color: var(--fw-text-muted); letter-spacing: .12em; }

/* waveform */
.fw-wave-bars { flex: 1; display: flex; align-items: center; gap: 3px; min-height: 0; }
.fw-wave-bar { flex: 1; min-width: 2px; background: var(--fw-accent); opacity: .8; border-radius: 1px; }

.fw-fallback { font-size: 11px; color: var(--fw-text-muted); }

/* ── container adaptations: the panel's own width, not the viewport's ────── */
@container panel (max-width: 420px) {
  .fw-kpi-grid { grid-template-columns: repeat(auto-fit, minmax(88px, 1fr)); gap: 10px 12px; }
  .fw-kpi-value { font-size: 17px; }
  .fw-readout-text { font-size: 18px; }
  .fw-media-title { font-size: 17px; }
  .fw-chart-labels { font-size: 8px; }
  .fw-carousel-card { flex-basis: clamp(110px, 62%, 220px); }
  .fw-qa-body { font-size: 12px; }
}
@container panel (max-width: 300px) {
  .fw-kpi-grid { grid-template-columns: 1fr 1fr; }
  .fw-kpi-value { font-size: 15px; }
  .fw-step-status { display: none; }
  .fw-chart-labels span:nth-child(even) { display: none; }
}
@media (prefers-reduced-motion: reduce) { .fw-prop * { transition: none !important; animation: none !important; } }

/* ── form ──────────────────────────────────────────────────────────────── */
.fw-form-body{display:flex;flex-direction:column;gap:10px;min-height:0;overflow:auto}
.fw-field{display:flex;flex-direction:column;gap:4px}
.fw-field-label{font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:var(--fw-muted,#5A6B7B)}
.fw-input{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:6px;border:1px solid var(--fw-line,#C9D3DC);background:var(--fw-surface,#fff);color:inherit;font:inherit;font-size:13px}
.fw-input:focus-visible{outline:2px solid var(--fw-accent,#0E7490);outline-offset:1px}
.fw-input-invalid{border-color:var(--fw-danger,#B42318)}
.fw-field-error{font-size:11px;color:var(--fw-danger,#B42318)}
.fw-form-empty{font-size:12px;color:var(--fw-muted,#5A6B7B);margin:0}
.fw-button{align-self:flex-start;padding:8px 14px;border-radius:6px;border:1px solid transparent;background:var(--fw-accent,#0E7490);color:#fff;font:inherit;font-size:13px;cursor:pointer}
.fw-button:hover{filter:brightness(1.06)}
.fw-button:focus-visible{outline:2px solid var(--fw-accent,#0E7490);outline-offset:2px}
`;
