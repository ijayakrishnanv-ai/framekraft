/**
 * Framekraft core — contract types (v0.3).
 *
 * The six-layer constitution in one file's worth of shapes:
 *   - Box, not Rect: a solved panel rect on a percent grid. PanelRect survives
 *     as a deprecated alias so old catalogs still type-check during migration.
 *   - Decision: everything the kernel decided, dimension-agnostic — geometry
 *     is NOT in it. Same decision at 390px and 1440px = one hash, two layouts.
 *   - Envelope v2: sealed decision + chained hash + versions (kernel/catalog/
 *     axes), geometry as an unsealed projection verified by recomputation.
 *   - SolveResult: the solver NEVER returns an overlapping layout — it either
 *     repairs deterministically or reports structured violations.
 *   - MaskOverride: who forced/blacklisted what, and why (Auditor rollback).
 *
 * Everything here is plain JSON-safe data: the Decision is self-contained
 * (it embeds the catalog) so a sealed envelope can be replayed offline by
 * `framekraft audit --replay` and by the standalone verifier script.
 */

import type { ContextVector, DataVector, IntentVector } from "./axes";

export type { ContextVector, DataVector, IntentVector } from "./axes";

export type Modality = "TEXT" | "VIDEO" | "AUDIO" | "MOTION";
export type DepthStratum = "Z0" | "Z1" | "Z2" | "Z3" | "Z4";

export type PanelKind =
  | "kpi"
  | "media"
  | "table"
  | "steps"
  | "chart"
  | "qa"
  | "action"
  | "rail"
  | "carousel"
  | "waveform"
  | "readout";

/** Rect in percent of stage width/height (0..100). */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** @deprecated Use Box. Kept so pre-v0.3 catalogs type-check during migration. */
export type PanelRect = Box;

export interface Track {
  panelId: string;
  /** Stagger offset before the track starts. Sealed, so replay is identical. */
  delayMs?: number;
  /** Keyframe times are normalized offsets in [0,1] of the track duration. */
  keyframes: { t: number; x?: number; y?: number; scale?: number; opacity?: number }[];
  durationMs: number;
  amplitude: number;
}

export interface PanelSpec {
  id: string;
  kind: PanelKind;
  zone: DepthStratum;
  /** Base rect (percent of stage). Solver may repair this within the panel's container. */
  rect: Box;
  rectNarrow?: Box;
  title: string;
  binding: string;
  modality: Modality;
  focalWeight: number;
  locked?: boolean;
  contentKey: string;
  /** Minimum size the solver must respect (percent units). */
  minSize?: { w: number; h: number };
}

export interface PaletteDefinition {
  name: string;
  background: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  verified: string;
  warning: string;
  critical: string;
}

export interface PresetDefinition {
  code: string;
  name: string;
  tagline: string;
  description: string;
  wire: "AG-UI" | "A2UI" | "MCP";
  modality: Modality[];
  cardinality: [number, number];
  stabilityZone: boolean;
  frame: "elevated" | "bordered" | "glass" | "frameless";
  choreography: string;
  /** CP rank-1 factors: s_k = λ (a·u)(b·d)(g·c) + bias (float affinity; the kernel quantizes) */
  affinity: {
    lambda: number;
    a: IntentVector;
    b: DataVector;
    g: ContextVector;
    bias: number;
  };
  requires?: Partial<Record<keyof DataVector, number>>;
  minStageWidth?: number;
  paletteOverride?: PaletteDefinition;
  panels: PanelSpec[];
}

/** Per-axis contribution to one preset's integer score (Auditor: WHY it won).
 * Each field maps axis name → quantized product aᵢ·uᵢ (etc.), so the per-axis
 * sum reconstructs the composite term exactly. */
export interface Attribution {
  intent: Record<string, number>;
  data: Record<string, number>;
  context: Record<string, number>;
  /** Quantized composite terms, exactly as the integer path computed them. */
  gateQ: number;
  lambdaQ: number;
  biasQ: number;
  totalQ: number;
}

export interface ScoreBreakdown {
  code: string;
  name: string;
  /** Integer score on the Q=10⁴ lattice — this, not p, is sealed. */
  s: number;
  /** Display-only probability; NEVER sealed (Math.exp must not cross engines). */
  p: number;
  masked: boolean;
  maskReason?: string;
  /** True when a session override (force/blacklist) touched this row. */
  overridden?: boolean;
  attribution?: Attribution;
}

export interface MaskOverride {
  presetId: string;
  action: "force" | "blacklist";
  by: "operator" | "auditor";
  reason: string;
}

export interface SessionState {
  blacklist: string[];
  forcePresetId?: string | null;
  canvasVersion: number;
}

/** Everything the Director needs for one deterministic run. NO geometry —
 * the stage size is a client property, projected after the decision seals. */
export interface DirectorInput {
  u: IntentVector;
  d: DataVector;
  c: ContextVector;
  temperature: number;
  session: SessionState;
  catalog: PresetDefinition[];
}

/** A panel with its solved box (percent units). */
export interface LayoutPanel extends PanelSpec {
  rect: Box;
}

export interface MorphDelta {
  id: string;
  from: Box;
  to: Box;
}

export interface MorphPlan {
  deltas: MorphDelta[];
  entered: string[];
  exited: string[];
  /** Choreography plan: per-panel motion tracks the runtime samples. */
  tracks: Track[];
}

export interface WireOp {
  op: "upsert" | "remove";
  panelId: string;
  kind?: PanelKind;
  rect?: Box;
  zone?: DepthStratum;
}

export interface WireDeltas {
  wire: "AG-UI" | "A2UI" | "MCP";
  watermark: { w0: boolean; w1: boolean };
  ops: WireOp[];
}

/** Advisory timings. Honesty contract: either measured, or labelled
 * "modelled" in the readout — never a constant presented as telemetry. */
export interface StageTiming {
  stage: string;
  label: string;
  us: number;
  budgetUs: number;
  source: "measured" | "modelled";
}

/** The sealed unit of governance: WHAT was decided, not where it renders. */
export interface Decision {
  u: IntentVector;
  d: DataVector;
  c: ContextVector;
  temperature: number;
  session: SessionState;
  catalog: PresetDefinition[];
  scores: ScoreBreakdown[];
  selectedId: string | null;
  /** Declarative panel list of the selected preset (geometry NOT included —
   * it is a projection of (selected preset, container, context)). */
  panels: PanelSpec[];
  attribution: Record<string, Attribution>;
  overrides: MaskOverride[];
}

/** A SolveResult is a union: the solver never hands back an overlapping
 * layout. Either ok (with any deterministic repairs it applied) or a
 * structured violation list a caller can escalate. */
export interface SolveRepair {
  panelId: string;
  from: Box;
  to: Box;
  passes: number;
  reason: string;
}

export interface SolveViolation {
  rule: "overlap" | "out-of-bounds" | "min-size" | "min-stage-width";
  panelId: string;
  detail: string;
}

/** A panel the solver refused to place: the container cannot give it the
 * intrinsic size its prop needs. Recorded, never silent. */
export interface SolveDrop {
  panelId: string;
  kind: string;
  reason: string;
  requiredPx: { w: number; h: number };
  gotPx: { w: number; h: number };
}

export type SolveResult =
  | { ok: true; panels: LayoutPanel[]; repairs: SolveRepair[]; dropped: SolveDrop[] }
  | { ok: false; violations: SolveViolation[] };

/** Client-side projection of a sealed decision. NOT sealed — verified by
 * recomputation against the sealed decision (envelope.ts). */
export interface GeometryProjection {
  stage: { width: number; height: number };
  boxes: { id: string; box: Box }[];
  /** Panels this container could not accommodate, with the reason. */
  dropped?: SolveDrop[];
}

export interface DirectorOutput {
  decision: Decision;
  geometry: GeometryProjection;
  repairs: SolveRepair[];
  morph: MorphPlan;
  wire: WireDeltas;
  timings: StageTiming[];
  totalUs: number;
  /** SHA-256 of the sealed v2 envelope — see envelope.ts. */
  envelopeHash: string;
}

/** The envelope, version 2. seal = { v, kernel, catalog, axes, decision,
 * prevHash }; geometry and timings ride along unsealed. */
export interface Envelope {
  v: 2;
  kernel: string;
  /** Content hash of the catalog actually scored (first 16 hex of SHA-256). */
  catalog: string;
  /** Axes schema version (axes.ts is the frozen compatibility contract). */
  axes: number;
  decision: Decision;
  prevHash: string | null;
  /** Unsealed: recomputed per client, verified by recomputation. */
  geometry?: GeometryProjection;
  /** Unsealed build metadata: panel id → content hash (integrity manifest). */
  content?: Record<string, string>;
  /**
   * Unsealed: the records the prerender rendered with. The client seeds its
   * data from this so the first hydration produces the same vnodes as the
   * server. Without it every source-driven stage hydrates into a mismatch,
   * because the client starts with no records at all.
   */
  seed?: { records: Record<string, unknown> };
  hash: string;
}
