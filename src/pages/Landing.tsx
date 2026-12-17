/**
 * Landing page — public cinematic intro (unauthenticated).
 *
 * Fixed header, fluid display headline, tensor-axes motif, the five-stage
 * pipeline (decompose → score → mask → solve → morph), triad architecture
 * rows, stats band. Keep it dependency-light: no tRPC calls here so the page
 * works behind the auth gate without a session.
 */

import { Link } from "react-router";
import { ArrowRight, ChevronRight } from "lucide-react";
import { FramekraftMark } from "@/components/AuthLayout";
import { NAV_ITEMS } from "@/components/AuthLayout";

const STAGES = [
  { n: "01", name: "Ingress Gateway", desc: "Multi-channel events normalized into an immutable ExecutionEnvelope." },
  { n: "02", name: "Async Runners", desc: "Intent, connector, modality and context runners fan out in parallel." },
  { n: "03", name: "Tensor Director", desc: "CP-contracted scoring s_k = λ(a·u)(b·d)(g·c) + b_k at watermark W₀/W₁." },
  { n: "04", name: "Spatial Solver", desc: "Cassowary-style constraint solve — collision-free (x, y, z, w, h), CLS 0." },
  { n: "05", name: "Wire Emission", desc: "Zero-copy AG-UI / A2UI / MCP state deltas hydrate native clients." },
];

const TRIAD = [
  {
    name: "Data Engine",
    role: "GROUNDED FACTS",
    desc: "Pre-vetted Q&A, catalogs, media and live connectors. Every rendered fact is grounded in enterprise data — never parametric memory.",
  },
  {
    name: "Prop Engine",
    role: "GRANULAR PROPS",
    desc: "Palettes, frames and canvas-item containers decomposed from your design system — contrast-verified, cardinality-bounded.",
  },
  {
    name: "Choreography Engine",
    role: "SPACETIME (x,y,z,t)",
    desc: "Where every prop sits, along what kinetic trajectory, in what motion — across depth strata Z₀…Z₄ of the volumetric canvas.",
  },
];

const STATS = [
  { value: "0.4ms", label: "P99 LAYOUT RESOLUTION" },
  { value: "0", label: "REASONING TOKENS EMITTED" },
  { value: "0.000", label: "CUMULATIVE LAYOUT SHIFT" },
  { value: "100%", label: "BRAND DETERMINISM" },
];

export default function Landing() {
  return (
    <div className="min-h-[100dvh] bg-ink text-paper scanlines">
      {/* sparse header */}
      <header className="fixed top-0 inset-x-0 z-40 h-14 flex items-center justify-between px-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <FramekraftMark size={24} />
          <span className="mono text-[11px] tracking-[0.3em]">FRAMEKRAFT</span>
        </div>
        <nav className="hidden md:flex items-center gap-6" aria-label="Sections">
          {[
            ["Architecture", "#architecture"],
            ["Triad Engines", "#triad"],
            ["Performance", "#performance"],
          ].map(([label, href]) => (
            <a
              key={href}
              href={href}
              className="mono text-[10px] tracking-[0.22em] text-fog hover:text-paper transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal rounded-sm"
            >
              {label.toUpperCase()}
            </a>
          ))}
        </nav>
        <Link
          to="/playground"
          className="mono text-[10px] tracking-[0.22em] text-signal border border-signal/40 rounded-sm px-3.5 h-9 inline-flex items-center gap-2 hover:bg-signal/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
        >
          CONSOLE <ArrowRight className="h-3 w-3" />
        </Link>
      </header>

      {/* full-viewport stage */}
      <section className="relative min-h-[100dvh] flex flex-col justify-end overflow-hidden bg-grid-faint">
        <div
          className="absolute inset-0 opacity-60"
          style={{
            background:
              "radial-gradient(ellipse 70% 55% at 50% 38%, rgba(34,211,238,0.07), transparent 70%)",
          }}
          aria-hidden="true"
        />
        {/* floating tensor axes motif */}
        <div
          className="absolute left-1/2 top-[34%] -translate-x-1/2 -translate-y-1/2 hidden sm:block"
          aria-hidden="true"
        >
          <svg width="520" height="300" viewBox="0 0 520 300" fill="none">
            <g opacity="0.5">
              <line x1="20" y1="150" x2="500" y2="150" stroke="#1a2540" strokeDasharray="2 5" />
              <line x1="260" y1="20" x2="260" y2="280" stroke="#1a2540" strokeDasharray="2 5" />
              <ellipse cx="260" cy="150" rx="180" ry="64" stroke="#1a2540" transform="rotate(-18 260 150)" />
              <ellipse cx="260" cy="150" rx="180" ry="64" stroke="#22d3ee" strokeOpacity="0.35" transform="rotate(-18 260 150)" strokeDasharray="40 680" className="radar-sweep" style={{ transformOrigin: "260px 150px" }} />
              <circle cx="260" cy="150" r="3.5" fill="#22d3ee" />
              <text x="492" y="142" fill="#8b98b8" fontSize="9" fontFamily="JetBrains Mono, monospace" textAnchor="end">I · INTENT</text>
              <text x="268" y="32" fill="#8b98b8" fontSize="9" fontFamily="JetBrains Mono, monospace">D · TOPOLOGY</text>
              <text x="340" y="238" fill="#8b98b8" fontSize="9" fontFamily="JetBrains Mono, monospace" transform="rotate(-18 340 238)">C · CONTEXT</text>
            </g>
          </svg>
        </div>

        <div className="relative z-10 px-4 sm:px-8 pb-10 sm:pb-14 pt-24">
          <p className="mono text-[10px] sm:text-[11px] tracking-[0.34em] text-signal mb-4">
            DETERMINISTIC GENERATIVE UI ORCHESTRATION
          </p>
          <h1
            className="font-semibold leading-[0.9] tracking-[-0.045em] text-balance"
            style={{ fontSize: "clamp(56px, 14.5vw, 220px)" }}
          >
            The web,
            <br />
            directed.
          </h1>
          <div className="mt-8 flex flex-col sm:flex-row sm:items-end gap-6 sm:gap-12">
            <p className="max-w-md text-[14px] sm:text-[15px] leading-relaxed text-fog">
              Framekraft replaces autoregressive LLM layout generation with a 3D
              Tensor Director: intent, data topology and client context scored in
              sub-millisecond time — every interface deterministic, on-brand, and
              choreographed like cinema, not assembled like paper.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/playground"
                className="h-12 px-6 inline-flex items-center gap-2.5 rounded-sm bg-signal text-ink mono text-[11px] tracking-[0.18em] font-semibold hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
              >
                ENTER THE PLAYGROUND <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <a
                href="#architecture"
                className="h-12 px-6 inline-flex items-center gap-2.5 rounded-sm border border-hairline text-fog mono text-[11px] tracking-[0.18em] hover:text-paper hover:border-fog/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
              >
                THE PIPELINE
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* pipeline */}
      <section id="architecture" className="border-t border-hairline px-4 sm:px-8 py-16 sm:py-24 scroll-mt-14">
        <div className="max-w-6xl mx-auto">
          <p className="mono text-[10px] tracking-[0.3em] text-signal mb-2">END-TO-END EXECUTION</p>
          <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight max-w-2xl">
            Five deterministic stages. No token streaming. No reconciliation bloat.
          </h2>
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-5 gap-px bg-hairline border border-hairline">
            {STAGES.map(s => (
              <div key={s.n} className="bg-ink p-5 group hover:bg-panel transition-colors">
                <span className="mono text-[10px] text-signal/70">{s.n}</span>
                <h3 className="mono text-[11px] tracking-[0.14em] mt-3 text-paper">
                  {s.name.toUpperCase()}
                </h3>
                <p className="text-[12px] text-fog leading-relaxed mt-2">{s.desc}</p>
              </div>
            ))}
          </div>
          <p className="mono text-[9.5px] tracking-[0.16em] text-fog mt-4">
            WATERMARKS W₀ (SPECULATIVE SKELETON) / W₁ (FULL HYDRATED PASS) — LOCK-FREE BARRIER COORDINATION
          </p>
        </div>
      </section>

      {/* triad engines */}
      <section id="triad" className="border-t border-hairline px-4 sm:px-8 py-16 sm:py-24 scroll-mt-14">
        <div className="max-w-6xl mx-auto">
          <p className="mono text-[10px] tracking-[0.3em] text-signal mb-2">PAPER → VIDEO</p>
          <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight max-w-2xl">
            Three engines stage every interface as synchronized motion across a
            volumetric canvas.
          </h2>
          <div className="mt-10 divide-y divide-hairline border-y border-hairline">
            {TRIAD.map(t => (
              <div key={t.name} className="grid md:grid-cols-[220px_180px_1fr] gap-3 md:gap-8 py-7 group">
                <h3 className="text-lg font-semibold text-paper group-hover:text-signal transition-colors">
                  {t.name}
                </h3>
                <span className="mono text-[9.5px] tracking-[0.24em] text-fog pt-1.5">{t.role}</span>
                <p className="text-[13.5px] text-fog leading-relaxed max-w-2xl">{t.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* performance band */}
      <section id="performance" className="border-t border-hairline px-4 sm:px-8 py-16 sm:py-24 scroll-mt-14 bg-panel/30">
        <div className="max-w-6xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-8">
          {STATS.map(s => (
            <div key={s.label}>
              <p className="mono text-4xl sm:text-5xl text-paper tabular tracking-tight">
                {s.value}
              </p>
              <p className="mono text-[9px] sm:text-[10px] tracking-[0.22em] text-fog mt-2">
                {s.label}
              </p>
            </div>
          ))}
        </div>
        <div className="max-w-6xl mx-auto mt-14 flex flex-col sm:flex-row sm:items-center gap-4">
          <p className="text-[13px] text-fog max-w-md leading-relaxed">
            This site ships a working prototype of the Director, Triad catalog,
            Observer telemetry and Auditor control loop — sign in and drive it.
          </p>
          <Link
            to="/playground"
            className="h-12 px-6 inline-flex items-center gap-2.5 rounded-sm bg-signal text-ink mono text-[11px] tracking-[0.18em] font-semibold hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal shrink-0"
          >
            LAUNCH CONSOLE <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* footer */}
      <footer className="border-t border-hairline px-4 sm:px-8 py-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row gap-4 sm:items-center">
          <div className="flex items-center gap-2.5">
            <FramekraftMark size={18} />
            <span className="mono text-[10px] tracking-[0.3em] text-fog">FRAMEKRAFT</span>
          </div>
          <span className="flex-1" />
          <nav className="flex gap-5" aria-label="Console links">
            {NAV_ITEMS.map(item => (
              <Link
                key={item.path}
                to={item.path}
                className="mono text-[9.5px] tracking-[0.2em] text-fog hover:text-signal transition-colors"
              >
                {item.label.toUpperCase()}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
