/**
 * Framekraft core — decision envelope sealing and verification.
 *
 * Every Director run is sealed: SHA-256 over the canonical serialization of
 * { v, input, output-core }. "Canonical" means object keys sorted at every
 * depth and no insignificant whitespace — so the same decision hashes to the
 * same digest on every platform (browser, Node, edge, and the future Rust
 * kernel). `output-core` deliberately EXCLUDES:
 *   - timings   — injected by the caller, advisory metadata;
 *   - morph     — derived presentation state (deltas vs. the client's previous
 *                 layout), recomputed live and never part of the decision.
 * so `audit --replay` recomputes a bit-identical hash offline, and a client
 * re-run over unchanged vectors reproduces the prerendered hash exactly.
 *
 * Testing: golden-vector corpus = (input, expectedHash) pairs; tamper any
 * sealed field and verifyEnvelope must fail.
 */

import { sha256Hex } from "./sha256";
import type { DirectorInput, DirectorOutput, Envelope } from "./types";

/** Canonical JSON: sorted object keys at every depth, no extra whitespace. */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    if (typeof value === "number" && !Number.isFinite(value)) {
      throw new Error(`envelope cannot contain non-finite numbers: ${String(value)}`);
    }
    return JSON.stringify(value) ?? "null";
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalStringify).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter(k => obj[k] !== undefined)
    .sort();
  return `{${keys.map(k => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`).join(",")}}`;
}

/** The subset of the output covered by the seal — timings/morph excluded by design. */
function sealableOutput(output: DirectorOutput) {
  return {
    scores: output.scores,
    selectedId: output.selectedId,
    layout: output.layout,
    overlaps: output.overlaps,
    cls: output.cls,
    wire: output.wire,
  };
}

export function sealEnvelopeHash(input: DirectorInput, output: DirectorOutput): string {
  return sha256Hex(canonicalStringify({ v: 1, input, output: sealableOutput(output) }));
}

export function makeEnvelope(input: DirectorInput, output: DirectorOutput): Envelope {
  return { v: 1, input, output, envelopeHash: output.envelopeHash };
}

/** Recompute the hash over a sealed envelope's contents; true iff untouched. */
export function verifyEnvelope(envelope: Envelope): boolean {
  try {
    return sealEnvelopeHash(envelope.input, envelope.output) === envelope.envelopeHash;
  } catch {
    return false;
  }
}
