import { useState } from "react";
import {
  AlertTriangle,
  Ban,
  Crosshair,
  Hash,
  Waypoints,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { DirectorResult, TelemetryEvent } from "@contracts/framekraft";
import { fmtUs } from "@/lib/defaults";
import { cn } from "@/lib/utils";

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="mono text-[9px] tracking-[0.24em] text-fog border-b border-hairline pb-1.5 flex items-center gap-2">
      {children}
    </div>
  );
}

export function ReadoutPanel({
  result,
  pending,
  events,
  forcedId,
  onForce,
  onRollback,
  onReroute,
}: {
  result: DirectorResult | undefined;
  pending: boolean;
  events: TelemetryEvent[];
  forcedId: string | null;
  onForce: (presetId: string | null) => void;
  onRollback: (reason: string) => void;
  onReroute: (kind: "connector" | "intent") => void;
}) {
  const [faultOpen, setFaultOpen] = useState(false);
  const selected = result?.selected;

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        <div>
          <SectionTitle>
            <Crosshair className="h-3 w-3" /> SELECTED TUPLE
          </SectionTitle>
          {selected ? (
            <div className="pt-2 space-y-1.5">
              <div className="flex items-baseline gap-2">
                <span className="mono text-sm text-signal">{selected.code}</span>
                <span className="text-[13px] text-paper font-medium truncate">
                  {selected.name}
                </span>
              </div>
              <p className="text-[11px] text-fog leading-relaxed">{selected.tagline}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="mono text-[8.5px] tracking-widest border border-hairline rounded px-1.5 py-0.5 text-fog">
                  WIRE · {selected.wire}
                </span>
                {selected.modality.map(m => (
                  <span
                    key={m}
                    className="mono text-[8.5px] tracking-widest border border-signal/30 rounded px-1.5 py-0.5 text-signal"
                  >
                    {m}
                  </span>
                ))}
                {selected.stabilityZone && (
                  <span className="mono text-[8.5px] tracking-widest border border-amberx/40 rounded px-1.5 py-0.5 text-amberx">
                    STABILITY ZONE
                  </span>
                )}
              </div>
              <div className="mono text-[9px] text-fog pt-1 flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  v_t → <span className="text-paper">v{result?.version}</span>
                </span>
                <span>
                  CLS <span className="text-mint">0.000</span>
                </span>
                <span>
                  overlaps <span className="text-mint">0</span>
                </span>
                <span>
                  total{" "}
                  <span className="text-paper tabular">{fmtUs(result?.totalUs ?? 0)}</span>
                </span>
              </div>
            </div>
          ) : (
            <p className="mono text-[10px] text-fog pt-2">
              {pending ? "RESOLVING…" : "NO ELIGIBLE PRESET — all masked"}
            </p>
          )}
          {result?.auditHash && (
            <div className="flex items-center gap-1.5 pt-2 mono text-[8.5px] text-fog/70">
              <Hash className="h-3 w-3 shrink-0" />
              <span className="truncate" title={result.auditHash}>
                SHA-256 · {result.auditHash.slice(0, 20)}…
              </span>
            </div>
          )}
        </div>

        <div>
          <SectionTitle>
            <Waypoints className="h-3 w-3" /> TENSOR SCORES ·{" "}
            {result ? `${result.scores.length - result.maskEliminated} ELIGIBLE` : "—"}
          </SectionTitle>
          <div className="pt-2 space-y-1">
            {(result?.scores ?? [])
              .slice()
              .sort((a, b) => b.p - a.p)
              .map(row => {
                const active = result?.selectedPresetId === row.presetId;
                return (
                  <button
                    key={row.presetId}
                    type="button"
                    disabled={row.masked}
                    onClick={() => onForce(active ? null : row.presetId)}
                    title={row.masked ? row.maskReason : `${row.name} — click to force (operator override)`}
                    className={cn(
                      "w-full text-left rounded-sm border px-2 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal cursor-pointer",
                      active
                        ? "border-signal/60 bg-signal/5"
                        : row.masked
                          ? "border-transparent opacity-40 cursor-not-allowed"
                          : "border-transparent hover:bg-raised/70",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "mono text-[9.5px] tabular w-14 shrink-0",
                          active ? "text-signal" : "text-fog",
                        )}
                      >
                        {row.code}
                      </span>
                      <span className="flex-1 h-1 rounded-full bg-hairline/60 overflow-hidden">
                        <span
                          className={cn(
                            "block h-full rounded-full transition-all duration-300 ease-fly",
                            row.masked ? "bg-fog/40" : active ? "bg-signal" : "bg-fog/70",
                          )}
                          style={{ width: `${Math.max(row.p * 100, row.masked ? 0 : 2)}%` }}
                        />
                      </span>
                      <span className="mono text-[9px] tabular text-fog w-10 text-right shrink-0">
                        {(row.p * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div className="mono text-[8px] text-fog/60 mt-0.5 truncate pl-16">
                      {row.masked ? `⊘ ${row.maskReason}` : row.name}
                    </div>
                  </button>
                );
              })}
            {forcedId && (
              <button
                type="button"
                onClick={() => onForce(null)}
                className="w-full h-8 rounded-sm border border-hairline mono text-[9px] tracking-widest text-fog hover:text-signal hover:border-signal/50 transition-colors cursor-pointer"
              >
                RELEASE OVERRIDE → AUTO
              </button>
            )}
          </div>
        </div>

        <div>
          <SectionTitle>PIPELINE · STAGE TIMINGS</SectionTitle>
          <div className="pt-2 space-y-1">
            {(result?.timings ?? []).map(t => (
              <div key={t.stage} className="flex items-center gap-2">
                <span className="mono text-[8.5px] tracking-[0.1em] text-fog w-36 truncate shrink-0">
                  {t.label.toUpperCase()}
                </span>
                <span className="flex-1 h-px bg-hairline/60 relative">
                  <span
                    className={cn(
                      "absolute left-0 top-1/2 -translate-y-1/2 h-[3px] rounded-full",
                      t.us <= t.budgetUs ? "bg-mint/70" : "bg-alert",
                    )}
                    style={{
                      width: `${Math.min((t.us / t.budgetUs) * 100, 100)}%`,
                    }}
                  />
                </span>
                <span className="mono text-[8.5px] tabular text-paper/80 w-14 text-right shrink-0">
                  {fmtUs(t.us)}
                </span>
              </div>
            ))}
            <div className="flex gap-1.5 pt-1.5">
              <span
                className={cn(
                  "mono text-[8px] tracking-widest border rounded px-1.5 py-0.5",
                  result?.watermark.w0
                    ? "border-mint/40 text-mint"
                    : "border-hairline text-fog",
                )}
              >
                W₀ SKELETON {result?.watermark.w0 ? "✓" : "…"}
              </span>
              <span
                className={cn(
                  "mono text-[8px] tracking-widest border rounded px-1.5 py-0.5",
                  result?.watermark.w1
                    ? "border-mint/40 text-mint"
                    : "border-hairline text-fog",
                )}
              >
                W₁ HYDRATED {result?.watermark.w1 ? "✓" : "…"}
              </span>
            </div>
          </div>
        </div>

        <div>
          <SectionTitle>OBSERVER FEED · LIVE</SectionTitle>
          <div className="pt-2 space-y-1">
            {events.length === 0 && (
              <p className="mono text-[9px] text-fog/60">NO EVENTS THIS SESSION</p>
            )}
            {events.slice(0, 10).map(e => (
              <div key={e.id} className="flex items-start gap-2">
                <span className="mono text-[8px] text-fog/60 tabular pt-0.5 shrink-0 w-12">
                  {new Date(e.createdAt).toLocaleTimeString("en-GB", { hour12: false })}
                </span>
                <div className="min-w-0">
                  <span
                    className={cn(
                      "mono text-[8.5px] tracking-[0.08em]",
                      e.type.includes("FAULT") || e.type.includes("DEGRADED")
                        ? "text-alert"
                        : e.type.includes("OVERRIDE")
                          ? "text-amberx"
                          : "text-signal/90",
                    )}
                  >
                    {e.type}
                  </span>
                  <p className="mono text-[8px] text-fog/70 truncate">
                    {JSON.stringify(e.payload)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="p-3 border-t border-hairline">
        <AlertDialog open={faultOpen} onOpenChange={setFaultOpen}>
          <AlertDialogTrigger asChild>
            <button
              type="button"
              className="w-full h-11 rounded-sm border border-alert/40 bg-alert/5 mono text-[10px] tracking-[0.2em] text-alert flex items-center justify-center gap-2 hover:bg-alert/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-alert cursor-pointer"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              INJECT FAULT · AUDITOR
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent className="bg-raised border-hairline">
            <AlertDialogHeader>
              <AlertDialogTitle className="mono text-xs tracking-[0.2em] text-paper">
                FAULT INJECTION
              </AlertDialogTitle>
              <AlertDialogDescription className="text-fog text-xs leading-relaxed">
                The Autonomous Auditor reacts out-of-band: a rollback reverts the
                State-Space Canvas to the last verified checkpoint and blacklists
                the offending preset; a re-route degrades to text-first presets.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex flex-col gap-2 py-2">
              <button
                type="button"
                onClick={() => {
                  onRollback("Post-hydration visual audit failed — contrast invariant breach");
                  setFaultOpen(false);
                }}
                className="h-11 rounded-sm border border-alert/40 mono text-[10px] tracking-[0.16em] text-alert flex items-center justify-center gap-2 hover:bg-alert/10 transition-colors cursor-pointer"
              >
                <Ban className="h-3.5 w-3.5" />
                DIRECTOR_ROLLBACK · VISUAL BREACH
              </button>
              <button
                type="button"
                onClick={() => {
                  onReroute("connector");
                  setFaultOpen(false);
                }}
                className="h-11 rounded-sm border border-amberx/40 mono text-[10px] tracking-[0.16em] text-amberx flex items-center justify-center gap-2 hover:bg-amberx/10 transition-colors cursor-pointer"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                DIRECTOR_REROUTE · CONNECTOR DEGRADATION
              </button>
              <button
                type="button"
                onClick={() => {
                  onReroute("intent");
                  setFaultOpen(false);
                }}
                className="h-11 rounded-sm border border-hairline mono text-[10px] tracking-[0.16em] text-fog flex items-center justify-center gap-2 hover:bg-hairline/40 transition-colors cursor-pointer"
              >
                DIRECTOR_REROUTE · INTENT RUNNER FALLBACK
              </button>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel className="bg-transparent border-hairline text-fog hover:text-paper hover:bg-hairline/40 mono text-[10px] tracking-widest">
                CANCEL
              </AlertDialogCancel>
              <AlertDialogAction className="hidden" aria-hidden="true" />
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
