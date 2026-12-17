/**
 * Playground page — operator console (desktop 3-column / mobile tabs).
 *
 * Left: intent capture + u/d/c vector sliders + context switches (ControlsPanel).
 * Center: State-Space Canvas with session bar (canvas version, stability zone,
 * directive badge).
 * Right: selected tuple, tensor score bars (click = operator override),
 * pipeline timings, live observer feed, fault injection (ReadoutPanel).
 *
 * Auto re-score debounces 260ms after any vector change and posts
 * director.score; stageWidth is measured with a ResizeObserver and sent to the
 * solver (minStageWidth masking depends on it). Mobile (<1024px) collapses to
 * STAGE/CONTROLS/READOUT tabs — keep new controls reachable from a tab.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import {
  type ContextVector,
  type DataVector,
  type DirectorResult,
  type IntentVector,
  type PaletteDefinition,
} from "@contracts/framekraft";
import { trpc } from "@/providers/trpc";
import AuthLayout from "@/components/AuthLayout";
import { ControlsPanel } from "@/components/playground/ControlsPanel";
import { ReadoutPanel } from "@/components/playground/ReadoutPanel";
import { StageCanvas } from "@/components/playground/StageCanvas";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DEFAULT_C,
  DEFAULT_D,
  DEFAULT_U,
  contextFromChip,
  dataFromChip,
  intentFromChip,
  type ChipPatch,
} from "@/lib/defaults";
import { cn } from "@/lib/utils";

const FALLBACK_PALETTE: PaletteDefinition = {
  name: "Signal Cyan",
  background: "#050810",
  surface: "#0c1220",
  surfaceRaised: "#111a2b",
  border: "#1a2540",
  text: "#d3dcec",
  textMuted: "#8b98b8",
  accent: "#22d3ee",
  verified: "#34d399",
  warning: "#fbbf24",
  critical: "#f87171",
};

function useMediaQuery(q: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const fn = () => setMatches(m.matches);
    m.addEventListener("change", fn);
    return () => m.removeEventListener("change", fn);
  }, [q]);
  return matches;
}

export default function Playground() {
  const utils = trpc.useUtils();
  const isNarrow = useMediaQuery("(max-width: 1023px)");

  const sessionsQ = trpc.framekraft.sessions.list.useQuery();
  const ensureM = trpc.framekraft.sessions.ensure.useMutation({
    onSuccess: () => utils.framekraft.sessions.list.invalidate(),
  });
  const createM = trpc.framekraft.sessions.create.useMutation({
    onSuccess: s => {
      setSessionId(s.id);
      utils.framekraft.sessions.list.invalidate();
      toast(`Session ${s.name} created`);
    },
  });

  const [sessionId, setSessionId] = useState<number | null>(null);
  const [u, setU] = useState<IntentVector>({ ...DEFAULT_U });
  const [d, setD] = useState<DataVector>({ ...DEFAULT_D });
  const [c, setC] = useState<ContextVector>({ ...DEFAULT_C });
  const [temperature, setTemperature] = useState(0.28);
  const [result, setResult] = useState<DirectorResult | undefined>();
  const [forcedId, setForcedId] = useState<string | null>(null);
  const [degrade, setDegrade] = useState<"none" | "multimodal">("none");
  const [stageWidth, setStageWidth] = useState(0);
  const stageHostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sessionId && sessionsQ.data && sessionsQ.data.length === 0 && !ensureM.isPending) {
      ensureM.mutate();
    }
  }, [sessionsQ.data, sessionId, ensureM]);

  useEffect(() => {
    if (!sessionId && sessionsQ.data?.length) {
      setSessionId(sessionsQ.data[0].id);
    }
  }, [sessionsQ.data, sessionId]);

  useEffect(() => {
    const el = stageHostRef.current;
    if (!el) return;
    const ro = new ResizeObserver(entries => {
      setStageWidth(Math.round(entries[0].contentRect.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [isNarrow]);

  const eventsQ = trpc.framekraft.telemetry.list.useQuery(
    { sessionId: sessionId ?? 0 },
    {
      enabled: !!sessionId,
      refetchInterval: 5000,
      refetchIntervalInBackground: false,
    },
  );

  const scoreM = trpc.framekraft.director.score.useMutation({
    onSuccess: r => {
      setResult(r);
      utils.framekraft.telemetry.list.invalidate();
    },
    onError: e => toast.error(e.message),
  });
  const rollbackM = trpc.framekraft.director.rollback.useMutation({
    onSuccess: r => {
      setResult(r);
      setForcedId(null);
      utils.framekraft.telemetry.list.invalidate();
      toast("DIRECTOR_ROLLBACK executed — canvas reverted to verified checkpoint");
    },
    onError: e => toast.error(e.message),
  });
  const rerouteM = trpc.framekraft.director.reroute.useMutation({
    onSuccess: r => {
      setResult(r);
      setDegrade("multimodal");
      utils.framekraft.telemetry.list.invalidate();
      toast("DIRECTOR_REROUTE executed — text-first presets promoted");
    },
    onError: e => toast.error(e.message),
  });

  const runScore = useCallback(
    (force?: string | null) => {
      if (!sessionId) return;
      scoreM.mutate({
        sessionId,
        u,
        d,
        c,
        temperature,
        stageWidth,
        forcePresetId: force === undefined ? (forcedId ?? undefined) : (force ?? undefined),
        degrade,
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessionId, u, d, c, temperature, stageWidth, forcedId, degrade],
  );

  // Debounced autonomous re-resolution (the Director loop).
  useEffect(() => {
    if (!sessionId) return;
    const t = window.setTimeout(() => runScore(), 260);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [u, d, c, temperature, sessionId, stageWidth, degrade]);

  const handleForce = (id: string | null) => {
    setForcedId(id);
    runScore(id);
  };

  const handleChip = (_text: string, patch: ChipPatch) => {
    if (patch.u) setU(intentFromChip(patch.u));
    if (patch.d) setD(dataFromChip(patch.d));
    if (patch.c) setC(contextFromChip(patch.c));
  };

  const palette = result?.selected?.paletteOverride ?? FALLBACK_PALETTE;
  const pending = scoreM.isPending || rollbackM.isPending || rerouteM.isPending;

  const sessionBar = (
    <div className="flex items-center gap-2 px-3 h-11 border-b border-hairline bg-panel/60 shrink-0 overflow-x-auto">
      <span className="mono text-[9px] tracking-[0.24em] text-fog shrink-0">SESSION</span>
      <Select
        value={sessionId ? String(sessionId) : ""}
        onValueChange={v => {
          setSessionId(Number(v));
          setResult(undefined);
          setForcedId(null);
          setDegrade("none");
        }}
      >
        <SelectTrigger className="h-8 w-44 bg-panel border-hairline mono text-[10px] text-paper focus:ring-signal/50">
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
      <button
        type="button"
        onClick={() =>
          createM.mutate({
            name: `OPS-${new Date().toISOString().slice(11, 19).replace(/:/g, "")}-${String(Date.now()).slice(-3)}`,
          })
        }
        aria-label="New session"
        className="h-8 w-8 shrink-0 rounded-sm border border-hairline text-fog hover:text-signal hover:border-signal/50 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
      <span className="flex-1" />
      <span className="mono text-[9px] tracking-[0.18em] text-fog whitespace-nowrap">
        CANVAS <span className="text-paper">v{result?.version ?? "—"}</span>
      </span>
      <span
        className={cn(
          "mono text-[9px] tracking-[0.18em] whitespace-nowrap",
          pending ? "text-amberx" : "text-mint",
        )}
      >
        {pending ? "● RESOLVING" : "● STABLE"}
      </span>
      {result?.directive && (
        <span className="mono text-[9px] tracking-[0.14em] text-alert whitespace-nowrap">
          {result.directive.kind}
        </span>
      )}
    </div>
  );

  const controls = (
    <ControlsPanel
      u={u}
      d={d}
      c={c}
      temperature={temperature}
      onU={setU}
      onD={setD}
      onC={setC}
      onTemperature={setTemperature}
      onChip={handleChip}
    />
  );
  const stage = (
    <div ref={stageHostRef} className="relative h-full min-h-0">
      <StageCanvas preset={result?.selected ?? null} palette={palette} />
      <div className="absolute left-3 bottom-2 z-30 pointer-events-none">
        <span className="mono text-[8px] tracking-[0.18em] text-fog/80 bg-ink/80 rounded-sm px-1.5 py-0.5">
          STATE-SPACE CANVAS · {result?.selected?.code ?? "∅"} · CLS 0 ·{" "}
          {result?.selected?.panels.length ?? 0} PROPS
        </span>
      </div>
    </div>
  );
  const readout = (
    <ReadoutPanel
      result={result}
      pending={pending}
      events={eventsQ.data ?? []}
      forcedId={forcedId}
      onForce={handleForce}
      onRollback={reason => sessionId && rollbackM.mutate({ sessionId, reason })}
      onReroute={kind => sessionId && rerouteM.mutate({ sessionId, kind })}
    />
  );

  return (
    <AuthLayout>
      <div className="flex flex-col flex-1 min-h-0">
        {sessionBar}
        {isNarrow ? (
          <Tabs defaultValue="stage" className="flex-1 min-h-0 flex flex-col">
            <TabsList className="mx-3 mt-2 h-10 bg-panel border border-hairline shrink-0">
              <TabsTrigger value="stage" className="mono text-[10px] tracking-widest flex-1">
                STAGE
              </TabsTrigger>
              <TabsTrigger value="controls" className="mono text-[10px] tracking-widest flex-1">
                CONTROLS
              </TabsTrigger>
              <TabsTrigger value="readout" className="mono text-[10px] tracking-widest flex-1">
                READOUT
              </TabsTrigger>
            </TabsList>
            <TabsContent value="stage" className="flex-1 min-h-0 m-0 p-3 pt-2">
              {stage}
            </TabsContent>
            <TabsContent value="controls" className="flex-1 min-h-0 m-0 overflow-hidden">
              {controls}
            </TabsContent>
            <TabsContent value="readout" className="flex-1 min-h-0 m-0 overflow-hidden">
              {readout}
            </TabsContent>
          </Tabs>
        ) : (
          <div className="flex-1 min-h-0 grid grid-cols-[300px_minmax(0,1fr)_340px]">
            <aside className="border-r border-hairline overflow-y-auto min-h-0">
              {controls}
            </aside>
            <section className="p-3 min-h-0">{stage}</section>
            <aside className="border-l border-hairline overflow-hidden min-h-0 flex flex-col">
              {readout}
            </aside>
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
