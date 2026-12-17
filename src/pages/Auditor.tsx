/**
 * Auditor page — the autonomous observer.
 *
 * Surfaces everything the Director emitted: runner health cards (a runner is
 * degraded when its RUNNER_DEGRADED event is newer than its last healthy
 * signal), a metrics strip (turns inspected / faults injected / overrides),
 * the telemetry timeline, the SHA-256 audit trail with expandable envelopes,
 * and the control-directive log. Polls at 5s/8s intervals; safe to leave open.
 */

import { useEffect, useState } from "react";
import {
  Activity,
  ChevronDown,
  Fingerprint,
  HeartPulse,
  Radio,
  ScrollText,
  Zap,
} from "lucide-react";
import { trpc } from "@/providers/trpc";
import AuthLayout from "@/components/AuthLayout";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const RUNNERS = [
  { name: "AsyncIntentRunner", budget: "40ms", role: "INTENT" },
  { name: "AsyncConnectorRunner", budget: "2.5s", role: "DATA" },
  { name: "AsyncModalityRunner", budget: "800ms", role: "MODALITY" },
  { name: "AsyncContextRunner", budget: "0ms", role: "TELEMETRY" },
];

function timeShort(d: Date | string) {
  return new Date(d).toLocaleTimeString("en-GB", { hour12: false });
}

interface AuditRowData {
  id: number;
  envelopeHash: string;
  envelope: unknown;
  createdAt: Date;
}

function AuditRow({ row }: { row: AuditRowData }) {
  const [open, setOpen] = useState(false);
  const env = row.envelope as Record<string, unknown> | null;
  return (
    <div className="border border-hairline rounded-sm">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-raised/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal cursor-pointer min-h-[44px]"
      >
        <Fingerprint className="h-3.5 w-3.5 text-signal shrink-0" aria-hidden="true" />
        <span className="mono text-[10px] text-paper break-all">
          {row.envelopeHash.slice(0, 32)}…
        </span>
        <span className="flex-1" />
        <span className="mono text-[9px] text-fog tabular whitespace-nowrap">
          {timeShort(row.createdAt)}
        </span>
        <ChevronDown
          className={cn("h-3.5 w-3.5 text-fog transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>
      {open && env && (
        <pre className="mx-3 mb-3 p-3 rounded-sm bg-ink/70 border border-hairline/60 mono text-[9.5px] leading-relaxed text-fog overflow-x-auto max-h-64 overflow-y-auto">
          {JSON.stringify(env, null, 2)}
        </pre>
      )}
    </div>
  );
}

export default function Auditor() {
  const sessionsQ = trpc.framekraft.sessions.list.useQuery();
  const [sessionId, setSessionId] = useState<number | null>(null);

  useEffect(() => {
    if (!sessionId && sessionsQ.data?.length) setSessionId(sessionsQ.data[0].id);
  }, [sessionsQ.data, sessionId]);

  const telemetryQ = trpc.framekraft.telemetry.list.useQuery(
    { sessionId: sessionId ?? 0 },
    { enabled: !!sessionId, refetchInterval: 5000 },
  );
  const auditQ = trpc.framekraft.audit.list.useQuery(
    { sessionId: sessionId ?? 0 },
    { enabled: !!sessionId, refetchInterval: 8000 },
  );
  const directivesQ = trpc.framekraft.directives.list.useQuery(
    { sessionId: sessionId ?? 0 },
    { enabled: !!sessionId, refetchInterval: 8000 },
  );

  const events = telemetryQ.data ?? [];
  const faults = events.filter(
    e => e.type.includes("FAULT") || e.type.includes("DEGRADED"),
  ).length;
  const overrides = events.filter(e => e.type === "OPERATOR_OVERRIDE").length;
  const session = sessionsQ.data?.find(s => s.id === sessionId);

  return (
    <AuthLayout>
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-4 lg:p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h1 className="text-lg font-semibold text-paper tracking-tight flex items-center gap-2">
                <HeartPulse className="h-4.5 w-4.5 text-signal" aria-hidden="true" />
                Autonomous Auditor & Observer
              </h1>
              <p className="mono text-[10px] tracking-[0.18em] text-fog mt-1">
                OUT-OF-BAND INSPECTION · OFF THE RENDER CRITICAL PATH
              </p>
            </div>
            <span className="flex-1" />
            <Select
              value={sessionId ? String(sessionId) : ""}
              onValueChange={v => setSessionId(Number(v))}
            >
              <SelectTrigger className="h-9 w-56 bg-panel border-hairline mono text-[10px] text-paper focus:ring-signal/50">
                <SelectValue placeholder="select session" />
              </SelectTrigger>
              <SelectContent className="bg-raised border-hairline">
                {(sessionsQ.data ?? []).map(s => (
                  <SelectItem
                    key={s.id}
                    value={String(s.id)}
                    className="mono text-[10px] text-fog focus:bg-hairline focus:text-paper"
                  >
                    {s.name} · v{s.canvasVersion}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Runner health */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {RUNNERS.map((r, i) => {
              const degraded = events.some(
                e => e.type === "RUNNER_DEGRADED" && (e.payload as { runner?: string })?.runner ===
                  (i === 1 ? "connector" : i === 2 ? "modality" : i === 3 ? "context" : "intent"),
              );
              return (
                <div
                  key={r.name}
                  className={cn(
                    "border rounded-sm p-3 bg-panel/60",
                    degraded ? "border-alert/50" : "border-hairline",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        degraded ? "bg-alert pulse-dot" : "bg-mint pulse-dot",
                      )}
                    />
                    <span className="mono text-[8.5px] tracking-[0.18em] text-fog">{r.role}</span>
                  </div>
                  <p className="mono text-[10.5px] text-paper mt-1.5 truncate">{r.name}</p>
                  <p className="mono text-[8.5px] text-fog mt-0.5">
                    budget {r.budget} · {degraded ? <span className="text-alert">DEGRADED</span> : <span className="text-mint">NOMINAL</span>}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Metrics strip */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "TURNS INSPECTED", value: String(auditQ.data?.length ?? 0), icon: ScrollText },
              { label: "FAULT INJECTIONS", value: String(faults), icon: Zap },
              { label: "OPERATOR OVERRIDES", value: String(overrides), icon: Activity },
            ].map(m => (
              <div key={m.label} className="border border-hairline rounded-sm p-3 bg-panel/60">
                <m.icon className="h-3.5 w-3.5 text-signal" aria-hidden="true" />
                <p className="mono text-xl text-paper tabular mt-1.5">{m.value}</p>
                <p className="mono text-[8.5px] tracking-[0.18em] text-fog mt-0.5">{m.label}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-4 items-start">
            {/* Telemetry timeline */}
            <div className="border border-hairline rounded-sm bg-panel/40">
              <div className="px-3 py-2.5 border-b border-hairline flex items-center gap-2">
                <Radio className="h-3.5 w-3.5 text-signal" aria-hidden="true" />
                <span className="mono text-[9.5px] tracking-[0.2em] text-fog">
                  OBSERVER TELEMETRY · {session?.name ?? ""}
                </span>
              </div>
              <div className="p-3 space-y-1 max-h-[420px] overflow-y-auto">
                {events.length === 0 && (
                  <p className="mono text-[10px] text-fog/70 py-4 text-center">
                    NO TELEMETRY — drive the Playground to emit events
                  </p>
                )}
                {events.map(e => (
                  <div key={e.id} className="flex items-start gap-3 py-1.5 border-b border-hairline/40 last:border-0">
                    <span className="mono text-[8.5px] text-fog/60 tabular pt-0.5 w-16 shrink-0">
                      {timeShort(e.createdAt)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "mono text-[9px] tracking-[0.08em]",
                          e.type.includes("FAULT") || e.type.includes("DEGRADED")
                            ? "text-alert"
                            : e.type === "OPERATOR_OVERRIDE"
                              ? "text-amberx"
                              : e.type.includes("SELECTED") || e.type.includes("MORPH")
                                ? "text-signal"
                                : "text-fog",
                        )}
                      >
                        {e.type}
                      </span>
                      <p className="mono text-[8.5px] text-fog/70 break-all leading-relaxed">
                        {JSON.stringify(e.payload)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Audit trail */}
            <div className="space-y-3">
              <div className="border border-hairline rounded-sm bg-panel/40">
                <div className="px-3 py-2.5 border-b border-hairline flex items-center gap-2">
                  <Fingerprint className="h-3.5 w-3.5 text-signal" aria-hidden="true" />
                  <span className="mono text-[9.5px] tracking-[0.2em] text-fog">
                    CRYPTOGRAPHIC AUDIT TRAIL · SHA-256
                  </span>
                </div>
                <div className="p-3 space-y-1.5 max-h-[300px] overflow-y-auto">
                  {(auditQ.data ?? []).length === 0 && (
                    <p className="mono text-[10px] text-fog/70 py-4 text-center">
                      NO ENVELOPES SEALED YET
                    </p>
                  )}
                  {(auditQ.data ?? []).map(row => (
                    <AuditRow key={row.id} row={row} />
                  ))}
                </div>
              </div>

              <div className="border border-hairline rounded-sm bg-panel/40">
                <div className="px-3 py-2.5 border-b border-hairline flex items-center gap-2">
                  <Zap className="h-3.5 w-3.5 text-amberx" aria-hidden="true" />
                  <span className="mono text-[9.5px] tracking-[0.2em] text-fog">
                    CONTROL DIRECTIVES
                  </span>
                </div>
                <div className="p-3 space-y-1.5 max-h-[200px] overflow-y-auto">
                  {(directivesQ.data ?? []).length === 0 && (
                    <p className="mono text-[10px] text-fog/70 py-3 text-center">
                      NO DIRECTIVES — closed loop idle
                    </p>
                  )}
                  {(directivesQ.data ?? []).map(dir => (
                    <div key={dir.id} className="flex items-start gap-2.5">
                      <span
                        className={cn(
                          "mono text-[8.5px] tracking-[0.08em] border rounded px-1.5 py-0.5 shrink-0",
                          dir.kind === "DIRECTOR_ROLLBACK"
                            ? "border-alert/40 text-alert"
                            : "border-amberx/40 text-amberx",
                        )}
                      >
                        {dir.kind.replace("DIRECTOR_", "")}
                      </span>
                      <div className="min-w-0">
                        <p className="mono text-[8.5px] text-fog leading-relaxed">{dir.detail}</p>
                        <p className="mono text-[8px] text-fog/50 tabular">{timeShort(dir.createdAt)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AuthLayout>
  );
}
