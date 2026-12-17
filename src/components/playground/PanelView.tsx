/**
 * Prop Engine renderer — every panel chrome + body.
 *
 * Theming contract: PanelChrome injects CSS custom properties from the active
 * palette (--accc/--okc/--warnc/--critc/--bgc/--panelc/--raisedc/--linec/
 * --paperc/--fogc) so a Studio palette override (Π_k swap) re-themes the whole
 * stage without recompiling. Translucent variants use color-mix(in srgb, …).
 * Never hardcode hex here — the palette pipeline is the product.
 *
 * Panel kinds: kpi, chart, table, feed, steps, prose, media, voice, waveform.
 * Add a kind -> extend PanelSpec.kind in contracts + a renderer branch here +
 * a content record in src/lib/content.ts.
 */

import { useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  ChevronRight,
  Circle,
  CircleDot,
  Loader2,
  Lock,
  Mic,
  Play,
} from "lucide-react";
import type { PanelSpec, PaletteDefinition } from "@contracts/framekraft";
import { CONTENT, type Tone } from "@/lib/content";
import { cn } from "@/lib/utils";

const TONE_VAR: Record<Tone, string> = {
  ok: "var(--okc)",
  warn: "var(--warnc)",
  crit: "var(--critc)",
  neutral: "var(--fogc)",
};

function KpiBody({ contentKey }: { contentKey: string }) {
  const c = CONTENT[contentKey];
  if (!c || c.kind !== "kpi") return null;
  return (
    <div
      className="grid h-full gap-2 p-2 content-start"
      style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(104px, 100%), 1fr))" }}
    >
      {c.data.tiles.map((t, i) => (
        <div
          key={t.label}
          className="rounded-sm px-2.5 py-2 flex flex-col justify-center min-h-[44px]"
          style={{
            border: `1px solid color-mix(in srgb, ${t.tone === "neutral" ? "var(--linec)" : TONE_VAR[t.tone]} 40%, transparent)`,
            background: "color-mix(in srgb, var(--panelc) 60%, transparent)",
            transitionDelay: `${i * 60}ms`,
          }}
        >
          <span
            className="mono text-[9px] tracking-[0.14em] truncate"
            style={{ color: "var(--fogc)" }}
          >
            {t.label}
          </span>
          <span
            className="mono text-base lg:text-xl tabular leading-tight truncate"
            style={{ color: "var(--paperc)" }}
          >
            {t.value}
          </span>
          <span className="mono text-[9px] tabular truncate" style={{ color: TONE_VAR[t.tone] }}>
            {t.delta}
          </span>
        </div>
      ))}
    </div>
  );
}

function ChartBody({ contentKey }: { contentKey: string }) {
  const c = CONTENT[contentKey];
  if (!c || c.kind !== "chart") return null;
  const { series, secondary, labels, unit, title } = c.data;
  const W = 560;
  const H = 200;
  const max = Math.max(...series) * 1.15;
  const pts = (arr: number[]) =>
    arr.map((v, i) => `${(i / (arr.length - 1)) * W},${H - (v / max) * H}`).join(" ");
  return (
    <div className="flex flex-col h-full p-3">
      <div className="flex items-baseline justify-between mb-1">
        <span className="mono text-[9px] tracking-[0.18em]" style={{ color: "var(--fogc)" }}>
          {title}
        </span>
        <span className="mono text-[9px] tabular" style={{ color: "var(--fogc)" }}>
          {unit}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="flex-1 w-full min-h-0"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {[0.25, 0.5, 0.75].map(f => (
          <line
            key={f}
            x1="0"
            x2={W}
            y1={H * f}
            y2={H * f}
            stroke="var(--linec)"
            strokeWidth="1"
          />
        ))}
        <polyline
          points={pts(secondary)}
          fill="none"
          stroke="var(--fogc)"
          strokeWidth="1"
          strokeDasharray="3 4"
          opacity="0.5"
        />
        <polyline points={pts(series)} fill="none" stroke="var(--accc)" strokeWidth="1.75" />
        {series.map((v, i) => (
          <circle
            key={i}
            cx={(i / (series.length - 1)) * W}
            cy={H - (v / max) * H}
            r="2.5"
            fill="var(--panelc)"
            stroke="var(--accc)"
            strokeWidth="1.5"
          />
        ))}
      </svg>
      <div
        className="flex justify-between mono text-[8px] tabular pt-1"
        style={{ color: "var(--fogc)" }}
      >
        {labels.map(l => (
          <span key={l}>{l}:00</span>
        ))}
      </div>
    </div>
  );
}

function RailBody({ contentKey }: { contentKey: string }) {
  const c = CONTENT[contentKey];
  if (!c || c.kind !== "rail") return null;
  return (
    <ul className="divide-y h-full overflow-y-auto" style={{ "--tw-divide-opacity": 0.6 } as React.CSSProperties}>
      {c.data.items.map(item => (
        <li
          key={item.title}
          className="flex items-start gap-2.5 px-3 py-2.5 min-h-[44px]"
          style={{ borderColor: "var(--linec)", borderBottomWidth: 1, borderBottomStyle: "solid" }}
        >
          <span
            className="h-1.5 w-1.5 rounded-full mt-1.5 shrink-0"
            style={{ background: TONE_VAR[item.tone] }}
          />
          <div className="min-w-0">
            <p className="text-[12px] leading-snug" style={{ color: "var(--paperc)", opacity: 0.9 }}>
              {item.title}
            </p>
            <p className="mono text-[9px] tracking-wider mt-0.5" style={{ color: "var(--fogc)" }}>
              {item.meta}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ActionBody({ contentKey }: { contentKey: string }) {
  const c = CONTENT[contentKey];
  const [ack, setAck] = useState(false);
  if (!c || c.kind !== "action") return null;
  return (
    <div className="flex flex-col h-full p-3">
      <div className="flex items-center gap-2">
        {c.data.gated && (
          <Lock className="h-3 w-3 shrink-0" style={{ color: "var(--warnc)" }} aria-hidden="true" />
        )}
        <span className="mono text-[10px] tracking-[0.18em]" style={{ color: TONE_VAR[c.data.tone] }}>
          {c.data.title}
        </span>
      </div>
      <p
        className="text-[12px] leading-relaxed mt-1.5 flex-1"
        style={{ color: "var(--paperc)", opacity: 0.8 }}
      >
        {c.data.body}
      </p>
      <button
        type="button"
        onClick={() => setAck(a => !a)}
        className={cn(
          "mt-2 h-10 min-h-[44px] rounded-sm border mono text-[10px] tracking-[0.16em] flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 cursor-pointer",
        )}
        style={
          ack
            ? {
                background: "color-mix(in srgb, var(--okc) 10%, transparent)",
                borderColor: "var(--okc)",
                color: "var(--okc)",
              }
            : {
                background: "color-mix(in srgb, var(--panelc) 70%, transparent)",
                borderColor:
                  c.data.tone === "neutral" ? "var(--linec)" : TONE_VAR[c.data.tone],
                color: TONE_VAR[c.data.tone],
              }
        }
      >
        {ack ? <CheckCircle2 className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        {ack ? "ACKNOWLEDGED" : c.data.cta}
      </button>
    </div>
  );
}

function TableBody({ contentKey }: { contentKey: string }) {
  const c = CONTENT[contentKey];
  if (!c || c.kind !== "table") return null;
  const { columns, rows, highlight, urgent } = c.data;
  return (
    <div className="h-full overflow-auto">
      <table className="w-full text-left">
        <thead className="sticky top-0" style={{ background: "var(--panelc)" }}>
          <tr>
            {columns.map(col => (
              <th
                key={col}
                className="mono text-[8.5px] tracking-[0.16em] font-medium px-3 py-2 whitespace-nowrap"
                style={{ color: "var(--fogc)", borderBottom: "1px solid var(--linec)" }}
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr
              key={ri}
              style={{
                borderBottom: "1px solid color-mix(in srgb, var(--linec) 50%, transparent)",
                background: highlight?.includes(ri)
                  ? "color-mix(in srgb, var(--accc) 5%, transparent)"
                  : urgent?.includes(ri)
                    ? "color-mix(in srgb, var(--warnc) 5%, transparent)"
                    : undefined,
              }}
            >
              {row.map((cell, ci) => (
                <td
                  key={ci}
                  className="px-3 py-2 text-[11.5px] whitespace-nowrap"
                  style={{
                    color: /URGENT|REQUIRED/.test(cell)
                      ? "var(--critc)"
                      : /ELIGIBLE|OK|AUTO-APPROVE/.test(cell)
                        ? "var(--okc)"
                        : ci === 0
                          ? "var(--paperc)"
                          : "var(--fogc)",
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
}

function QaBody({ contentKey }: { contentKey: string }) {
  const c = CONTENT[contentKey];
  if (!c || c.kind !== "qa") return null;
  return (
    <div className="p-3.5 h-full overflow-y-auto">
      {c.data.heading && (
        <h3
          className="text-[15px] lg:text-lg font-semibold leading-snug text-balance"
          style={{ color: "var(--paperc)" }}
        >
          {c.data.heading}
        </h3>
      )}
      {c.data.body.map((p, i) => (
        <p
          key={i}
          className={cn(
            "leading-relaxed max-w-[68ch]",
            i === 0 ? "mt-1" : "mt-2.5",
            !c.data.heading && i === 0 ? "text-[12.5px]" : "",
          )}
          style={{ color: "var(--paperc)", opacity: 0.75 }}
        >
          {p}
        </p>
      ))}
      {c.data.footnote && (
        <p
          className="mono text-[8.5px] tracking-[0.14em] mt-3 pt-2"
          style={{ color: "var(--fogc)", borderTop: "1px solid var(--linec)" }}
        >
          {c.data.footnote}
        </p>
      )}
    </div>
  );
}

function StepsBody({ contentKey }: { contentKey: string }) {
  const c = CONTENT[contentKey];
  const [open, setOpen] = useState(2);
  if (!c || c.kind !== "steps") return null;
  return (
    <ol className="p-3 space-y-1 h-full overflow-y-auto">
      {c.data.steps.map((s, i) => {
        const active = i === open;
        return (
          <li key={s.label}>
            <button
              type="button"
              onClick={() => setOpen(i)}
              className={cn(
                "w-full flex items-start gap-3 rounded-sm border px-3 py-2.5 min-h-[44px] text-left transition-colors focus-visible:outline-none focus-visible:ring-2 cursor-pointer",
                active ? "" : "border-transparent hover:bg-[color-mix(in_srgb,var(--raisedc)_50%,transparent)]",
              )}
              style={
                active
                  ? { background: "var(--raisedc)", borderColor: "var(--linec)" }
                  : undefined
              }
            >
              {s.state === "done" ? (
                <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" style={{ color: "var(--okc)" }} />
              ) : s.state === "active" ? (
                <CircleDot className="h-4 w-4 mt-0.5 shrink-0" style={{ color: "var(--accc)" }} />
              ) : (
                <Circle className="h-4 w-4 mt-0.5 shrink-0" style={{ color: "var(--fogc)" }} />
              )}
              <span className="min-w-0">
                <span
                  className="mono text-[10px] tracking-[0.14em] block"
                  style={{
                    color:
                      s.state === "done"
                        ? "var(--okc)"
                        : s.state === "active"
                          ? "var(--accc)"
                          : "var(--fogc)",
                  }}
                >
                  {String(i + 1).padStart(2, "0")} · {s.label}
                </span>
                {active && (
                  <span
                    className="text-[12px] leading-snug block mt-1"
                    style={{ color: "var(--paperc)", opacity: 0.75 }}
                  >
                    {s.desc}
                  </span>
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function CarouselBody({ contentKey }: { contentKey: string }) {
  const c = CONTENT[contentKey];
  if (!c || c.kind !== "carousel") return null;
  return (
    <div className="h-full overflow-x-auto flex gap-2.5 p-3 snap-x snap-mandatory">
      {c.data.items.map((item, i) => (
        <div
          key={item.title}
          className="snap-start shrink-0 w-[58%] sm:w-[38%] h-full rounded-sm p-3 flex flex-col justify-between"
          style={{
            border: `1px solid ${item.tone === "neutral" ? "var(--linec)" : TONE_VAR[item.tone]}`,
            background: "color-mix(in srgb, var(--panelc) 60%, transparent)",
          }}
        >
          <div>
            <div
              className="h-16 sm:h-20 rounded-sm relative overflow-hidden bg-grid-faint"
              style={{ backgroundColor: "var(--raisedc)" }}
            >
              <span
                className="absolute left-2 bottom-1.5 mono text-[9px] tracking-widest"
                style={{ color: TONE_VAR[item.tone] }}
              >
                {String(i + 1).padStart(2, "0")}
              </span>
            </div>
            <p className="text-[12.5px] mt-2 leading-snug" style={{ color: "var(--paperc)" }}>
              {item.title}
            </p>
          </div>
          <p className="mono text-[8.5px] tracking-[0.14em] mt-2" style={{ color: "var(--fogc)" }}>
            {item.meta}
          </p>
        </div>
      ))}
    </div>
  );
}

function MediaBody({ contentKey }: { contentKey: string }) {
  const c = CONTENT[contentKey];
  const dots = useMemo(() => {
    const arr: { cx: number; cy: number; r: number; o: number }[] = [];
    for (let y = 0; y < 9; y++) {
      for (let x = 0; x < 14; x++) {
        const w = Math.sin(x * 0.7 + y * 0.5) * 0.5 + 0.5;
        arr.push({
          cx: 20 + x * 40,
          cy: 24 + y * 26 + Math.sin(x * 0.9) * 6,
          r: 1.2 + w * 2.2,
          o: 0.15 + w * 0.6,
        });
      }
    }
    return arr;
  }, []);
  if (!c || c.kind !== "media") return null;
  return (
    <div
      className="relative h-full overflow-hidden"
      style={{ background: "color-mix(in srgb, var(--raisedc) 40%, transparent)" }}
    >
      <svg
        viewBox="0 0 600 260"
        className="absolute inset-0 w-full h-full"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {dots.map((d, i) => (
          <circle key={i} cx={d.cx} cy={d.cy} r={d.r} fill="var(--accc)" opacity={d.o} />
        ))}
      </svg>
      <div
        className="absolute inset-0 flex flex-col justify-end p-4"
        style={{ background: "color-mix(in srgb, var(--bgc) 10%, transparent)" }}
      >
        <span className="mono text-[9px] tracking-[0.24em]" style={{ color: "var(--accc)" }}>
          {c.data.title}
        </span>
        <span
          className="text-[15px] lg:text-xl font-semibold leading-tight max-w-[24ch]"
          style={{ color: "var(--paperc)" }}
        >
          {c.data.subtitle}
        </span>
        <span className="mono text-[9px] tracking-widest mt-2" style={{ color: "var(--fogc)" }}>
          {c.data.statLabel}:{" "}
          <span className="tabular" style={{ color: "var(--paperc)" }}>
            {c.data.stat}
          </span>
        </span>
      </div>
    </div>
  );
}

function ReadoutBody({ contentKey }: { contentKey: string }) {
  const c = CONTENT[contentKey];
  if (!c || c.kind !== "readout") return null;
  return (
    <div className="h-full flex flex-col justify-center p-4 lg:p-6">
      <p
        className="text-xl sm:text-2xl lg:text-[28px] font-medium leading-snug text-balance max-w-[40ch]"
        style={{ color: "var(--paperc)" }}
      >
        “{c.data.big}”
      </p>
      <p
        className="mono text-[9px] tracking-[0.18em] mt-4 flex items-center gap-2"
        style={{ color: "var(--fogc)" }}
      >
        <Mic className="h-3 w-3" aria-hidden="true" />
        {c.data.sub}
      </p>
    </div>
  );
}

function WaveformBody({ contentKey }: { contentKey: string }) {
  const c = CONTENT[contentKey];
  if (!c || c.kind !== "waveform") return null;
  return (
    <div className="h-full flex flex-col p-3">
      <div className="flex items-center justify-between mb-1.5">
        <span
          className="mono text-[9px] tracking-[0.16em] flex items-center gap-2"
          style={{ color: "var(--fogc)" }}
        >
          <span className="h-1.5 w-1.5 rounded-full pulse-dot" style={{ background: "var(--okc)" }} />
          {c.data.track}
        </span>
        <span className="mono text-[10px] tabular" style={{ color: "var(--paperc)" }}>
          {c.data.duration}
        </span>
      </div>
      <div className="flex-1 flex items-center gap-[3px] min-h-0" aria-hidden="true">
        {c.data.peaks.map((p, i) => (
          <div
            key={i}
            className={cn("flex-1 rounded-[1px]")}
            style={{
              height: `${18 + p * 2.6}%`,
              background:
                i < 11
                  ? "color-mix(in srgb, var(--okc) 70%, transparent)"
                  : "color-mix(in srgb, var(--accc) 50%, transparent)",
            }}
          />
        ))}
      </div>
      <div className="flex items-center gap-2 mt-2">
        <Play className="h-3 w-3" style={{ color: "var(--accc)" }} aria-hidden="true" />
        <div className="flex-1 h-px relative" style={{ background: "var(--linec)" }}>
          <span
            className="absolute left-0 top-1/2 -translate-y-1/2 h-[3px] w-[34%] rounded-full"
            style={{ background: "var(--accc)" }}
          />
        </div>
      </div>
    </div>
  );
}

const BODY_RENDERERS: Record<string, (key: string) => React.ReactNode> = {
  kpi: key => <KpiBody contentKey={key} />,
  chart: key => <ChartBody contentKey={key} />,
  rail: key => <RailBody contentKey={key} />,
  action: key => <ActionBody contentKey={key} />,
  table: key => <TableBody contentKey={key} />,
  qa: key => <QaBody contentKey={key} />,
  steps: key => <StepsBody contentKey={key} />,
  carousel: key => <CarouselBody contentKey={key} />,
  media: key => <MediaBody contentKey={key} />,
  readout: key => <ReadoutBody contentKey={key} />,
  waveform: key => <WaveformBody contentKey={key} />,
};

export const ZONE_Z: Record<string, number> = { Z0: 0, Z1: 24, Z2: 56, Z3: 96, Z4: 150 };

export function PanelChrome({
  spec,
  palette,
  showMeta = true,
  panelRef,
  entering = false,
}: {
  spec: PanelSpec;
  palette: PaletteDefinition;
  showMeta?: boolean;
  panelRef?: (el: HTMLDivElement | null) => void;
  entering?: boolean;
}) {
  const z = ZONE_Z[spec.zone] ?? 0;
  const vars = {
    "--accc": palette.accent,
    "--okc": palette.verified,
    "--warnc": palette.warning,
    "--critc": palette.critical,
    "--bgc": palette.background,
    "--panelc": palette.surface,
    "--raisedc": palette.surfaceRaised,
    "--linec": palette.border,
    "--paperc": palette.text,
    "--fogc": palette.textMuted,
  } as React.CSSProperties;
  return (
    <div
      ref={panelRef}
      className={cn("absolute ease-fly will-change-transform", entering && "animate-panel-in")}
      style={{
        ...vars,
        left: `${spec.rect.x}%`,
        top: `${spec.rect.y}%`,
        width: `${spec.rect.w}%`,
        height: `${spec.rect.h}%`,
        zIndex: 10 + z,
        transition: "transform 420ms cubic-bezier(0.8,0,0.55,0.94)",
      }}
    >
      <div
        className="h-full w-full flex flex-col rounded-sm border overflow-hidden"
        style={{
          borderColor: "var(--linec)",
          background:
            spec.zone === "Z3" || spec.zone === "Z4"
              ? "color-mix(in srgb, var(--raisedc) 95%, transparent)"
              : "color-mix(in srgb, var(--panelc) 92%, transparent)",
          backdropFilter: spec.zone === "Z3" || spec.zone === "Z4" ? "blur(6px)" : undefined,
          boxShadow:
            z >= 56
              ? `0 ${z / 12}px ${z / 4}px rgba(0,0,0,0.45), 0 0 0 1px color-mix(in srgb, var(--accc) ${z >= 96 ? 6 : 2}%, transparent)`
              : "0 2px 8px rgba(0,0,0,0.35)",
          transform: `translateZ(${z}px)`,
          transformStyle: "preserve-3d",
        }}
      >
        {showMeta && (
          <div
            className="flex items-center gap-2 px-2.5 h-7 shrink-0"
            style={{
              borderBottom: "1px solid color-mix(in srgb, var(--linec) 70%, transparent)",
              background: "color-mix(in srgb, var(--raisedc) 50%, transparent)",
            }}
          >
            <Activity className="h-3 w-3 shrink-0" style={{ color: "var(--accc)", opacity: 0.8 }} aria-hidden="true" />
            <span
              className="mono text-[8.5px] tracking-[0.18em] truncate"
              style={{ color: "var(--fogc)" }}
            >
              {spec.title}
            </span>
            <span className="flex-1" />
            <span
              className="mono text-[8px] tabular hidden sm:inline"
              style={{ color: "var(--fogc)", opacity: 0.7 }}
            >
              {spec.zone} · {Math.round(spec.rect.x)},{Math.round(spec.rect.y)} ·{" "}
              {Math.round(spec.rect.w)}×{Math.round(spec.rect.h)}
            </span>
            {spec.locked && (
              <Lock className="h-3 w-3 shrink-0" style={{ color: "var(--warnc)" }} aria-hidden="true" />
            )}
          </div>
        )}
        <div className="flex-1 min-h-0 relative">{BODY_RENDERERS[spec.kind]?.(spec.contentKey)}</div>
      </div>
    </div>
  );
}

export function EmptyStage() {
  return (
    <div className="h-full flex flex-col items-center justify-center gap-3 text-center p-6">
      <Loader2 className="h-5 w-5 animate-spin" style={{ color: "var(--accc)" }} aria-hidden="true" />
      <p className="mono text-[10px] tracking-[0.2em]" style={{ color: "var(--fogc)" }}>
        RESOLVING TENSOR CONTRACTION…
      </p>
    </div>
  );
}

export function StrataRail() {
  return (
    <div
      className="absolute right-0 top-0 bottom-0 w-6 flex flex-col justify-between py-3 items-center pointer-events-none z-30"
      aria-hidden="true"
    >
      {["Z4", "Z3", "Z2", "Z1", "Z0"].map(z => (
        <span
          key={z}
          className="mono text-[7.5px] tracking-widest [writing-mode:vertical-rl]"
          style={{ color: "var(--fogc)", opacity: 0.5 }}
        >
          {z}
        </span>
      ))}
    </div>
  );
}
