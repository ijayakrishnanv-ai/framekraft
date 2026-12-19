/**
 * Framekraft core — envelope v2: sealed decision, projection, chain.
 *
 * The v1 envelope sealed {input, output} including geometry — so a phone
 * resumed a desktop layout and never re-solved. v2 seals the DECISION only:
 *
 *   seal   = { v:2, kernel, catalog, axes, decision, prevHash }
 *   hash   = SHA-256(canonical(seal))
 *
 * Geometry is a PROJECTION of (decision.selectedId, container, context): the
 * client computes it per container, and verifyEnvelope recomputes it from the
 * sealed decision and compares. One decision at 390px and 1440px = one hash,
 * two correct layouts. content: panelId → content hash rides unsealed for the
 * build's integrity manifest.
 *
 * Versions (R5): kernel (FRAMEKRAFT_VERSION), catalog (content hash of the
 * catalog actually scored, 16 hex chars), axes (AXES_VERSION) are all inside
 * the seal — an envelope announces exactly what decided it.
 *
 * Chaining (R6): appendEnvelope carries prevHash = the previous envelope's
 * hash, making an append-only decision log; verifyChain checks both each
 * envelope's seal and the hash continuity. Tamper at record N breaks AT N.
 *
 * Integrity vs origin (R7): the seal proves the envelope was not altered
 * after sealing — anyone can verify offline with the dependency-free
 * verifier. It does NOT prove who sealed it: a tamperer with the project
 * code can reseal. Authenticity (HMAC/KMS) is deliberately left to hosted
 * deployments and documented as such.
 */

import { AXES_VERSION } from "./axes";
import { sha256Hex } from "./sha256";
import { solveLayout } from "./solve";
import { FRAMEKRAFT_VERSION } from "./version";
import type {
  ContextVector,
  Decision,
  Envelope,
  GeometryProjection,
  PresetDefinition,
} from "./types";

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

/** Content hash of the catalog actually scored — identifies it in the seal. */
export function catalogHash(catalog: PresetDefinition[]): string {
  return sha256Hex(canonicalStringify(catalog)).slice(0, 16);
}

/** The exact seal payload: everything here is covered by the hash. */
function sealPayload(decision: Decision, catalog: string, prevHash: string | null) {
  return {
    v: 2,
    kernel: FRAMEKRAFT_VERSION,
    catalog,
    axes: AXES_VERSION,
    decision,
    prevHash,
  };
}

/** Seal a decision into a v2 envelope. prevHash links an append-only chain. */
export function sealEnvelope(decision: Decision, prevHash: string | null = null): Envelope {
  const catalog = catalogHash(decision.catalog);
  const hash = sha256Hex(canonicalStringify(sealPayload(decision, catalog, prevHash)));
  return { v: 2, kernel: FRAMEKRAFT_VERSION, catalog, axes: AXES_VERSION, decision, prevHash, hash };
}

/**
 * Project a sealed decision onto a container. Dimension-agnostic kernel:
 * this is the ONLY place stage geometry enters, and it is verified by
 * recomputation in verifyEnvelope — never trusted from the wire.
 */
export function projectGeometry(
  decision: Decision,
  stage: { width: number; height: number },
  c?: ContextVector,
  propMins?: Record<string, { w: number; h: number }>,
): GeometryProjection {
  const preset = decision.catalog.find(p => p.code === decision.selectedId) ?? null;
  const ctx: ContextVector = c ?? decision.c;
  const solved = preset
    ? solveLayout(preset, ctx, stage.width, { propMins, stageHeight: stage.height })
    : null;
  const panels = solved && solved.ok ? solved.panels : [];
  const projection: GeometryProjection = {
    stage,
    boxes: panels.map(p => ({ id: p.id, box: p.rect })),
  };
  // Degradation is part of the projection, not a secret: a panel the container
  // could not accommodate is recorded with the size it needed.
  if (solved && solved.ok && solved.dropped.length) projection.dropped = solved.dropped;
  return projection;
}

/** Recompute the seal hash over an envelope's contents; true iff untouched. */
export function verifyEnvelope(envelope: Envelope): boolean {
  try {
    if (envelope.v !== 2) return false;
    return sha256Hex(canonicalStringify(sealPayload(envelope.decision, envelope.catalog, envelope.prevHash))) === envelope.hash;
  } catch {
    return false;
  }
}

/**
 * Full verification: seal intact AND the geometry (when present) recomputes
 * bit-identically from the sealed decision. A client may ship a projected
 * geometry alongside the envelope; the verifier never trusts it, it
 * recomputes. Returns a structured result so the Auditor can say what broke.
 */
export function verifyEnvelopeFull(envelope: Envelope): { ok: boolean; reason?: string } {
  if (!verifyEnvelope(envelope)) return { ok: false, reason: "seal hash mismatch (integrity)" };
  if (envelope.geometry) {
    const recomputed = projectGeometry(envelope.decision, envelope.geometry.stage);
    if (canonicalStringify(recomputed) !== canonicalStringify(envelope.geometry)) {
      return { ok: false, reason: "geometry projection does not recompute from the sealed decision" };
    }
  }
  return { ok: true };
}
