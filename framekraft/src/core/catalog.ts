/**
 * Framekraft core — builtin preset catalog P_k = (Π_k, Φ_k, G_k, Θ_k, C_k).
 *
 * Ported verbatim from the reference app (api/lib/presets.ts) — this catalog
 * is the seed registry every Framekraft app shares, and it is part of the
 * golden-vector compatibility corpus: changing any weight, rect, or panel
 * here changes every sealed envelope and must bump the corpus version.
 *
 * Authoring a new preset (the framework extension path):
 *   1. Pick a fresh FW-### code and copy the shape below (or use
 *      `framekraft new preset` once your app has a registry dir).
 *   2. Set affinity weights — a: intent axes, b: data axes, g: context axes,
 *      λ scale, bias floor. Weights need not sum to 1; only relative mass
 *      matters after softmax.
 *   3. Declare panels as percent rects (rectNarrow for <640px stages),
 *      Z-depths Z0..Z4 (chrome → focal).
 *   4. Add C_k constraints: requires {table|series|media|list ≥ x},
 *      minStageWidth, stabilityZone.
 *   5. Bind contentKeys — your app maps each key to a data record; unknown
 *      keys render the panel chrome with an empty-state body.
 *   6. Re-run `framekraft build` — envelopes re-seal automatically.
 */

import type { PaletteDefinition, PresetDefinition } from "./types";

export const DEFAULT_PALETTE: PaletteDefinition = {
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

export const BUILTIN_PRESETS: PresetDefinition[] = [
  {
    code: "FW-011",
    name: "Command Overview",
    tagline: "Ambient operations monitoring",
    description:
      "KPI strip + live series chart + alert rail for queue and SLA monitoring. Primary intent axis: real-time monitoring.",
    wire: "AG-UI",
    modality: ["TEXT", "MOTION"],
    cardinality: [4, 8],
    stabilityZone: false,
    frame: "elevated",
    choreography:
      "KPI counters stagger in at 60ms intervals with baseline-locked kinetic type; chart draws left-to-right over 420ms; alert rail slides up from Z0.",
    affinity: {
      lambda: 1.18,
      a: { informational: 0.35, exploratory: 0.2, comparison: 0.1, transactional: 0.35, monitoring: 0.95 },
      b: { scalar: 0.9, list: 0.4, table: 0.3, series: 0.95, tree: 0.1, media: 0.15 },
      g: { narrowViewport: 0.5, touchInput: 0.5, lowDensity: 0.4, reducedMotion: 0.5, voice: 0.5 },
      bias: 0.06,
    },
    requires: { series: 0.25 },
    panels: [
      { id: "kpi-strip", kind: "kpi", zone: "Z1", rect: { x: 0, y: 0, w: 100, h: 15 }, title: "LIVE METRICS", binding: "theta.kpi.series", modality: "TEXT", focalWeight: 0.55, contentKey: "ops-kpis" },
      { id: "main-stage", kind: "chart", zone: "Z1", rect: { x: 0, y: 17, w: 63, h: 55 }, rectNarrow: { x: 0, y: 17, w: 100, h: 34 }, title: "CONTACT RATE / 24H", binding: "theta.chart.series", modality: "MOTION", focalWeight: 0.85, contentKey: "ops-chart" },
      { id: "side-rail", kind: "rail", zone: "Z2", rect: { x: 65, y: 17, w: 35, h: 55 }, rectNarrow: { x: 0, y: 53, w: 100, h: 26 }, title: "SIGNAL FEED", binding: "theta.list.alerts", modality: "TEXT", focalWeight: 0.4, contentKey: "alert-rail" },
      { id: "action-card", kind: "action", zone: "Z3", rect: { x: 0, y: 74, w: 37, h: 26 }, rectNarrow: { x: 0, y: 81, w: 100, h: 19 }, title: "ESCALATION", binding: "theta.action.escalate", modality: "TEXT", focalWeight: 0.7, contentKey: "escalate-action" },
      { id: "bottom-drawer", kind: "table", zone: "Z2", rect: { x: 39, y: 74, w: 61, h: 26 }, rectNarrow: { x: 0, y: 61, w: 100, h: 19 }, title: "QUEUE DEPTH BY SKILL", binding: "theta.table.queue", modality: "TEXT", focalWeight: 0.3, contentKey: "queue-table" },
    ],
  },
  {
    code: "FW-014",
    name: "Hero Narrative",
    tagline: "Brand-safe discovery stage",
    description:
      "Controlled brand landing: media hero, narrative copy, proof metrics and a single primary CTA. Morph target for exploratory discovery intent.",
    wire: "A2UI",
    modality: ["TEXT", "VIDEO", "MOTION"],
    cardinality: [3, 6],
    stabilityZone: false,
    frame: "glass",
    choreography:
      "Hero rises from Z0 to Z1 over 480ms with parallax copy at Z2; CTA holds a non-occludable anchor at Z3; metrics count up with jitter-locked baselines.",
    affinity: {
      lambda: 1.12,
      a: { informational: 0.3, exploratory: 0.95, comparison: 0.25, transactional: 0.2, monitoring: 0.1 },
      b: { scalar: 0.4, list: 0.5, table: 0.1, series: 0.15, tree: 0.1, media: 0.95 },
      g: { narrowViewport: 0.5, touchInput: 0.6, lowDensity: 0.7, reducedMotion: 0.5, voice: 0.3 },
      bias: 0.05,
    },
    panels: [
      { id: "media-hero", kind: "media", zone: "Z1", rect: { x: 0, y: 0, w: 58, h: 64 }, rectNarrow: { x: 0, y: 0, w: 100, h: 34 }, title: "MERIDIAN ONE", binding: "theta.media.hero", modality: "VIDEO", focalWeight: 0.8, contentKey: "hero-media" },
      { id: "main-stage", kind: "qa", zone: "Z2", rect: { x: 60, y: 0, w: 40, h: 40 }, rectNarrow: { x: 0, y: 36, w: 100, h: 26 }, title: "NARRATIVE", binding: "theta.text.headline", modality: "TEXT", focalWeight: 0.75, contentKey: "hero-copy" },
      { id: "kpi-strip", kind: "kpi", zone: "Z1", rect: { x: 60, y: 42, w: 40, h: 22 }, rectNarrow: { x: 0, y: 64, w: 100, h: 16 }, title: "PROOF", binding: "theta.kpi.scalar", modality: "TEXT", focalWeight: 0.5, contentKey: "proof-kpis" },
      { id: "action-card", kind: "action", zone: "Z3", rect: { x: 0, y: 66, w: 30, h: 34 }, rectNarrow: { x: 0, y: 82, w: 100, h: 18 }, title: "PRIMARY CTA", binding: "theta.action.primary", modality: "TEXT", focalWeight: 0.95, contentKey: "primary-action" },
      { id: "side-rail", kind: "rail", zone: "Z2", rect: { x: 32, y: 66, w: 68, h: 34 }, rectNarrow: { x: 0, y: 70, w: 100, h: 11 }, title: "DISCOVERY", binding: "theta.list.paths", modality: "TEXT", focalWeight: 0.35, contentKey: "discovery-rail" },
    ],
  },
  {
    code: "FW-017",
    name: "Comparison Matrix",
    tagline: "Side-by-side decision table",
    description:
      "Deep-comparison intent binds a wide tabular matrix with a criteria rail and a gated action card. Locked to a minimum stage width.",
    wire: "AG-UI",
    modality: ["TEXT"],
    cardinality: [2, 4],
    stabilityZone: false,
    frame: "bordered",
    choreography:
      "Matrix rows stagger in at 40ms; criteria rail pins at Z2 while the action card elevates to Z3 on row hover focus; footnote disclosure is scroll-locked.",
    affinity: {
      lambda: 1.22,
      a: { informational: 0.5, exploratory: 0.35, comparison: 0.98, transactional: 0.4, monitoring: 0.1 },
      b: { scalar: 0.3, list: 0.4, table: 0.98, series: 0.2, tree: 0.1, media: 0.1 },
      g: { narrowViewport: 0.2, touchInput: 0.5, lowDensity: 0.5, reducedMotion: 0.6, voice: 0.3 },
      bias: 0.04,
    },
    requires: { table: 0.3 },
    minStageWidth: 620,
    panels: [
      { id: "main-stage", kind: "table", zone: "Z1", rect: { x: 0, y: 0, w: 68, h: 74 }, title: "PLAN COMPARISON", binding: "theta.table.matrix", modality: "TEXT", focalWeight: 0.9, contentKey: "compare-table" },
      { id: "side-rail", kind: "rail", zone: "Z2", rect: { x: 70, y: 0, w: 30, h: 56 }, title: "CRITERIA", binding: "theta.list.criteria", modality: "TEXT", focalWeight: 0.5, contentKey: "criteria-rail" },
      { id: "action-card", kind: "action", zone: "Z3", rect: { x: 70, y: 58, w: 30, h: 16 }, title: "DECISION", binding: "theta.action.decide", modality: "TEXT", focalWeight: 0.85, contentKey: "decide-action" },
      { id: "bottom-drawer", kind: "qa", zone: "Z2", rect: { x: 0, y: 76, w: 100, h: 24 }, title: "DISCLOSURE", binding: "theta.text.legal", modality: "TEXT", focalWeight: 0.25, contentKey: "disclosure" },
    ],
  },
  {
    code: "FW-021",
    name: "Guided Workflow",
    tagline: "Progressive step-by-step execution",
    description:
      "Transactional, multi-step intent: a guided stepper with policy context, a compliance-gated approval action, and outcome metrics.",
    wire: "AG-UI",
    modality: ["TEXT", "MOTION"],
    cardinality: [3, 5],
    stabilityZone: true,
    frame: "bordered",
    choreography:
      "Step nodes morph along a locked horizontal baseline; completed states spring to Z2 with a mint status hue; the approval action stays pinned at Z3 (non-occludable).",
    affinity: {
      lambda: 1.2,
      a: { informational: 0.25, exploratory: 0.2, comparison: 0.3, transactional: 0.98, monitoring: 0.15 },
      b: { scalar: 0.35, list: 0.6, table: 0.3, series: 0.15, tree: 0.7, media: 0.1 },
      g: { narrowViewport: 0.6, touchInput: 0.6, lowDensity: 0.65, reducedMotion: 0.55, voice: 0.45 },
      bias: 0.05,
    },
    panels: [
      { id: "main-stage", kind: "steps", zone: "Z1", rect: { x: 0, y: 0, w: 62, h: 100 }, rectNarrow: { x: 0, y: 0, w: 100, h: 44 }, title: "REFUND WORKFLOW", binding: "theta.steps.workflow", modality: "MOTION", focalWeight: 0.9, contentKey: "workflow-steps" },
      { id: "side-rail", kind: "rail", zone: "Z2", rect: { x: 64, y: 0, w: 36, h: 46 }, rectNarrow: { x: 0, y: 46, w: 100, h: 20 }, title: "POLICY CONTEXT", binding: "theta.list.policy", modality: "TEXT", focalWeight: 0.45, contentKey: "policy-rail" },
      { id: "action-card", kind: "action", zone: "Z3", rect: { x: 64, y: 48, w: 36, h: 24 }, rectNarrow: { x: 0, y: 68, w: 100, h: 16 }, title: "APPROVAL GATE", binding: "theta.action.gated", modality: "TEXT", focalWeight: 0.95, locked: true, contentKey: "refund-action" },
      { id: "kpi-strip", kind: "kpi", zone: "Z1", rect: { x: 64, y: 74, w: 36, h: 26 }, rectNarrow: { x: 0, y: 85, w: 100, h: 15 }, title: "OUTCOMES", binding: "theta.kpi.outcome", modality: "TEXT", focalWeight: 0.4, contentKey: "outcome-kpis" },
    ],
  },
  {
    code: "FW-024",
    name: "Card Carousel",
    tagline: "Swipeable multi-item discovery",
    description:
      "Exploratory list intent renders a swipeable card track with narrative copy and a context rail. Binds media-rich list topologies.",
    wire: "A2UI",
    modality: ["TEXT", "VIDEO"],
    cardinality: [3, 8],
    stabilityZone: false,
    frame: "elevated",
    choreography:
      "Cards transit along a synchronized horizontal slot at Z1 with edge peeks at 12% opacity; snap physics use the studio spring (stiffness 210, damping 26).",
    affinity: {
      lambda: 1.1,
      a: { informational: 0.35, exploratory: 0.9, comparison: 0.5, transactional: 0.3, monitoring: 0.1 },
      b: { scalar: 0.2, list: 0.9, table: 0.1, series: 0.15, tree: 0.2, media: 0.8 },
      g: { narrowViewport: 0.7, touchInput: 0.8, lowDensity: 0.6, reducedMotion: 0.5, voice: 0.2 },
      bias: 0.03,
    },
    requires: { media: 0.2 },
    panels: [
      { id: "main-stage", kind: "carousel", zone: "Z1", rect: { x: 0, y: 0, w: 100, h: 58 }, rectNarrow: { x: 0, y: 0, w: 100, h: 40 }, title: "COLLECTIONS", binding: "theta.list.cards", modality: "VIDEO", focalWeight: 0.85, contentKey: "carousel-items" },
      { id: "side-rail", kind: "qa", zone: "Z2", rect: { x: 0, y: 60, w: 46, h: 40 }, rectNarrow: { x: 0, y: 42, w: 100, h: 30 }, title: "EDITORIAL", binding: "theta.text.subhead", modality: "TEXT", focalWeight: 0.55, contentKey: "carousel-copy" },
      { id: "bottom-drawer", kind: "rail", zone: "Z2", rect: { x: 48, y: 60, w: 52, h: 40 }, rectNarrow: { x: 0, y: 73, w: 100, h: 27 }, title: "PATHS", binding: "theta.list.paths", modality: "TEXT", focalWeight: 0.35, contentKey: "discovery-rail" },
    ],
  },
  {
    code: "FW-027",
    name: "Q&A Brief",
    tagline: "Grounded answer with sources",
    description:
      "Informational lookup intent: a grounded answer block constrained to cognitive measure (45-75ch), source rail, and related-question drawer.",
    wire: "MCP",
    modality: ["TEXT"],
    cardinality: [2, 5],
    stabilityZone: false,
    frame: "frameless",
    choreography:
      "Answer block fades in at reading measure; sources rail slides from the right at Z2; related queries stagger 50ms in the drawer.",
    affinity: {
      lambda: 1.16,
      a: { informational: 0.98, exploratory: 0.5, comparison: 0.35, transactional: 0.2, monitoring: 0.25 },
      b: { scalar: 0.5, list: 0.5, table: 0.25, series: 0.1, tree: 0.4, media: 0.1 },
      g: { narrowViewport: 0.75, touchInput: 0.55, lowDensity: 0.75, reducedMotion: 0.7, voice: 0.6 },
      bias: 0.05,
    },
    panels: [
      { id: "main-stage", kind: "qa", zone: "Z1", rect: { x: 0, y: 0, w: 64, h: 62 }, rectNarrow: { x: 0, y: 0, w: 100, h: 40 }, title: "ANSWER", binding: "theta.text.answer", modality: "TEXT", focalWeight: 0.9, contentKey: "brief-answer" },
      { id: "side-rail", kind: "rail", zone: "Z2", rect: { x: 66, y: 0, w: 34, h: 62 }, rectNarrow: { x: 0, y: 42, w: 100, h: 22 }, title: "SOURCES", binding: "theta.list.sources", modality: "TEXT", focalWeight: 0.4, contentKey: "source-rail" },
      { id: "kpi-strip", kind: "kpi", zone: "Z1", rect: { x: 0, y: 64, w: 100, h: 13 }, rectNarrow: { x: 0, y: 65, w: 100, h: 14 }, title: "AT A GLANCE", binding: "theta.kpi.scalar", modality: "TEXT", focalWeight: 0.4, contentKey: "glance-kpis" },
      { id: "bottom-drawer", kind: "qa", zone: "Z2", rect: { x: 0, y: 79, w: 100, h: 21 }, rectNarrow: { x: 0, y: 80, w: 100, h: 20 }, title: "RELATED", binding: "theta.text.related", modality: "TEXT", focalWeight: 0.3, contentKey: "related-qs" },
    ],
  },
  {
    code: "FW-030",
    name: "Ticket Triage",
    tagline: "Urgent case resolution console",
    description:
      "High-urgency triage: priority ticket matrix, entitlement history, policy cross-reference and a gated refund action. The enterprise workhorse.",
    wire: "AG-UI",
    modality: ["TEXT", "MOTION"],
    cardinality: [4, 9],
    stabilityZone: true,
    frame: "bordered",
    choreography:
      "Urgent rows flash amber at 1.2s cycles; the refund action elevates to Z3 only after entitlement checks pass; panel anchors persist across morphs for operator memory.",
    affinity: {
      lambda: 1.24,
      a: { informational: 0.4, exploratory: 0.2, comparison: 0.4, transactional: 0.85, monitoring: 0.7 },
      b: { scalar: 0.6, list: 0.85, table: 0.85, series: 0.35, tree: 0.3, media: 0.1 },
      g: { narrowViewport: 0.4, touchInput: 0.4, lowDensity: 0.3, reducedMotion: 0.4, voice: 0.3 },
      bias: 0.07,
    },
    panels: [
      { id: "main-stage", kind: "table", zone: "Z1", rect: { x: 0, y: 0, w: 60, h: 58 }, rectNarrow: { x: 0, y: 0, w: 100, h: 30 }, title: "PRIORITY QUEUE", binding: "theta.table.tickets", modality: "TEXT", focalWeight: 0.85, contentKey: "tickets-table" },
      { id: "kpi-strip", kind: "kpi", zone: "Z1", rect: { x: 62, y: 0, w: 38, h: 34 }, rectNarrow: { x: 0, y: 32, w: 100, h: 16 }, title: "TRIAGE LOAD", binding: "theta.kpi.triage", modality: "TEXT", focalWeight: 0.6, contentKey: "triage-kpis" },
      { id: "side-rail", kind: "rail", zone: "Z2", rect: { x: 62, y: 36, w: 38, h: 22 }, rectNarrow: { x: 0, y: 50, w: 100, h: 16 }, title: "ENTITLEMENT", binding: "theta.list.entitlement", modality: "TEXT", focalWeight: 0.5, contentKey: "entitlement-rail" },
      { id: "action-card", kind: "action", zone: "Z3", rect: { x: 0, y: 60, w: 34, h: 40 }, rectNarrow: { x: 0, y: 67, w: 100, h: 16 }, title: "GATED REFUND", binding: "theta.action.refund", modality: "TEXT", focalWeight: 0.95, locked: true, contentKey: "refund-action" },
      { id: "bottom-drawer", kind: "table", zone: "Z2", rect: { x: 36, y: 60, w: 64, h: 40 }, rectNarrow: { x: 0, y: 84, w: 100, h: 16 }, title: "POLICY CROSS-REFERENCE", binding: "theta.table.policy", modality: "TEXT", focalWeight: 0.35, contentKey: "policy-table" },
    ],
  },
  {
    code: "FW-033",
    name: "Voice Readout",
    tagline: "Ambient voice-first surface",
    description:
      "Voice/ambient intent: large-type readout with a persistent non-occluding audio dock and voice-trigger actions. Reduced chrome, maximal legibility.",
    wire: "MCP",
    modality: ["TEXT", "AUDIO"],
    cardinality: [1, 4],
    stabilityZone: false,
    frame: "glass",
    choreography:
      "Readout type steps up with anti-jitter baseline lock; the waveform dock holds bottom-sticky at Z2 with verified backdrop contrast; voice triggers pulse at 1.4s.",
    affinity: {
      lambda: 1.14,
      a: { informational: 0.8, exploratory: 0.3, comparison: 0.15, transactional: 0.3, monitoring: 0.6 },
      b: { scalar: 0.7, list: 0.3, table: 0.1, series: 0.5, tree: 0.1, media: 0.4 },
      g: { narrowViewport: 0.8, touchInput: 0.5, lowDensity: 0.85, reducedMotion: 0.8, voice: 0.98 },
      bias: 0.04,
    },
    panels: [
      { id: "main-stage", kind: "readout", zone: "Z1", rect: { x: 0, y: 0, w: 100, h: 56 }, rectNarrow: { x: 0, y: 0, w: 100, h: 44 }, title: "READOUT", binding: "theta.text.readout", modality: "TEXT", focalWeight: 0.9, contentKey: "voice-readout" },
      { id: "bottom-drawer", kind: "waveform", zone: "Z2", rect: { x: 0, y: 58, w: 100, h: 20 }, rectNarrow: { x: 0, y: 46, w: 100, h: 18 }, title: "AUDIO DOCK", binding: "theta.audio.dock", modality: "AUDIO", focalWeight: 0.5, contentKey: "waveform-dock" },
      { id: "action-card", kind: "action", zone: "Z3", rect: { x: 0, y: 80, w: 44, h: 20 }, rectNarrow: { x: 0, y: 65, w: 100, h: 15 }, title: "VOICE TRIGGERS", binding: "theta.action.voice", modality: "TEXT", focalWeight: 0.7, contentKey: "voice-actions" },
      { id: "kpi-strip", kind: "kpi", zone: "Z1", rect: { x: 46, y: 80, w: 54, h: 20 }, rectNarrow: { x: 0, y: 81, w: 100, h: 19 }, title: "STATUS", binding: "theta.kpi.ambient", modality: "TEXT", focalWeight: 0.35, contentKey: "ambient-kpis" },
    ],
  },
];
