/**
 * Catalog page — preset registry browser.
 *
 * Cards show dominant-intent mini-bars (a-vector mass per axis), modality/wire/
 * cardinality chips, and stability-zone lock. Expandable detail: choreography
 * notes, canvas-item DAG with z-depths, Φ frame, C_k constraints, Π palette
 * override. Data comes from catalog.list (builtin + studio-derived).
 */

import { useState } from "react";
import { Boxes, ChevronDown, Lock } from "lucide-react";
import { trpc } from "@/providers/trpc";
import AuthLayout from "@/components/AuthLayout";
import { INTENT_AXES } from "@contracts/framekraft";
import { cn } from "@/lib/utils";

const ZONE_Z: Record<string, number> = { Z0: 0, Z1: 24, Z2: 56, Z3: 96, Z4: 150 };

export default function Catalog() {
  const catalogQ = trpc.framekraft.catalog.list.useQuery();
  const [open, setOpen] = useState<string | null>(null);
  const presets = catalogQ.data ?? [];

  return (
    <AuthLayout>
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-4 lg:p-6 space-y-4">
          <div>
            <h1 className="text-lg font-semibold text-paper tracking-tight flex items-center gap-2">
              <Boxes className="h-4.5 w-4.5 text-signal" aria-hidden="true" />
              Preset Catalog
            </h1>
            <p className="mono text-[10px] tracking-[0.18em] text-fog mt-1">
              P_k = (Π_k PALETTE · Φ_k FRAME · G_k ITEM DAG · Θ_k BINDINGS · C_k CONSTRAINTS)
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-2.5">
            {presets.map(p => {
              const expanded = open === p.code;
              const dominant = INTENT_AXES.map(axis => ({ axis, v: p.affinity.a[axis] }))
                .sort((a, b) => b.v - a.v)
                .slice(0, 3);
              return (
                <div
                  key={p.code}
                  className={cn(
                    "border rounded-sm bg-panel/40 transition-colors",
                    expanded ? "border-signal/50" : "border-hairline",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setOpen(expanded ? null : p.code)}
                    className="w-full text-left p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="mono text-[11px] text-signal shrink-0">{p.code}</span>
                      <span className="text-[13.5px] font-medium text-paper truncate">
                        {p.name}
                      </span>
                      {p.stabilityZone && (
                        <span className="flex items-center gap-1 mono text-[8px] tracking-widest text-amberx border border-amberx/40 rounded px-1.5 py-0.5 shrink-0">
                          <Lock className="h-2.5 w-2.5" /> STABILITY
                        </span>
                      )}
                      {p.paletteOverride && (
                        <span className="mono text-[8px] tracking-widest text-signal border border-signal/40 rounded px-1.5 py-0.5 shrink-0">
                          STUDIO
                        </span>
                      )}
                      <span className="flex-1" />
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 text-fog transition-transform shrink-0",
                          expanded && "rotate-180",
                        )}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-[11.5px] text-fog mt-1.5 leading-relaxed">{p.tagline}</p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2.5">
                      <div className="flex items-end gap-1 h-6">
                        {dominant.map(d => (
                          <div key={d.axis} className="flex flex-col items-center gap-0.5">
                            <span
                              className="w-3 bg-signal/70 rounded-[1px]"
                              style={{ height: `${Math.max(d.v * 22, 3)}px` }}
                              title={`${d.axis}: ${d.v.toFixed(2)}`}
                            />
                            <span className="mono text-[6.5px] text-fog/70 uppercase">
                              {d.axis.slice(0, 3)}
                            </span>
                          </div>
                        ))}
                      </div>
                      <span className="mono text-[8.5px] tracking-widest text-fog">
                        WIRE · {p.wire}
                      </span>
                      <span className="mono text-[8.5px] tracking-widest text-fog">
                        n ∈ [{p.cardinality[0]},{p.cardinality[1]}]
                      </span>
                      {p.modality.map(m => (
                        <span key={m} className="mono text-[8.5px] tracking-widest text-signal/80">
                          {m}
                        </span>
                      ))}
                    </div>
                  </button>

                  {expanded && (
                    <div className="px-4 pb-4 pt-1 border-t border-hairline/60 space-y-3">
                      <p className="text-[11.5px] text-paper/70 leading-relaxed pt-2.5">
                        {p.description}
                      </p>
                      <div>
                        <p className="mono text-[8.5px] tracking-[0.2em] text-fog mb-1.5">
                          CHOREOGRAPHY · (x, y, z, t)
                        </p>
                        <p className="text-[11px] text-fog leading-relaxed">{p.choreography}</p>
                      </div>
                      <div>
                        <p className="mono text-[8.5px] tracking-[0.2em] text-fog mb-1.5">
                          CANVAS ITEM DAG · G_k
                        </p>
                        <div className="space-y-1">
                          {p.panels.map(panel => (
                            <div
                              key={panel.id}
                              className="flex items-center gap-2.5 mono text-[9px]"
                            >
                              <span className="text-fog w-24 truncate shrink-0">{panel.id}</span>
                              <span className="text-signal/80 w-14 shrink-0">{panel.kind}</span>
                              <span className="text-fog/70">{panel.zone}</span>
                              <span className="text-fog/40 hidden sm:inline">
                                z+{ZONE_Z[panel.zone] ?? 0}px
                              </span>
                              <span className="flex-1" />
                              <span className="text-fog/50 truncate hidden md:inline">
                                {panel.binding}
                              </span>
                              {panel.locked && <Lock className="h-2.5 w-2.5 text-amberx" />}
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mono text-[8.5px] text-fog/70">
                        <span>
                          Φ frame · <span className="text-paper/80">{p.frame}</span>
                        </span>
                        {p.requires && (
                          <span>
                            C_k requires ·{" "}
                            <span className="text-paper/80">
                              {Object.entries(p.requires)
                                .map(([k, v]) => `d.${k} ≥ ${v}`)
                                .join(", ")}
                            </span>
                          </span>
                        )}
                        {p.minStageWidth && (
                          <span>
                            min stage · <span className="text-paper/80">{p.minStageWidth}px</span>
                          </span>
                        )}
                        {p.paletteOverride && (
                          <span>
                            Π override ·{" "}
                            <span className="text-signal">{p.paletteOverride.name}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AuthLayout>
  );
}
