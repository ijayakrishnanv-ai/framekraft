/**
 * framekraft — public API barrel.
 *
 * User apps import from "framekraft" only. Core (kernel) exports are pure and
 * isomorphic (browser / Node / edge); runtime exports touch the DOM and only
 * run in a browser (guard with `typeof document !== "undefined"` in modules
 * that must also import under Node, as the CLI's prerender does).
 */

// --- kernel (pure) ---
export * from "./core/axes";
export { BUILTIN_PRESETS, DEFAULT_PALETTE } from "./core/catalog";
export { defaultDirectorInput, runDirector, stageTimings } from "./core/director";
export type { RunOptions } from "./core/director";
export { canonicalStringify, makeEnvelope, sealEnvelopeHash, verifyEnvelope } from "./core/envelope";
export { INTENT_CHIPS, clamp01, routeIntentText } from "./core/intent";
export { planMorph } from "./core/morph";
export { maskPreset, scorePresets, selectPreset } from "./core/score";
export { solveLayout } from "./core/solve";
export { lintPresets } from "./core/lint";
export type { LintOptions, LintRule, LintViolation } from "./core/lint";
export type * from "./core/types";

// --- vdom / authoring ---
export { Fragment, h, render, renderInto } from "./runtime/vdom";
export type { VChild, VNode } from "./runtime/vdom";

// --- runtime (browser) ---
export { defineStage, mountStage } from "./runtime/stage";
export type {
  DefineStageOptions,
  PanelCtx,
  PanelRenderer,
  StageDefinition,
  StageHandle,
} from "./runtime/stage";
export {
  batch,
  createEffect,
  createMemo,
  createRoot,
  createSignal,
  effect,
  onCleanup,
  signal,
  untrack,
} from "./runtime/signal";
export type { EffectHandle, RootHandle, Signal, SignalReader, SignalWriter } from "./runtime/signal";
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

export const FRAMEKRAFT_VERSION = "0.1.0";
