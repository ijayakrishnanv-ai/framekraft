/**
 * Framekraft core — envelope hash chain (R6).
 *
 * Each envelope carries the hash of the one before it, which turns a pile of
 * seals into an append-only log: editing any historical decision breaks every
 * subsequent hash. Tamper-evidence without a server and without a key.
 *
 * `verifyChain` reports the FIRST index where continuity fails:
 *   - a record whose own seal is invalid          -> breakAt = that record
 *   - a record whose prevHash no longer matches   -> breakAt = that record
 * so an honest reseal of record N shows up at N+1, and a cheap edit at N.
 */

import { sealEnvelope, verifyEnvelope } from "./envelope";
import type { Decision, Envelope } from "./types";

export interface ChainVerification {
  ok: boolean;
  /** Index of the first record that fails, or -1 when the chain is intact. */
  breakAt: number;
  /** How many records verified before the first failure (all of them when ok). */
  verified: number;
}

/** Seal `decision` onto the tail of `chain`. */
export function appendEnvelope(decision: Decision, chain: Envelope[]): Envelope {
  const prevHash = chain.length ? chain[chain.length - 1].hash : null;
  return sealEnvelope(decision, prevHash);
}

/** Verify seals and links in order; stop at the first failure. */
export function verifyChain(chain: Envelope[]): ChainVerification {
  for (let i = 0; i < chain.length; i++) {
    const envelope = chain[i];
    if (!verifyEnvelope(envelope)) return { ok: false, breakAt: i, verified: i };
    if (i > 0 && envelope.prevHash !== chain[i - 1].hash) return { ok: false, breakAt: i, verified: i };
  }
  return { ok: true, breakAt: -1, verified: chain.length };
}
