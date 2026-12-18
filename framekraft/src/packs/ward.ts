/**
 * Framekraft domain pack — Hospital Ward Rounds (Phase 6 proof).
 *
 * A SECOND domain, authored to prove the kernel is domain-agnostic: four
 * archetypes for a clinical ward — rounds board, patient summary, medication
 * administration, discharge planning. Written in an afternoon, validated by
 * the same lintPresets gate, scored by the same integer kernel, sealed by the
 * same envelope. Zero changes to core/ — that is the exit test.
 */

import type { PresetDefinition } from "../core/types";

export const WARD_PRESETS: PresetDefinition[] = [
  {
    code: "FW-201",
    name: "Ward Rounds Board",
    tagline: "Census, vitals watch and escalation",
    description: "Clinical rounds archetype — TEXT-primary, escalation locked.",
    wire: "AG-UI",
    modality: ["TEXT", "MOTION"],
    cardinality: [4, 7],
    stabilityZone: true,
    frame: "bordered",
    choreography: "cut 120ms",
    affinity: {
      lambda: 1.15,
      a: { informational: 0.7, exploratory: 0.3, comparison: 0.2, transactional: 0.2, monitoring: 0.9 },
      b: { scalar: 0.6, list: 0.9, table: 0.8, series: 0.7, tree: 0.1, media: 0 },
      g: { narrowViewport: 0.2, touchInput: 0.3, lowDensity: 0.1, reducedMotion: 0.2, voice: 0 },
      bias: 0.04,
    },
    requires: { list: 0.3 },
    panels: [
      { id: "kpi-strip", kind: "kpi", zone: "Z1", rect: { x: 0, y: 0, w: 100, h: 12 }, rectNarrow: { x: 0, y: 0, w: 100, h: 12 }, title: "WARD CENSUS", binding: "ward.kpi.census", modality: "TEXT", focalWeight: 0.5, contentKey: "census-kpis" },
      { id: "main-stage", kind: "table", zone: "Z1", rect: { x: 0, y: 14, w: 62, h: 58 }, rectNarrow: { x: 0, y: 14, w: 100, h: 34 }, title: "PATIENTS", binding: "ward.table.patients", modality: "TEXT", focalWeight: 0.85, contentKey: "patient-table" },
      { id: "side-rail", kind: "rail", zone: "Z2", rect: { x: 64, y: 14, w: 36, h: 36 }, rectNarrow: { x: 0, y: 50, w: 100, h: 18 }, title: "WATCH LIST", binding: "ward.list.watch", modality: "TEXT", focalWeight: 0.6, contentKey: "watch-rail" },
      { id: "bottom-drawer", kind: "chart", zone: "Z2", rect: { x: 0, y: 74, w: 62, h: 26 }, rectNarrow: { x: 0, y: 70, w: 100, h: 16 }, title: "VITALS TREND", binding: "ward.series.vitals", modality: "MOTION", focalWeight: 0.35, contentKey: "vitals-chart" },
      { id: "action-card", kind: "action", zone: "Z3", rect: { x: 64, y: 52, w: 36, h: 48 }, rectNarrow: { x: 0, y: 88, w: 100, h: 12 }, title: "ESCALATE", binding: "ward.action.escalate", modality: "TEXT", focalWeight: 0.9, locked: true, contentKey: "escalate-action" },
    ],
  },
  {
    code: "FW-202",
    name: "Patient Summary",
    tagline: "One patient, everything relevant",
    description: "Clinical summary archetype — narrative + results.",
    wire: "A2UI",
    modality: ["TEXT"],
    cardinality: [3, 6],
    stabilityZone: true,
    frame: "bordered",
    choreography: "cut 100ms",
    affinity: {
      lambda: 1.2,
      a: { informational: 0.9, exploratory: 0.4, comparison: 0.1, transactional: 0.2, monitoring: 0.3 },
      b: { scalar: 0.7, list: 0.6, table: 0.4, series: 0.4, tree: 0.2, media: 0 },
      g: { narrowViewport: 0.2, touchInput: 0.1, lowDensity: 0.2, reducedMotion: 0.3, voice: 0.1 },
      bias: 0.05,
    },
    requires: { scalar: 0.2 },
    panels: [
      { id: "main-stage", kind: "qa", zone: "Z1", rect: { x: 0, y: 0, w: 62, h: 58 }, rectNarrow: { x: 0, y: 0, w: 100, h: 34 }, title: "ASSESSMENT", binding: "ward.text.assessment", modality: "TEXT", focalWeight: 0.9, contentKey: "assessment" },
      { id: "kpi-strip", kind: "kpi", zone: "Z1", rect: { x: 64, y: 0, w: 36, h: 28 }, rectNarrow: { x: 0, y: 36, w: 100, h: 12 }, title: "OBSERVATIONS", binding: "ward.kpi.obs", modality: "TEXT", focalWeight: 0.5, contentKey: "obs-kpis" },
      { id: "side-rail", kind: "rail", zone: "Z2", rect: { x: 64, y: 30, w: 36, h: 28 }, rectNarrow: { x: 0, y: 50, w: 100, h: 16 }, title: "RESULTS", binding: "ward.list.results", modality: "TEXT", focalWeight: 0.55, contentKey: "results-rail" },
      { id: "bottom-drawer", kind: "table", zone: "Z2", rect: { x: 0, y: 60, w: 62, h: 40 }, rectNarrow: { x: 0, y: 68, w: 100, h: 18 }, title: "MEDICATIONS", binding: "ward.table.meds", modality: "TEXT", focalWeight: 0.4, contentKey: "meds-table" },
      { id: "action-card", kind: "action", zone: "Z3", rect: { x: 64, y: 60, w: 36, h: 40 }, rectNarrow: { x: 0, y: 88, w: 100, h: 12 }, title: "ORDER", binding: "ward.action.order", modality: "TEXT", focalWeight: 0.8, locked: true, contentKey: "order-action" },
    ],
  },
  {
    code: "FW-203",
    name: "Medication Administration",
    tagline: "Due meds with the five-rights check",
    description: "Clinical workflow archetype — verification gated.",
    wire: "MCP",
    modality: ["TEXT"],
    cardinality: [3, 6],
    stabilityZone: true,
    frame: "bordered",
    choreography: "cut 100ms",
    affinity: {
      lambda: 1.25,
      a: { informational: 0.2, exploratory: 0.05, comparison: 0.1, transactional: 0.95, monitoring: 0.5 },
      b: { scalar: 0.6, list: 0.8, table: 0.6, series: 0.1, tree: 0.4, media: 0 },
      g: { narrowViewport: 0.1, touchInput: 0.4, lowDensity: 0.1, reducedMotion: 0.3, voice: 0.1 },
      bias: 0.06,
    },
    requires: { list: 0.3 },
    panels: [
      { id: "main-stage", kind: "steps", zone: "Z1", rect: { x: 0, y: 0, w: 62, h: 64 }, rectNarrow: { x: 0, y: 0, w: 100, h: 40 }, title: "ADMINISTRATION", binding: "ward.steps.meds", modality: "TEXT", focalWeight: 0.9, contentKey: "meds-steps" },
      { id: "side-rail", kind: "rail", zone: "Z2", rect: { x: 64, y: 0, w: 36, h: 42 }, rectNarrow: { x: 0, y: 42, w: 100, h: 18 }, title: "DUE NEXT", binding: "ward.list.due", modality: "TEXT", focalWeight: 0.55, contentKey: "due-rail" },
      { id: "kpi-strip", kind: "kpi", zone: "Z1", rect: { x: 64, y: 44, w: 36, h: 20 }, rectNarrow: { x: 0, y: 62, w: 100, h: 12 }, title: "ADMIN RATE", binding: "ward.kpi.admin", modality: "TEXT", focalWeight: 0.4, contentKey: "admin-kpis" },
      { id: "action-card", kind: "action", zone: "Z3", rect: { x: 64, y: 66, w: 36, h: 34 }, rectNarrow: { x: 0, y: 76, w: 100, h: 12 }, title: "CONFIRM", binding: "ward.action.confirm", modality: "TEXT", focalWeight: 0.95, locked: true, contentKey: "confirm-action" },
      { id: "bottom-drawer", kind: "table", zone: "Z2", rect: { x: 0, y: 66, w: 62, h: 34 }, rectNarrow: { x: 0, y: 90, w: 100, h: 10 }, title: "MAR", binding: "ward.table.mar", modality: "TEXT", focalWeight: 0.3, contentKey: "mar-table" },
    ],
  },
  {
    code: "FW-204",
    name: "Discharge Planning",
    tagline: "Criteria, tasks and follow-up",
    description: "Clinical planning archetype — checklist + follow-up.",
    wire: "A2UI",
    modality: ["TEXT"],
    cardinality: [3, 6],
    stabilityZone: true,
    frame: "bordered",
    choreography: "cut 120ms",
    affinity: {
      lambda: 1.15,
      a: { informational: 0.5, exploratory: 0.3, comparison: 0.2, transactional: 0.7, monitoring: 0.2 },
      b: { scalar: 0.4, list: 0.8, table: 0.3, series: 0.1, tree: 0.8, media: 0 },
      g: { narrowViewport: 0.1, touchInput: 0.1, lowDensity: 0.2, reducedMotion: 0.3, voice: 0.1 },
      bias: 0.05,
    },
    requires: { tree: 0.3 },
    panels: [
      { id: "main-stage", kind: "steps", zone: "Z1", rect: { x: 0, y: 0, w: 62, h: 62 }, rectNarrow: { x: 0, y: 0, w: 100, h: 38 }, title: "DISCHARGE CRITERIA", binding: "ward.steps.discharge", modality: "TEXT", focalWeight: 0.85, contentKey: "discharge-steps" },
      { id: "side-rail", kind: "rail", zone: "Z2", rect: { x: 64, y: 0, w: 36, h: 40 }, rectNarrow: { x: 0, y: 40, w: 100, h: 18 }, title: "FOLLOW-UP", binding: "ward.list.followup", modality: "TEXT", focalWeight: 0.5, contentKey: "followup-rail" },
      { id: "kpi-strip", kind: "kpi", zone: "Z1", rect: { x: 64, y: 42, w: 36, h: 20 }, rectNarrow: { x: 0, y: 60, w: 100, h: 12 }, title: "READINESS", binding: "ward.kpi.readiness", modality: "TEXT", focalWeight: 0.45, contentKey: "readiness-kpis" },
      { id: "action-card", kind: "action", zone: "Z3", rect: { x: 64, y: 64, w: 36, h: 36 }, rectNarrow: { x: 0, y: 74, w: 100, h: 12 }, title: "DISCHARGE", binding: "ward.action.discharge", modality: "TEXT", focalWeight: 0.9, locked: true, contentKey: "discharge-action" },
      { id: "bottom-drawer", kind: "qa", zone: "Z2", rect: { x: 0, y: 64, w: 62, h: 36 }, rectNarrow: { x: 0, y: 88, w: 100, h: 12 }, title: "PATIENT INSTRUCTIONS", binding: "ward.text.instructions", modality: "TEXT", focalWeight: 0.3, contentKey: "instructions" },
    ],
  },
];

export const WARD_PACK_VERSION = "1.0.0";
