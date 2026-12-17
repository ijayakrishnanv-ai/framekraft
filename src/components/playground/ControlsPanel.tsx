import { useState } from "react";
import { CornerDownLeft } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  CONTEXT_AXES,
  DATA_AXES,
  INTENT_AXES,
  type ContextVector,
  type DataVector,
  type IntentVector,
} from "@contracts/framekraft";
import { INTENT_CHIPS, routeIntentText, type ChipPatch } from "@/lib/defaults";
import { cn } from "@/lib/utils";

const AXIS_LABELS: Record<string, string> = {
  informational: "Informational",
  exploratory: "Exploratory",
  comparison: "Comparison",
  transactional: "Transactional",
  monitoring: "Monitoring",
  scalar: "Scalar KPIs",
  list: "Item list",
  table: "Table / matrix",
  series: "Time series",
  tree: "Hierarchy",
  media: "Rich media",
};

const CONTEXT_LABELS: Record<string, string> = {
  narrowViewport: "Narrow viewport",
  touchInput: "Touch input",
  lowDensity: "Low density",
  reducedMotion: "Reduced motion",
  voice: "Voice first",
};

export function VectorSlider({
  label,
  value,
  onChange,
  accent = false,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  accent?: boolean;
}) {
  return (
    <div className="py-1.5">
      <div className="flex items-baseline justify-between mb-1">
        <span className="mono text-[9.5px] tracking-[0.14em] text-fog uppercase">
          {label}
        </span>
        <span
          className={cn(
            "mono text-[10px] tabular",
            accent || value >= 0.6 ? "text-signal" : "text-fog",
          )}
        >
          {value.toFixed(2)}
        </span>
      </div>
      <Slider
        value={[value]}
        min={0}
        max={1}
        step={0.01}
        onValueChange={v => onChange(v[0])}
        aria-label={label}
        className="cursor-pointer"
      />
    </div>
  );
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mono text-[9px] tracking-[0.24em] text-fog border-b border-hairline pb-1.5 pt-4 first:pt-0">
      {children}
    </div>
  );
}

export function ControlsPanel({
  u,
  d,
  c,
  temperature,
  onU,
  onD,
  onC,
  onTemperature,
  onChip,
}: {
  u: IntentVector;
  d: DataVector;
  c: ContextVector;
  temperature: number;
  onU: (u: IntentVector) => void;
  onD: (d: DataVector) => void;
  onC: (c: ContextVector) => void;
  onTemperature: (t: number) => void;
  onChip: (text: string, patch: ChipPatch) => void;
}) {
  const [text, setText] = useState("");

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-hairline">
        <GroupLabel>INTENT CAPTURE · u ∈ R⁵</GroupLabel>
        <form
          className="mt-2 flex gap-2"
          onSubmit={e => {
            e.preventDefault();
            if (!text.trim()) return;
            onChip(text.trim(), { u: routeIntentText(text) });
          }}
        >
          <input
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder='e.g. "compare refund policies"'
            aria-label="Intent text"
            className="flex-1 min-w-0 h-11 px-3 bg-panel border border-hairline rounded-sm text-[13px] text-paper placeholder:text-fog/60 focus:outline-none focus:ring-2 focus:ring-signal/60 font-mono"
          />
          <button
            type="submit"
            aria-label="Route intent"
            className="h-11 w-11 shrink-0 rounded-sm border border-hairline bg-raised text-signal flex items-center justify-center hover:bg-hairline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal cursor-pointer"
          >
            <CornerDownLeft className="h-4 w-4" />
          </button>
        </form>
        <div className="flex flex-wrap gap-1.5 mt-2.5">
          {INTENT_CHIPS.map(chip => (
            <button
              key={chip.label}
              type="button"
              onClick={() => {
                setText(chip.text);
                onChip(chip.text, chip.patch);
              }}
              className="h-8 px-2.5 rounded-sm border border-hairline bg-panel/70 mono text-[9px] tracking-[0.08em] text-fog hover:text-signal hover:border-signal/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal cursor-pointer"
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-0.5">
        <GroupLabel>INTENT · AXIS I</GroupLabel>
        {INTENT_AXES.map(axis => (
          <VectorSlider
            key={axis}
            label={AXIS_LABELS[axis]}
            value={u[axis]}
            onChange={v => onU({ ...u, [axis]: v })}
          />
        ))}
        <GroupLabel>DATA TOPOLOGY · AXIS D</GroupLabel>
        {DATA_AXES.map(axis => (
          <VectorSlider
            key={axis}
            label={AXIS_LABELS[axis]}
            value={d[axis]}
            onChange={v => onD({ ...d, [axis]: v })}
          />
        ))}
        <GroupLabel>CLIENT CONTEXT · AXIS C</GroupLabel>
        <div className="space-y-1 py-1">
          {CONTEXT_AXES.map(axis => (
            <label
              key={axis}
              className="flex items-center justify-between gap-3 py-1.5 cursor-pointer"
            >
              <span className="mono text-[9.5px] tracking-[0.14em] text-fog uppercase">
                {CONTEXT_LABELS[axis]}
              </span>
              <Switch
                checked={c[axis] >= 0.5}
                onCheckedChange={v => onC({ ...c, [axis]: v ? 1 : 0 })}
                aria-label={CONTEXT_LABELS[axis]}
              />
            </label>
          ))}
        </div>
        <GroupLabel>SOFTMAX TEMPERATURE τ</GroupLabel>
        <VectorSlider
          label="temperature"
          value={temperature}
          onChange={onTemperature}
        />
        <p className="mono text-[8.5px] text-fog/70 leading-relaxed pt-2 pb-6">
          s_k = λ_k (a·u)(b·d)(g·c) + b_k — CP rank-1 contraction, zero
          autoregressive tokens. Every change re-resolves on the Director.
        </p>
      </div>
    </div>
  );
}
