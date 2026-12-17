/**
 * Framekraft kernel — golden vectors, lint gate, masking, determinism.
 *
 * These tests back the claims the framework docstrings make: the golden
 * corpus is real (framekraft/testdata/golden-vectors.json), the preset
 * matrix is overlap-free at every linted width, masking is monotonic, and
 * identical inputs produce bit-identical envelopes.
 */

import { describe, expect, it } from "vitest";
import { zeroContext, zeroData, zeroIntent } from "../src/core/axes";
import { BUILTIN_PRESETS } from "../src/core/catalog";
import { defaultDirectorInput, runDirector } from "../src/core/director";
import { verifyEnvelope } from "../src/core/envelope";
import { lintPresets } from "../src/core/lint";
import { maskPreset } from "../src/core/score";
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

describe("kernel determinism", () => {
  it("identical inputs produce bit-identical envelope hashes", () => {
    for (const { input } of GOLDEN_SPEC) {
      const a = runDirector(input);
      const b = runDirector(input);
      expect(a.envelopeHash).toBe(b.envelopeHash);
    }
  });

  it("every envelope round-trips through verifyEnvelope", () => {
    for (const { input } of GOLDEN_SPEC) {
      const output = runDirector(input);
      const envelope = { v: 1 as const, input, output, envelopeHash: output.envelopeHash };
      expect(verifyEnvelope(envelope)).toBe(true);
    }
  });

  it("forcePresetId pins the selection and is reflected in the hash", () => {
    const base = defaultDirectorInput({
      u: { ...zeroIntent(), monitoring: 0.9 },
      d: { ...zeroData(), series: 0.9 },
      c: zeroContext(),
    });
    const forced = runDirector({
      ...base,
      session: { ...base.session, forcePresetId: "FW-021" },
    });
    expect(forced.selectedId).toBe("FW-021");
    const free = runDirector(base);
    expect(free.envelopeHash).not.toBe(forced.envelopeHash);
  });

  it("blacklisting a preset removes it from the ranking", () => {
    const base = defaultDirectorInput({
      u: { ...zeroIntent(), monitoring: 0.9, informational: 0.35 },
      d: { ...zeroData(), series: 0.9, scalar: 0.7 },
      c: zeroContext(),
    });
    const out = runDirector({
      ...base,
      session: { ...base.session, blacklist: ["FW-011"] },
    });
    expect(out.scores.find(s => s.id === "FW-011")).toBeUndefined();
    expect(out.selectedId).not.toBe("FW-011");
  });
});

describe("preset matrix lint", () => {
  it("reports zero violations across the full support matrix", () => {
    const violations = lintPresets(BUILTIN_PRESETS);
    expect(violations).toEqual([]);
  });
});

describe("masking", () => {
  it("is monotonic in width: masked at w implies masked at every smaller w", () => {
    const d = { ...zeroData(), series: 0.9 };
    for (const preset of BUILTIN_PRESETS) {
      let sawMasked = false;
      for (let width = 1920; width >= 320; width -= 40) {
        const masked = maskPreset(preset, d, { ...zeroContext(), narrowViewport: width < 640 ? 1 : 0 }, width).masked;
        if (masked) sawMasked = true;
        if (!masked && sawMasked && preset.minStageWidth) {
          // minStageWidth masking can only shrink as width grows — never reappear.
          expect(masked, `${preset.code} reappeared at ${width}px after masking`).toBe(true);
        }
      }
    }
  });

  it("voice intent masks VIDEO-modality presets; survivors carry no VIDEO panels", () => {
    const voiceCtx = { ...zeroContext(), voice: 1 };
    const d = { ...zeroData(), media: 0.9, list: 0.8, series: 0.9, table: 0.9 };
    let anyMasked = false;
    for (const preset of BUILTIN_PRESETS) {
      const masked = maskPreset(preset, d, voiceCtx, 1280).masked;
      if (masked) {
        anyMasked = true;
        expect(preset.panels.some(p => p.modality === "VIDEO")).toBe(true);
      } else {
        expect(preset.panels.every(p => p.modality !== "VIDEO")).toBe(true);
      }
    }
    expect(anyMasked).toBe(true);
  });

  it("reduced motion masks MOTION-modality panels' presets unless the preset is motion-locked", () => {
    const rmCtx = { ...zeroContext(), reducedMotion: 1 };
    const d = { ...zeroData(), media: 0.9, list: 0.8 };
    for (const preset of BUILTIN_PRESETS) {
      const result = maskPreset(preset, d, rmCtx, 1280);
      const hasMotionPanel = preset.panels.some(p => p.modality === "MOTION" || p.modality === "VIDEO");
      if (hasMotionPanel && !result.masked) {
        expect(preset.panels.every(p => p.modality !== "MOTION")).toBe(true);
      }
    }
  });
});
