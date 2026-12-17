/**
 * Framekraft CLI — golden-vector corpus and verification.
 *
 * The corpus is the determinism contract made executable: a set of fixed
 * Director inputs with their expected envelope hashes, generated from a
 * tagged kernel version and checked by `framekraft verify` in CI. Any kernel
 * or catalog change that moves a hash is a breaking change and must come
 * with a regenerated, re-tagged corpus.
 *
 *   framekraft golden --update   regenerate testdata/golden-vectors.json
 *   framekraft verify            replay the corpus, fail on any drift
 *
 * Docstrings elsewhere in this repo refer to this corpus — it is real, and
 * `verify` is what keeps it honest (docs/end-to-end-framework-plan.md §11).
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { zeroContext, zeroData, zeroIntent } from "../core/axes";
import { BUILTIN_PRESETS } from "../core/catalog";
import { runDirector } from "../core/director";
import type { DirectorInput } from "../core/types";
import { FRAMEKRAFT_VERSION } from "../index";

/** Fixed corpus inputs — reviewable, deterministic, versioned. */
export const GOLDEN_SPEC: { name: string; input: DirectorInput }[] = [
  {
    name: "monitoring-command",
    input: {
      u: { ...zeroIntent(), monitoring: 0.9, informational: 0.35 },
      d: { ...zeroData(), series: 0.9, scalar: 0.7, list: 0.6, table: 0.4 },
      c: zeroContext(),
      temperature: 0.5,
      stage: { width: 1280, height: 800 },
      session: { blacklist: [], forcePresetId: null, canvasVersion: 1 },
      catalog: BUILTIN_PRESETS,
    },
  },
  {
    name: "comparison-wide",
    input: {
      u: { ...zeroIntent(), comparison: 0.95, informational: 0.4 },
      d: { ...zeroData(), table: 0.9, list: 0.4 },
      c: zeroContext(),
      temperature: 0.5,
      stage: { width: 1440, height: 900 },
      session: { blacklist: [], forcePresetId: null, canvasVersion: 1 },
      catalog: BUILTIN_PRESETS,
    },
  },
  {
    name: "comparison-narrow-masked",
    input: {
      u: { ...zeroIntent(), comparison: 0.95 },
      d: { ...zeroData(), table: 0.9 },
      c: { ...zeroContext(), narrowViewport: 1 },
      temperature: 0.5,
      stage: { width: 390, height: 720 },
      session: { blacklist: [], forcePresetId: null, canvasVersion: 1 },
      catalog: BUILTIN_PRESETS,
    },
  },
  {
    name: "transactional-workflow",
    input: {
      u: { ...zeroIntent(), transactional: 0.95, informational: 0.3 },
      d: { ...zeroData(), tree: 0.7, list: 0.6 },
      c: zeroContext(),
      temperature: 0.5,
      stage: { width: 1280, height: 800 },
      session: { blacklist: [], forcePresetId: null, canvasVersion: 1 },
      catalog: BUILTIN_PRESETS,
    },
  },
  {
    name: "exploratory-carousel",
    input: {
      u: { ...zeroIntent(), exploratory: 0.95 },
      d: { ...zeroData(), media: 0.8, list: 0.9 },
      c: zeroContext(),
      temperature: 0.5,
      stage: { width: 1280, height: 800 },
      session: { blacklist: [], forcePresetId: null, canvasVersion: 1 },
      catalog: BUILTIN_PRESETS,
    },
  },
  {
    name: "informational-brief",
    input: {
      u: { ...zeroIntent(), informational: 0.95 },
      d: { ...zeroData(), list: 0.5, tree: 0.4 },
      c: zeroContext(),
      temperature: 0.5,
      stage: { width: 1280, height: 800 },
      session: { blacklist: [], forcePresetId: null, canvasVersion: 1 },
      catalog: BUILTIN_PRESETS,
    },
  },
  {
    name: "voice-readout",
    input: {
      u: { ...zeroIntent(), informational: 0.8, monitoring: 0.6 },
      d: { ...zeroData(), scalar: 0.7, series: 0.5 },
      c: { ...zeroContext(), voice: 1 },
      temperature: 0.5,
      stage: { width: 1280, height: 800 },
      session: { blacklist: [], forcePresetId: null, canvasVersion: 1 },
      catalog: BUILTIN_PRESETS,
    },
  },
  {
    name: "reduced-motion-locks-motion",
    input: {
      u: { ...zeroIntent(), monitoring: 0.9 },
      d: { ...zeroData(), series: 0.9 },
      c: { ...zeroContext(), reducedMotion: 1 },
      temperature: 0.5,
      stage: { width: 1280, height: 800 },
      session: { blacklist: [], forcePresetId: null, canvasVersion: 1 },
      catalog: BUILTIN_PRESETS,
    },
  },
  {
    name: "triage-ticket",
    input: {
      u: { ...zeroIntent(), transactional: 0.9, monitoring: 0.7, informational: 0.3 },
      d: { ...zeroData(), table: 0.85, list: 0.85, scalar: 0.6 },
      c: zeroContext(),
      temperature: 0.5,
      stage: { width: 1600, height: 900 },
      session: { blacklist: [], forcePresetId: null, canvasVersion: 1 },
      catalog: BUILTIN_PRESETS,
    },
  },
  {
    name: "operator-override-force",
    input: {
      u: { ...zeroIntent(), monitoring: 0.9 },
      d: { ...zeroData(), series: 0.9 },
      c: zeroContext(),
      temperature: 0.5,
      stage: { width: 1280, height: 800 },
      session: { blacklist: [], forcePresetId: "FW-021", canvasVersion: 1 },
      catalog: BUILTIN_PRESETS,
    },
  },
  {
    name: "auditor-rollback-blacklist",
    input: {
      u: { ...zeroIntent(), monitoring: 0.9 },
      d: { ...zeroData(), series: 0.9 },
      c: zeroContext(),
      temperature: 0.5,
      stage: { width: 1280, height: 800 },
      session: { blacklist: ["FW-011"], forcePresetId: null, canvasVersion: 2 },
      catalog: BUILTIN_PRESETS,
    },
  },
  {
    name: "low-density-scale",
    input: {
      u: { ...zeroIntent(), monitoring: 0.9 },
      d: { ...zeroData(), series: 0.9 },
      c: { ...zeroContext(), lowDensity: 0.7 },
      temperature: 0.5,
      stage: { width: 1280, height: 800 },
      session: { blacklist: [], forcePresetId: null, canvasVersion: 1 },
      catalog: BUILTIN_PRESETS,
    },
  },
];

/**
 * The corpus stores EXPECTATIONS ONLY (name → selectedId + envelope hash).
 * The inputs live in GOLDEN_SPEC, which is code — reviewable, versioned,
 * and the thing that actually gets edited. A kernel change that moves a
 * hash shows up as a one-line diff in the corpus file, which is exactly
 * what reviewers should see; the 400KB input blobs this replaces hid real
 * changes in generated noise.
 */
export interface GoldenEntry {
  name: string;
  expected: { selectedId: string | null; hash: string };
}

export interface GoldenCorpus {
  kernelVersion: string;
  generatedAt: string;
  entries: GoldenEntry[];
  /** Spec names present when the corpus was generated — drift here means the spec/corpus pair is out of sync. */
  specNames: string[];
}

export function corpusPath(): string {
  // Works both from the bundled CLI (framekraft/dist/cli.js) and from
  // source under vitest (framekraft/src/cli/golden.ts): prefer the nearest
  // testdata dir, fall back one level up.
  const here = new URL(".", import.meta.url).pathname;
  const near = join(here, "../testdata/golden-vectors.json");
  if (existsSync(near)) return near;
  return join(here, "../../testdata/golden-vectors.json");
}

export function generateCorpus(): GoldenCorpus {
  const entries = GOLDEN_SPEC.map(({ name, input }) => {
    const output = runDirector(input, { now: () => 0 }); // fixed clock: timings advisory only
    return { name, expected: { selectedId: output.selectedId, hash: output.envelopeHash } };
  });
  return {
    kernelVersion: FRAMEKRAFT_VERSION,
    generatedAt: new Date().toISOString(),
    entries,
    specNames: GOLDEN_SPEC.map(s => s.name),
  };
}

export function updateCorpus(): string {
  const file = corpusPath();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(generateCorpus(), null, 2));
  return file;
}

export interface VerifyResult {
  ok: boolean;
  checked: number;
  failures: { name: string; expected: string; actual: string }[];
}

export function verifyCorpus(file = corpusPath()): VerifyResult {
  if (!existsSync(file)) {
    throw new Error(`golden corpus not found at ${file} — run \`framekraft golden --update\``);
  }
  const corpus = JSON.parse(readFileSync(file, "utf8")) as GoldenCorpus;
  const failures: VerifyResult["failures"] = [];
  const specByName = new Map(GOLDEN_SPEC.map(s => [s.name, s.input]));
  const corpusNames = new Set(corpus.entries.map(e => e.name));
  for (const specName of corpus.specNames ?? []) {
    if (!corpusNames.has(specName)) {
      failures.push({ name: specName, expected: "present in corpus", actual: "missing entry" });
    }
  }
  for (const specName of specByName.keys()) {
    if (!corpusNames.has(specName)) {
      failures.push({ name: specName, expected: "spec entry present in corpus", actual: "spec added without corpus entry — run `framekraft golden --update`" });
    }
  }
  for (const entry of corpus.entries) {
    const input = specByName.get(entry.name);
    if (!input) {
      failures.push({ name: entry.name, expected: "spec entry", actual: "corpus entry with no matching GOLDEN_SPEC input" });
      continue;
    }
    const output = runDirector(input, { now: () => 0 });
    if (output.envelopeHash !== entry.expected.hash || output.selectedId !== entry.expected.selectedId) {
      failures.push({
        name: entry.name,
        expected: `${entry.expected.selectedId}@${entry.expected.hash.slice(0, 16)}`,
        actual: `${output.selectedId}@${output.envelopeHash.slice(0, 16)}`,
      });
    }
  }
  return { ok: failures.length === 0, checked: corpus.entries.length, failures };
}
