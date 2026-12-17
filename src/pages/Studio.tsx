/**
 * Studio page — AI Onboarding Studio (palette composer + preset derivation).
 *
 * Palette publish: four color inputs -> live preview with client-side contrast
 * math (relative luminance, WCAG AA ≥4.5:1 / AAA ≥7:1) -> server re-verifies
 * and derives surfaceRaised/border/textMuted by color-mix before insert.
 * Derive preset: bind a published palette onto a catalog frame (base preset) —
 * the Tensor Director scores the variant like any catalog preset, so Π_k swaps
 * are first-class presets (code FW-D<palette>-<base>).
 */

import { useMemo, useState } from "react";
import { Check, FlaskConical, Palette as PaletteIcon, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/providers/trpc";
import AuthLayout from "@/components/AuthLayout";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { contrastRatio } from "@/lib/contrast";
import { cn } from "@/lib/utils";

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <input
        type="color"
        value={value}
        onChange={e => onChange(e.target.value)}
        aria-label={label}
        className="h-11 w-11 rounded-sm border border-hairline bg-panel cursor-pointer p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
      />
      <div className="flex-1">
        <Label className="mono text-[9px] tracking-[0.18em] text-fog">{label}</Label>
        <Input
          value={value}
          onChange={e => onChange(e.target.value)}
          className="h-9 mt-0.5 bg-panel border-hairline mono text-[11px] text-paper focus-visible:ring-signal/50"
        />
      </div>
    </div>
  );
}

export default function Studio() {
  const utils = trpc.useUtils();
  const palettesQ = trpc.framekraft.studio.palettes.useQuery();
  const catalogQ = trpc.framekraft.catalog.list.useQuery();

  const [name, setName] = useState("Meridian Brand");
  const [background, setBackground] = useState("#0a0f1e");
  const [surface, setSurface] = useState("#121a30");
  const [text, setText] = useState("#e2e8f5");
  const [accent, setAccent] = useState("#5eead4");

  const preview = useMemo(() => {
    const pairs = [
      { label: "body / canvas", fg: text, bg: background },
      { label: "body / surface", fg: text, bg: surface },
      { label: "accent / canvas", fg: accent, bg: background },
      { label: "on-accent / accent", fg: background, bg: accent },
    ];
    return pairs.map(p => ({ ...p, ratio: contrastRatio(p.fg, p.bg) }));
  }, [background, surface, text, accent]);

  const publishM = trpc.framekraft.studio.publishPalette.useMutation({
    onSuccess: () => {
      utils.framekraft.studio.palettes.invalidate();
      toast("PaletteContainer published to the Prop Library");
    },
    onError: e => toast.error(e.message),
  });

  const [deriveBase, setDeriveBase] = useState("");
  const [derivePalette, setDerivePalette] = useState("");
  const [deriveName, setDeriveName] = useState("");
  const deriveM = trpc.framekraft.studio.derivePreset.useMutation({
    onSuccess: p => {
      utils.framekraft.catalog.list.invalidate();
      toast(`Preset ${p.code} derived — ${p.name}`);
    },
    onError: e => toast.error(e.message),
  });

  return (
    <AuthLayout>
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-4 lg:p-6 space-y-5">
          <div>
            <h1 className="text-lg font-semibold text-paper tracking-tight flex items-center gap-2">
              <Wand2 className="h-4.5 w-4.5 text-signal" aria-hidden="true" />
              Developer Onboarding Studio
            </h1>
            <p className="mono text-[10px] tracking-[0.18em] text-fog mt-1">
              ONE-PASS INGESTION · DESIGN TOKENS → GRANULAR PROP CONTAINERS
            </p>
          </div>

          <div className="grid lg:grid-cols-2 gap-4 items-start">
            {/* Palette composer */}
            <div className="border border-hairline rounded-sm bg-panel/40 p-4 space-y-4">
              <div className="flex items-center gap-2">
                <PaletteIcon className="h-3.5 w-3.5 text-signal" aria-hidden="true" />
                <span className="mono text-[9.5px] tracking-[0.2em] text-fog">
                  PALETTE CONTAINER COMPOSER
                </span>
              </div>
              <div>
                <Label className="mono text-[9px] tracking-[0.18em] text-fog">CONTAINER NAME</Label>
                <Input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="h-9 mt-1 bg-panel border-hairline mono text-[11px] text-paper focus-visible:ring-signal/50"
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <ColorField label="BACKGROUND" value={background} onChange={setBackground} />
                <ColorField label="SURFACE" value={surface} onChange={setSurface} />
                <ColorField label="TEXT" value={text} onChange={setText} />
                <ColorField label="ACCENT" value={accent} onChange={setAccent} />
              </div>

              {/* Live preview + contrast verification */}
              <div
                className="rounded-sm border border-hairline overflow-hidden"
                style={{ background }}
              >
                <div className="p-3" style={{ background: surface }}>
                  <p className="text-[13px] font-medium" style={{ color: text }}>
                    Contrast-verified surfaces, guaranteed by construction.
                  </p>
                  <p className="text-[11px] mt-1 opacity-80" style={{ color: text }}>
                    Every foreground pair is measured before it reaches the Prop
                    Library — the Director never ships a WCAG breach.
                  </p>
                </div>
                <div className="p-3 flex flex-wrap gap-2">
                  <span
                    className="mono text-[9px] tracking-[0.16em] px-2.5 py-1.5 rounded-sm"
                    style={{ background: accent, color: background }}
                  >
                    PRIMARY ACTION
                  </span>
                  <span
                    className="mono text-[9px] tracking-[0.16em] px-2.5 py-1.5 rounded-sm border"
                    style={{ color: accent, borderColor: accent }}
                  >
                    SECONDARY
                  </span>
                </div>
                <div className="px-3 pb-3 space-y-1">
                  {preview.map(p => (
                    <div key={p.label} className="flex items-center gap-2">
                      <span className="mono text-[8.5px] tracking-[0.1em] flex-1" style={{ color: text, opacity: 0.65 }}>
                        {p.label}
                      </span>
                      <span
                        className={cn(
                          "mono text-[9px] tabular",
                          p.ratio >= 4.5 ? "text-mint" : "text-alert",
                        )}
                        style={{ color: undefined }}
                      >
                        {p.ratio.toFixed(2)}:1 {p.ratio >= 7 ? "AAA" : p.ratio >= 4.5 ? "AA" : "FAIL"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={publishM.isPending || name.trim().length < 2}
                onClick={() =>
                  publishM.mutate({ name: name.trim(), background, surface, text, accent })
                }
                className="w-full h-11 rounded-sm bg-signal text-ink mono text-[10px] tracking-[0.2em] font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
              >
                <Check className="h-3.5 w-3.5" />
                PUBLISH PALETTE CONTAINER
              </button>
            </div>

            <div className="space-y-4">
              {/* Derive preset */}
              <div className="border border-hairline rounded-sm bg-panel/40 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <FlaskConical className="h-3.5 w-3.5 text-signal" aria-hidden="true" />
                  <span className="mono text-[9.5px] tracking-[0.2em] text-fog">
                    DERIVE PRESET VARIANT · Π_k SWAP
                  </span>
                </div>
                <p className="text-[11.5px] text-fog leading-relaxed">
                  Bind a published palette onto an existing frame and canvas-item
                  DAG — the Tensor Director scores the variant like any catalog
                  preset.
                </p>
                <Select value={deriveBase} onValueChange={setDeriveBase}>
                  <SelectTrigger className="h-9 bg-panel border-hairline mono text-[10px] text-paper focus:ring-signal/50">
                    <SelectValue placeholder="base preset P_k" />
                  </SelectTrigger>
                  <SelectContent className="bg-raised border-hairline">
                    {(catalogQ.data ?? [])
                      .filter(p => !p.code.startsWith("FW-D"))
                      .map(p => (
                        <SelectItem
                          key={p.code}
                          value={p.code}
                          className="mono text-[10px] text-fog focus:bg-hairline focus:text-paper"
                        >
                          {p.code} · {p.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <Select value={derivePalette} onValueChange={setDerivePalette}>
                  <SelectTrigger className="h-9 bg-panel border-hairline mono text-[10px] text-paper focus:ring-signal/50">
                    <SelectValue placeholder="palette container Π" />
                  </SelectTrigger>
                  <SelectContent className="bg-raised border-hairline">
                    {(palettesQ.data ?? []).map(p => (
                      <SelectItem
                        key={p.id}
                        value={String(p.id)}
                        className="mono text-[10px] text-fog focus:bg-hairline focus:text-paper"
                      >
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  value={deriveName}
                  onChange={e => setDeriveName(e.target.value)}
                  placeholder="variant name — e.g. Meridian Command Overview"
                  className="h-9 bg-panel border-hairline mono text-[11px] text-paper focus-visible:ring-signal/50"
                />
                <button
                  type="button"
                  disabled={
                    deriveM.isPending || !deriveBase || !derivePalette || deriveName.trim().length < 2
                  }
                  onClick={() =>
                    deriveM.mutate({
                      baseCode: deriveBase,
                      paletteId: Number(derivePalette),
                      name: deriveName.trim(),
                    })
                  }
                  className="w-full h-11 rounded-sm border border-signal/50 text-signal mono text-[10px] tracking-[0.2em] flex items-center justify-center gap-2 hover:bg-signal/10 transition-colors disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
                >
                  BIND & DERIVE PRESET
                </button>
              </div>

              {/* Palette library */}
              <div className="border border-hairline rounded-sm bg-panel/40">
                <div className="px-4 py-2.5 border-b border-hairline">
                  <span className="mono text-[9.5px] tracking-[0.2em] text-fog">
                    PROP LIBRARY · PALETTE CONTAINERS
                  </span>
                </div>
                <div className="divide-y divide-hairline/60">
                  {(palettesQ.data ?? []).map(p => {
                    const def = p.definition as {
                      background: string;
                      surface: string;
                      text: string;
                      accent: string;
                    };
                    const contrast = p.contrast as
                      | { pairs: { label?: string; fg: string; bg: string; ratio: number; aa: boolean; aaa: boolean }[] }
                      | null;
                    return (
                      <div key={p.id} className="p-4">
                        <div className="flex items-center gap-2">
                          <span className="text-[12.5px] text-paper font-medium">{p.name}</span>
                          <span className="flex-1" />
                          {p.builtin ? (
                            <span className="mono text-[8px] tracking-widest border border-hairline rounded px-1.5 py-0.5 text-fog">
                              BUILTIN
                            </span>
                          ) : (
                            <span className="mono text-[8px] tracking-widest border border-signal/40 rounded px-1.5 py-0.5 text-signal">
                              STUDIO
                            </span>
                          )}
                        </div>
                        <div className="flex gap-1.5 mt-2.5">
                          {[def.background, def.surface, def.text, def.accent].map((c, i) => (
                            <span
                              key={i}
                              className="h-7 flex-1 rounded-sm border border-hairline/60"
                              style={{ background: c }}
                              title={c}
                            />
                          ))}
                        </div>
                        {contrast?.pairs && (
                          <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
                            {contrast.pairs.map((pair, i) => (
                              <span
                                key={i}
                                className={cn(
                                  "mono text-[8.5px] tabular",
                                  pair.aa ? "text-mint" : "text-alert",
                                )}
                              >
                                {pair.ratio.toFixed(2)}:1 {pair.aaa ? "AAA" : pair.aa ? "AA" : "FAIL"}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AuthLayout>
  );
}
