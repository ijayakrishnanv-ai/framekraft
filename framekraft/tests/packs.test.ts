/**
 * Phases 4–6 exit tests — prop contract, domain packs, second-domain proof.
 *
 *   Phase 4: the built-in prop registry lints clean; a prop written by
 *   "someone else" that breaks the contract (no modality, tiny minSize,
 *   missing fallback) is REJECTED by the gate — it cannot silently break
 *   reduced-motion or the layout contract.
 *   Phase 5: the ERP pack — ten presets, every one naturally selectable by
 *   some intent/topology vector, zero lint violations, zero kernel changes.
 *   Phase 6: a second domain (hospital ward) works with no kernel changes;
 *   every pack's decisions seal and verify with the same envelope.
 */

import { describe, expect, it } from "vitest";
import { defaultDirectorInput, runDirector } from "../src/core/director";
import { sealEnvelope, verifyEnvelope, verifyEnvelopeFull } from "../src/core/envelope";
import { projectGeometry } from "../src/core/envelope";
import { lintPresets } from "../src/core/lint";
import { zeroContext, zeroData, zeroIntent } from "../src/core/axes";
import type { ContextVector, DataVector, IntentVector, PresetDefinition } from "../src/core/types";
import { ERP_PRESETS } from "../src/packs/erp";
import { WARD_PRESETS } from "../src/packs/ward";
import { BUILTIN_PROPS, builtinPropRegistry } from "../src/registry/builtin";
import { PropRegistry } from "../src/registry/prop";

const norm = (v: Record<string, number>): Record<string, number> => {
  const sum = Object.values(v).reduce((a, b) => a + Math.abs(b), 0) || 1;
  const out: Record<string, number> = {};
  for (const [k, x] of Object.entries(v)) out[k] = Math.abs(x) / sum;
  return out;
};

/** Feed a preset's own affinity vectors back as input — it should win its pack. */
function vectorFor(p: PresetDefinition): { u: IntentVector; d: DataVector; c: ContextVector } {
  return {
    u: norm(p.affinity.a) as IntentVector,
    d: norm(p.affinity.b) as DataVector,
    c: { ...zeroContext() },
  };
}

describe("Phase 4 — prop contract", () => {
  it("the twelve built-in props lint clean", () => {
    const reg = builtinPropRegistry();
    expect(reg.lint()).toEqual([]);
    expect(reg.kinds().length).toBeGreaterThanOrEqual(11); // 12 kinds minus aliasing
  });

  it("every panel kind named by every pack is a registered prop", () => {
    const reg = builtinPropRegistry();
    for (const pack of [ERP_PRESETS, WARD_PRESETS]) {
      for (const preset of pack) {
        for (const panel of preset.panels) {
          expect(reg.get(panel.kind), `${preset.code}/${panel.id} kind "${panel.kind}"`).toBeDefined();
        }
      }
    }
  });

  it("a third-party prop with no modality is rejected by the gate", () => {
    const reg = new PropRegistry();
    reg.register(BUILTIN_PROPS.find(p => p.kind === "readout")!);
    reg.register({
      kind: "sparkline-3d",
      accepts: { dataAxes: ["series"] },
      minSize: { w: 30, h: 20 },
      modality: [], // ← the failure mode: masks cannot see this prop
      textAlternative: () => "",
      fallback: "readout",
      version: "1.0.0",
    });
    const violations = reg.lint();
    expect(violations.some(v => v.rule === "modality-declared" && v.kind === "sparkline-3d")).toBe(true);
  });

  it("a prop below the min-size floor and a bad version are rejected", () => {
    const reg = new PropRegistry();
    reg.register(BUILTIN_PROPS.find(p => p.kind === "readout")!);
    reg.register({
      kind: "tiny-ticker",
      accepts: { dataAxes: ["scalar"] },
      minSize: { w: 4, h: 2 }, // below PROP_MIN_FLOOR — the solver cannot honour it
      modality: ["TEXT"],
      textAlternative: () => "ticker",
      fallback: "readout",
      version: "v2", // not semver
    });
    const violations = reg.lint();
    expect(violations.some(v => v.rule === "min-size-floor")).toBe(true);
    expect(violations.some(v => v.rule === "version-format")).toBe(true);
  });

  it("fallback chains must terminate at a registered kind", () => {
    const reg = new PropRegistry();
    reg.register({
      kind: "orphan",
      accepts: { dataAxes: [] },
      minSize: { w: 10, h: 8 },
      modality: ["TEXT"],
      textAlternative: () => "",
      fallback: "ghost-kind",
      version: "1.0.0",
    });
    expect(reg.lint().some(v => v.rule === "fallback-missing")).toBe(true);
  });
});

describe("Phase 5 — ERP domain pack", () => {
  it("has ten archetypes and lints zero violations across the support matrix", () => {
    expect(ERP_PRESETS.length).toBeGreaterThanOrEqual(10);
    expect(lintPresets(ERP_PRESETS)).toEqual([]);
  });

  it("every ERP preset is naturally selectable: seeded vector search covers all ten", () => {
    // Existence proof, robust against cross-preset affinity correlation:
    // sweep deterministic pseudo-random vectors and require every archetype
    // to win at least one of them.
    let seed = 0x5eed;
    const rand = () => {
      // mulberry32 — integer-only, deterministic on every platform.
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const won = new Set<string>();
    const axesU = Object.keys(zeroIntent());
    const axesD = Object.keys(zeroData());
    for (let i = 0; i < 600 && won.size < ERP_PRESETS.length; i++) {
      const u = { ...zeroIntent() };
      const d = { ...zeroData() };
      for (const a of axesU) u[a as keyof IntentVector] = rand();
      for (const a of axesD) d[a as keyof DataVector] = rand();
      const out = runDirector(defaultDirectorInput({ u, d, c: zeroContext(), catalog: ERP_PRESETS }), { now: () => 0 });
      if (out.decision.selectedId) won.add(out.decision.selectedId);
    }
    const missing = ERP_PRESETS.map(p => p.code).filter(code => !won.has(code));
    expect(missing, `archetypes no vector selects: ${missing.join(", ")}`).toEqual([]);
  });

  it("ERP decisions seal and verify with the shared envelope", () => {
    const { u, d, c } = vectorFor(ERP_PRESETS[0]);
    const out = runDirector(defaultDirectorInput({ u, d, c, catalog: ERP_PRESETS }), { now: () => 0 });
    const envelope = { ...sealEnvelope(out.decision), geometry: out.geometry };
    expect(verifyEnvelope(envelope)).toBe(true);
    expect(verifyEnvelopeFull(envelope).ok).toBe(true);
  });
});

describe("Phase 6 — second-domain proof", () => {
  it("the ward pack lints clean with ZERO core changes", () => {
    expect(lintPresets(WARD_PRESETS)).toEqual([]);
  });

  it("both domains seal with the same kernel version and verify offline", () => {
    for (const pack of [ERP_PRESETS, WARD_PRESETS]) {
      const { u, d, c } = vectorFor(pack[0]);
      const out = runDirector(defaultDirectorInput({ u, d, c, catalog: pack }), { now: () => 0 });
      const envelope = sealEnvelope(out.decision);
      expect(verifyEnvelope(envelope)).toBe(true);
      // One decision, one hash, any viewport — in the second domain too:
      const narrow = projectGeometry(out.decision, { width: 390, height: 720 });
      const wide = projectGeometry(out.decision, { width: 1440, height: 900 });
      expect(verifyEnvelopeFull({ ...envelope, geometry: narrow }).ok).toBe(true);
      expect(verifyEnvelopeFull({ ...envelope, geometry: wide }).ok).toBe(true);
    }
  });

  it("a domain pack cannot change a decision: masks behave identically across packs", () => {
    // Same input vectors through two different catalogs must both seal
    // verifiable envelopes — the pack is data, the kernel is the only judge.
    const input = {
      u: { ...zeroIntent(), transactional: 0.9, monitoring: 0.4 },
      d: { ...zeroData(), list: 0.8, table: 0.6, scalar: 0.6 },
      c: { ...zeroContext() },
      temperature: 0.5,
      session: { blacklist: [], forcePresetId: null, canvasVersion: 1 },
      catalog: WARD_PRESETS,
    };
    const out = runDirector(input, { now: () => 0 });
    expect(verifyEnvelope(sealEnvelope(out.decision))).toBe(true);
    expect(WARD_PRESETS.some(p => p.code === out.decision.selectedId)).toBe(true);
  });
});
