/**
 * framekraft — public API barrel.
 *
 * Kernel exports are pure and isomorphic (browser / Node / edge). Runtime
 * exports touch the DOM and only run in a browser — guard with
 * `typeof document !== "undefined"` in modules that must also import under
 * Node, as the CLI's prerender does.
 */

// --- kernel (pure) ---
export * from "./core/axes";
export { BUILTIN_PRESETS, DEFAULT_PALETTE } from "./core/catalog";
export { defaultDirectorInput, runDirector } from "./core/director";
export type { RunOptions } from "./core/director";
export {
  canonicalStringify,
  catalogHash,
  projectGeometry,
  sealEnvelope,
  verifyEnvelope,
  verifyEnvelopeFull,
} from "./core/envelope";
export { appendEnvelope, verifyChain } from "./core/chain";
export type { ChainVerification } from "./core/chain";
export { INTENT_CHIPS, clamp01, routeIntentText } from "./core/intent";
export { planMorph } from "./core/morph";
export { collapseTracks, entryTracks, sampleTrack, trackDone } from "./core/motion";
export type { MotionState } from "./core/motion";
export { createForm, isFormHandle } from "./runtime/form";
export type { FormHandle, FormOptions, FieldErrors } from "./runtime/form";
export { createRouter, matchRoute, normalize } from "./runtime/router";
export type { Route, RouterHandle, RouterOptions } from "./runtime/router";
export { playTracks } from "./runtime/motion";
export type { MotionOptions } from "./runtime/motion";
export { maskPreset, scorePresets, selectPreset } from "./core/score";
export { solveLayout } from "./core/solve";
export { lintPresets } from "./core/lint";
export type { LintOptions, LintRule, LintViolation } from "./core/lint";
export { Q, q, quantizeVector, scoreTerms } from "./core/attribution";
export type { QuantizedAffinity, ScoreTerms } from "./core/attribution";
export type * from "./core/types";

// --- data engine ---
export { deriveTopology, staticSource } from "./data/source";
export type { DataDescriptor, DataResult, DataSource } from "./data/source";

// --- prop registry ---
export { PROP_MIN_FLOOR, PropRegistry, propMinimums } from "./registry/prop";
export type { PropDecl, PropSchema, RegistryViolation } from "./registry/prop";
export { BUILTIN_PROPS, builtinPropRegistry } from "./registry/builtin";
export { BUILTIN_RENDERERS } from "./registry/renderers";

// --- vdom / authoring ---
export {
  Fragment,
  escapeHtml,
  escapeScript,
  h,
  hydrate,
  patch,
  reconcile,
  render,
  renderInto,
  renderToString,
} from "./runtime/vdom";
export type { HydrateResult, VChild, VNode } from "./runtime/vdom";

// --- runtime (browser) ---
export { defineStage, mountStage } from "./runtime/stage";
export type {
  DefineStageOptions,
  PanelCtx,
  PanelRenderer,
  StageDebug,
  StageDefinition,
  StageHandle,
} from "./runtime/stage";
export {
  batch,
  createEffect,
  createMemo,
  createRoot,
  createSignal,
  flushSync,
  onCleanup,
  untrack,
} from "./runtime/signal";
export type { EffectHandle, RootHandle, SignalReader, SignalWriter } from "./runtime/signal";
export { applyPalette } from "./runtime/theme";

/** framekraft.config.ts authoring helper (typed identity). */
export interface FramekraftConfig {
  title?: string;
  stages: string[];
  styles?: string;
  outDir?: string;
  port?: number;
}
export function defineConfig(config: FramekraftConfig): FramekraftConfig {
  return config;
}

export { FRAMEKRAFT_VERSION } from "./core/version";
