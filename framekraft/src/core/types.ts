/**
 * Framekraft core — contract types.
 *
 * Mirrors contracts/framekraft.ts in the reference app, minus server-only
 * records (sessions, telemetry rows). Everything here is plain JSON-safe data:
 * the DirectorInput is self-contained (it embeds the catalog) so a sealed
 * envelope can be replayed offline by `framekraft audit --replay`.
 *
 * Expansion:
 *  - new scoring axis  -> extend axes.ts tuples (see its header)
 *  - new panel kind    -> extend PanelKind, ship a renderer in your app
 *  - new wire protocol -> extend WireFlavor, emit in wire.ts
 */

import type {
  ContextVector,
  DataVector,
  IntentVector,
} from "./axes";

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
export interface PanelRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PanelSpec {
  id: string;
  kind: PanelKind;
  zone: DepthStratum;
  rect: PanelRect;
  rectNarrow?: PanelRect;
  title: string;
  binding: string;
  modality: Modality;
  focalWeight: number;
  locked?: boolean;
  contentKey: string;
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
  /** CP rank-1 factors: s_k = λ (a·u)(b·d)(g·c) + bias */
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

export interface ScoreBreakdown {
  code: string;
  name: string;
  s: number;
  p: number;
  masked: boolean;
  maskReason?: string;
  affinityDot: number;
}

export interface StageGeometry {
  width: number;
  height: number;
}

export interface SessionState {
  blacklist: string[];
  forcePresetId?: string | null;
  canvasVersion: number;
}

/** Everything the Director needs for one deterministic run. */
export interface DirectorInput {
  u: IntentVector;
  d: DataVector;
  c: ContextVector;
  temperature: number;
  stage: StageGeometry;
  session: SessionState;
  catalog: PresetDefinition[];
}

/** A panel with its solved rect (percent units). */
export interface LayoutPanel extends PanelSpec {
  rect: PanelRect;
}

export interface MorphDelta {
  id: string;
  from: PanelRect;
  to: PanelRect;
}

export interface MorphPlan {
  deltas: MorphDelta[];
  entered: string[];
  exited: string[];
}

export interface WireOp {
  op: "upsert" | "remove";
  panelId: string;
  kind?: PanelKind;
  rect?: PanelRect;
  zone?: DepthStratum;
}

export interface WireDeltas {
  wire: "AG-UI" | "A2UI" | "MCP";
  watermark: { w0: boolean; w1: boolean };
  ops: WireOp[];
}

export interface StageTiming {
  stage: string;
  label: string;
  us: number;
  budgetUs: number;
}

export interface DirectorOutput {
  scores: ScoreBreakdown[];
  selectedId: string | null;
  selected: PresetDefinition | null;
  layout: LayoutPanel[];
  overlaps: number;
  cls: number;
  morph: MorphPlan;
  wire: WireDeltas;
  timings: StageTiming[];
  totalUs: number;
  /** SHA-256 over the canonical {v, input, output-core} — see envelope.ts. */
  envelopeHash: string;
}

export interface Envelope {
  v: 1;
  input: DirectorInput;
  output: DirectorOutput;
  envelopeHash: string;
}
