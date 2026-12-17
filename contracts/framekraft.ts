/**
 * Framekraft — shared contracts.
 *
 * Types and axis definitions that cross the frontend/backend boundary (tRPC).
 * Both the Director (api/lib/director.ts) and the React stage consume these,
 * so a change here is type-checked end to end by `npm run check`.
 *
 * Expansion guide:
 *  - Add a new scoring axis -> extend INTENT_AXES / DATA_AXES / CONTEXT_AXES,
 *    then give every preset in api/lib/presets.ts an affinity weight for it
 *    (a missing key scores 0 and silently shifts rankings — update the seed).
 *  - Add a panel kind -> extend PanelSpec.kind and implement its renderer in
 *    src/components/playground/PanelView.tsx.
 */

// Framekraft shared contracts — types that cross the frontend/backend boundary.

export const INTENT_AXES = [
  "informational",
  "exploratory",
  "comparison",
  "transactional",
  "monitoring",
] as const;
export const DATA_AXES = [
  "scalar",
  "list",
  "table",
  "series",
  "tree",
  "media",
] as const;
export const CONTEXT_AXES = [
  "narrowViewport",
  "touchInput",
  "lowDensity",
  "reducedMotion",
  "voice",
] as const;

export type IntentVector = Record<(typeof INTENT_AXES)[number], number>;
export type DataVector = Record<(typeof DATA_AXES)[number], number>;
export type ContextVector = Record<(typeof CONTEXT_AXES)[number], number>;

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

export interface PanelRect {
  x: number; // % of stage width
  y: number; // % of stage height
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
  /** CP rank-1 factor vectors: s_k = λ (a·u)(b·d)(g·c) + bias */
  affinity: {
    lambda: number;
    a: Record<(typeof INTENT_AXES)[number], number>;
    b: Record<(typeof DATA_AXES)[number], number>;
    g: Record<(typeof CONTEXT_AXES)[number], number>;
    bias: number;
  };
  /** Hard schema-compatibility requirements over the data vector. */
  requires?: Partial<Record<(typeof DATA_AXES)[number], number>>;
  /** Minimum stage width in px; masked on narrow viewports. */
  minStageWidth?: number;
  /** Prop Engine override applied by the Onboarding Studio. */
  paletteOverride?: PaletteDefinition;
  panels: PanelSpec[];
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

export interface ScoreBreakdown {
  presetId: string;
  code: string;
  name: string;
  s: number;
  p: number;
  masked: boolean;
  maskReason?: string;
  affinityDot: number;
}

export interface StageTiming {
  stage: string;
  label: string;
  us: number;
  budgetUs: number;
}

export interface DirectorResult {
  sessionId: number;
  version: number;
  selectedPresetId: string;
  selected: PresetDefinition | null;
  scores: ScoreBreakdown[];
  timings: StageTiming[];
  totalUs: number;
  watermark: { w0: boolean; w1: boolean };
  maskEliminated: number;
  auditHash: string;
  directive?: { kind: "DIRECTOR_ROLLBACK" | "DIRECTOR_REROUTE"; detail: string };
}

export interface TelemetryEvent {
  id: number;
  sessionId: number;
  type: string;
  payload: unknown;
  createdAt: Date;
}

export interface AuditRecord {
  id: number;
  sessionId: number;
  envelopeHash: string;
  envelope: Record<string, unknown>;
  createdAt: Date;
}

export interface PlaygroundSession {
  id: number;
  name: string;
  canvasVersion: number;
  currentPresetId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaletteRecord {
  id: number;
  name: string;
  definition: PaletteDefinition;
  contrast: {
    pairs: { fg: string; bg: string; ratio: number; aa: boolean; aaa: boolean }[];
  };
  builtin: boolean;
  createdAt: Date;
}
