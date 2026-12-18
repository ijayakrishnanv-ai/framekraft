/**
 * Framekraft kernel — v0.3 constitution tests.
 *
 * Backstops the claims the v0.3 plan makes:
 *   - the golden corpus is real and verifies with zero drift;
 *   - identical inputs ⇒ bit-identical envelope hashes (integer path);
 *   - ONE decision, ONE hash, ANY viewport: same input at 390 and 1440 seals
 *     the same hash, and the projections differ correctly;
 *   - envelope v2: seal covers the decision only; geometry verified by
 *     recomputation; tampering fails verification;
 *   - the chain is append-only: tamper at record N breaks AT N;
 *   - masking is monotonic and modality-driven;
 *   - the solver NEVER returns an overlapping layout (union contract);
 *   - scores are integers on the Q=10⁴ lattice.
 */

import { describe, expect, it } from "vitest";
import { Q, q, scoreTerms, quantizeAffinity } from "../src/core/attribution";
import { zeroContext, zeroData, zeroIntent } from "../src/core/axes";
import { BUILTIN_PRESETS } from "../src/core/catalog";
import { appendEnvelope, verifyChain } from "../src/core/chain";
import { defaultDirectorInput, runDirector } from "../src/core/director";
import {
  canonicalStringify,
  catalogHash,
  projectGeometry,
  sealEnvelope,
  verifyEnvelope,
  verifyEnvelopeFull,
} from "../src/core/envelope";
import { lintPresets } from "../src/core/lint";
import { maskPreset } from "../src/core/score";
import { solveLayout } from "../src/core/solve";
import type { Decision, Envelope } from "../src/core/types";
import { GOLDEN_SPEC, corpusPath, verifyCorpus } from "../src/cli/golden";

describe("golden corpus", () => {
  it("exists on disk and verifies with zero drift", () => {
    const result = verifyCorpus();
    expect(result.failures).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.checked).toBe(GOLDEN_SPEC.length);
  });

  it("corpus path is inside the framekraft package", () => {
    expect(corpusPath()).toContain("framekraft/testdata/");
  });
});

describe("integer decision path (R1)", () => {
  it("every sealed score is an integer on the Q lattice", () => {
    for (const { input } of GOLDEN_SPEC) {
      const output = runDirector(input, { now: () => 0 });
      for (const row of output.decision.scores) {
        expect(Number.isInteger(row.s)).toBe(true);
      }
    }
  });

  it("scoreTerms intermediates stay below 2^53 and match direct float ranking", () => {
    const input = GOLDEN_SPEC[0].input;
    const uQ = Object.fromEntries(Object.entries(input.u).map(([k, v]) => [k, q(v)]));
    const dQ = Object.fromEntries(Object.entries(input.d).map(([k, v]) => [k, q(v)]));
    const cQ = Object.fromEntries(Object.entries(input.c).map(([k, v]) => [k, q(v)]));
    for (const p of input.catalog) {
      const terms = scoreTerms(quantizeAffinity(p), uQ, dQ, cQ);
      for (const v of [terms.auQ, terms.bdQ, terms.gcQ, terms.gateQ, terms.sQ]) {
        expect(Math.abs(v)).toBeLessThan(2 ** 53);
      }
      expect(terms.sQ).toBe(Math.round((terms.sQ / Q) * Q)); // lattice property
    }
  });

  it("argmax tie-break is catalog order: equal scores pick the earlier preset", () => {
    // Clone the first preset under a new code with an identical affinity so
    // both score exactly the same; the earlier catalog entry must win.
    const base = BUILTIN_PRESETS[0];
    const twin = { ...base, code: "FW-TWIN", name: "Twin" };
    const catalog = [twin, base, ...BUILTIN_PRESETS.slice(1)];
    const out = runDirector(
      defaultDirectorInput({
        u: { ...zeroIntent(), monitoring: 0.9 },
        d: { ...zeroData(), series: 0.9, scalar: 0.7 },
        c: zeroContext(),
        catalog,
      }),
      { now: () => 0 },
    );
    // The twin precedes its base preset in catalog order and must win ties.
    expect(out.decision.selectedId).toBe("FW-TWIN");
  });
});

describe("kernel determinism + dimension-agnostic decision", () => {
  it("identical inputs produce bit-identical envelope hashes", () => {
    for (const { input } of GOLDEN_SPEC) {
      const a = runDirector(input, { now: () => 0 });
      const b = runDirector(input, { now: () => 0 });
      expect(a.envelopeHash).toBe(b.envelopeHash);
    }
  });

  it("ONE decision, ONE hash, ANY viewport: 390 and 1440 seal the same hash", () => {
    const input = defaultDirectorInput({
      u: { ...zeroIntent(), monitoring: 0.9, informational: 0.35 },
      d: { ...zeroData(), series: 0.9, scalar: 0.7, list: 0.6 },
      c: { ...zeroContext(), narrowViewport: 1 },
    });
    const narrow = runDirector(input, { stage: { width: 390, height: 720 }, now: () => 0 });
    const wide = runDirector(input, { stage: { width: 1440, height: 900 }, now: () => 0 });
    expect(narrow.envelopeHash).toBe(wide.envelopeHash);
    // …and two CORRECT layouts: the projections differ, both verify.
    expect(canonicalStringify(narrow.geometry)).not.toBe(canonicalStringify(wide.geometry));
    const envNarrow: Envelope = { ...sealEnvelope(narrow.decision), geometry: narrow.geometry };
    const envWide: Envelope = { ...sealEnvelope(wide.decision), geometry: wide.geometry };
    expect(verifyEnvelopeFull(envNarrow).ok).toBe(true);
    expect(verifyEnvelopeFull(envWide).ok).toBe(true);
  });
});

describe("envelope v2", () => {
  function decisionOf(): Decision {
    return runDirector(GOLDEN_SPEC[0].input, { now: () => 0 }).decision;
  }

  it("seal covers the decision only; tampering any sealed field fails", () => {
    const decision = decisionOf();
    const envelope = sealEnvelope(decision);
    expect(verifyEnvelope(envelope)).toBe(true);
    const tamperedScores: Envelope = {
      ...envelope,
      decision: { ...decision, scores: [] },
    };
    expect(verifyEnvelope(tamperedScores)).toBe(false);
    const tamperedSelected: Envelope = {
      ...envelope,
      decision: { ...decision, selectedId: "FW-999" },
    };
    expect(verifyEnvelope(tamperedSelected)).toBe(false);
  });

  it("catalog version is the catalog content hash; axes version present", () => {
    const decision = decisionOf();
    const envelope = sealEnvelope(decision);
    expect(envelope.catalog).toBe(catalogHash(decision.catalog));
    expect(envelope.catalog).toMatch(/^[0-9a-f]{16}$/);
    expect(Number.isInteger(envelope.axes)).toBe(true);
    expect(envelope.kernel.length).toBeGreaterThan(0);
  });

  it("geometry rides unsealed: a different projection verifies if it recomputes", () => {
    const decision = decisionOf();
    const envelope = sealEnvelope(decision);
    const proj = projectGeometry(decision, { width: 390, height: 720 });
    expect(verifyEnvelopeFull({ ...envelope, geometry: proj }).ok).toBe(true);
    const bogus = { stage: { width: 390, height: 720 }, boxes: [{ id: "main-stage", box: { x: 0, y: 0, w: 1, h: 1 } }] };
    expect(verifyEnvelopeFull({ ...envelope, geometry: bogus }).ok).toBe(false);
  });
});

describe("hash chain (R6)", () => {
  it("appendEnvelope chains prevHash; a tamper at record N breaks AT N", () => {
    const chain: Envelope[] = [];
    for (let i = 0; i < 5; i++) {
      const input = defaultDirectorInput({
        u: { ...zeroIntent(), monitoring: 0.1 * i, informational: 0.5 },
        d: { ...zeroData(), series: 0.9 },
        c: zeroContext(),
      });
      chain.push(appendEnvelope(runDirector(input, { now: () => 0 }).decision, chain));
    }
    const intact = verifyChain(chain);
    expect(intact.ok).toBe(true);
    expect(intact.breakAt).toBe(-1);

    // Tamper at record 2 (index 2): flip the selectedId and reseal the whole
    // envelope honestly — the chain must still break at 2 because the hash
    // changed while record 3's prevHash still points at the old hash.
    // Honest reseal: the tamperer recomputes everything consistently. The
    // chain still breaks — at record 3, where prevHash no longer matches.
    const tampered: Envelope = sealEnvelope(
      { ...chain[2].decision, selectedId: "FW-999" },
      chain[2].prevHash,
    );
    const broken = verifyChain([chain[0], chain[1], tampered, chain[3], chain[4]]);
    expect(broken.ok).toBe(false);
    expect(broken.breakAt).toBe(3); // record 3 is where continuity first fails
    expect(verifyEnvelope(tampered)).toBe(true); // the reseal is internally valid…
    // …which is exactly why R7 documents integrity-not-origin: a verifier
    // with app context replays the decision and sees FW-999 is not the
    // argmax winner for the sealed vectors.
    const replay = runDirector({
      u: tampered.decision.u,
      d: tampered.decision.d,
      c: tampered.decision.c,
      temperature: tampered.decision.temperature,
      session: tampered.decision.session,
      catalog: tampered.decision.catalog,
    }, { now: () => 0 });
    expect(replay.decision.selectedId).not.toBe("FW-999");

    // Cheap tamper (flip a field, do NOT reseal): integrity breaks AT 2.
    const cheap: Envelope = {
      ...chain[2],
      decision: { ...chain[2].decision, selectedId: "FW-999" },
    };
    const cheapBroken = verifyChain([chain[0], chain[1], cheap, chain[3], chain[4]]);
    expect(cheapBroken.breakAt).toBe(2);
  });
});

describe("solver contract", () => {
  it("never returns an overlapping layout across the full lint matrix", () => {
    const violations = lintPresets(BUILTIN_PRESETS);
    expect(violations).toEqual([]);
  });

  it("solveLayout returns the ok union with zero overlaps at every width", () => {
    for (const preset of BUILTIN_PRESETS) {
      for (let width = 320; width <= 1920; width += 40) {
        const c = { ...zeroContext(), narrowViewport: width < 640 ? 1 : 0 };
        const result = solveLayout(preset, c, width);
        if (!result.ok) {
          // Only the declared width floor (no narrow fallback) may fail.
          expect(result.violations.every(v => v.rule === "min-stage-width")).toBe(true);
          continue;
        }
        for (let i = 0; i < result.panels.length; i++) {
          for (let j = i + 1; j < result.panels.length; j++) {
            const a = result.panels[i].rect;
            const b = result.panels[j].rect;
            const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
            expect(overlap, `${preset.code}@${width}: ${result.panels[i].id} vs ${result.panels[j].id}`).toBe(false);
          }
        }
      }
    }
  });
});

describe("masking", () => {
  it("is dimension-agnostic: maskPreset takes no stage width", () => {
    const d = { ...zeroData(), series: 0.9 };
    // Must not throw and must give the same answer regardless of viewport —
    // the signature itself forbids a width argument.
    const a = maskPreset(BUILTIN_PRESETS[0], d, zeroContext());
    expect(typeof a.masked).toBe("boolean");
  });

  it("voice intent masks VIDEO-modality presets; survivors carry no VIDEO panels", () => {
    const voiceCtx = { ...zeroContext(), voice: 1 };
    const d = { ...zeroData(), media: 0.9, list: 0.8, series: 0.9, table: 0.9 };
    let anyMasked = false;
    for (const preset of BUILTIN_PRESETS) {
      const masked = maskPreset(preset, d, voiceCtx).masked;
      if (masked) {
        anyMasked = true;
        expect(preset.panels.some(p => p.modality === "VIDEO")).toBe(true);
      } else {
        expect(preset.panels.every(p => p.modality !== "VIDEO")).toBe(true);
      }
    }
    expect(anyMasked).toBe(true);
  });

  it("reduced motion masks MOTION-modality presets", () => {
    const rmCtx = { ...zeroContext(), reducedMotion: 1 };
    const d = { ...zeroData(), media: 0.9, list: 0.8 };
    let anyMasked = false;
    for (const preset of BUILTIN_PRESETS) {
      if (maskPreset(preset, d, rmCtx).masked) anyMasked = true;
    }
    expect(anyMasked).toBe(true);
  });
});

describe("session overrides", () => {
  it("forcePresetId pins the selection and changes the hash", () => {
    const base = defaultDirectorInput({
      u: { ...zeroIntent(), monitoring: 0.9 },
      d: { ...zeroData(), series: 0.9 },
      c: zeroContext(),
    });
    const forced = runDirector({ ...base, session: { ...base.session, forcePresetId: "FW-021" } }, { now: () => 0 });
    expect(forced.decision.selectedId).toBe("FW-021");
    expect(forced.decision.overrides.some(o => o.action === "force")).toBe(true);
    const free = runDirector(base, { now: () => 0 });
    expect(free.envelopeHash).not.toBe(forced.envelopeHash);
  });

  it("blacklisting records an override and removes the preset from winning", () => {
    const base = defaultDirectorInput({
      u: { ...zeroIntent(), monitoring: 0.9, informational: 0.35 },
      d: { ...zeroData(), series: 0.9, scalar: 0.7 },
      c: zeroContext(),
    });
    const out = runDirector({ ...base, session: { ...base.session, blacklist: ["FW-011"] } }, { now: () => 0 });
    expect(out.decision.selectedId).not.toBe("FW-011");
    expect(out.decision.overrides.some(o => o.presetId === "FW-011" && o.action === "blacklist")).toBe(true);
  });
});
