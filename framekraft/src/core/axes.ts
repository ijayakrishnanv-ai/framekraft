/**
 * Framekraft core — scoring axes (canonical contract).
 *
 * These tuples are the frozen compatibility contract between the TS reference
 * kernel and the planned Rust kernel (framekraft-core): axis ORDER defines the
 * flat-array layout that crosses the WASM/napi boundary, so appending an axis
 * is a semver-minor change, reordering is breaking. See FRAMEWORK.md.
 *
 * Testing: golden-vector tests hash envelopes produced from fixed vectors;
 * any axis change shifts those hashes and must be accompanied by a version
 * bump of the golden corpus.
 */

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

export type IntentAxis = (typeof INTENT_AXES)[number];
export type DataAxis = (typeof DATA_AXES)[number];
export type ContextAxis = (typeof CONTEXT_AXES)[number];

export type IntentVector = Record<IntentAxis, number>;
export type DataVector = Record<DataAxis, number>;
export type ContextVector = Record<ContextAxis, number>;

export function zeroIntent(): IntentVector {
  return { informational: 0, exploratory: 0, comparison: 0, transactional: 0, monitoring: 0 };
}
export function zeroData(): DataVector {
  return { scalar: 0, list: 0, table: 0, series: 0, tree: 0, media: 0 };
}
export function zeroContext(): ContextVector {
  return { narrowViewport: 0, touchInput: 0, lowDensity: 0, reducedMotion: 0, voice: 0 };
}

/** Axis-set version — bump on any axis add/reorder; sealed into envelopes. */
export const AXES_VERSION = 3;
