/**
 * Framekraft CLI — `framekraft audit <envelope.json> [--replay]`.
 *
 * The auditor is the framework's trust anchor: any sealed envelope can be
 * checked offline, without the app that produced it.
 *
 *   audit            — verify the SHA-256 seal over the envelope contents
 *   audit --replay   — re-run the Director from the sealed input and prove the
 *                      recomputed hash equals the sealed hash (determinism)
 *   --json           — machine-readable summary
 */

import { readFileSync } from "node:fs";
import { runDirector, verifyEnvelope } from "../index";
import type { Envelope } from "../index";

export interface AuditResult {
  ok: boolean;
  replayOk?: boolean;
  hash: string;
  selectedId: string | null;
  panels: number;
  overlaps: number;
  catalogSize: number;
  top: { code: string; p: number; masked: boolean; reason?: string }[];
}

export function auditEnvelope(file: string, replay: boolean, asJson: boolean): AuditResult {
  const envelope = JSON.parse(readFileSync(file, "utf8")) as Envelope;
  const ok = verifyEnvelope(envelope);
  let replayOk: boolean | undefined;
  if (replay) {
    const output = runDirector(envelope.input);
    replayOk = output.envelopeHash === envelope.envelopeHash;
  }
  const result: AuditResult = {
    ok,
    replayOk,
    hash: envelope.envelopeHash,
    selectedId: envelope.output.selectedId,
    panels: envelope.output.layout.length,
    overlaps: envelope.output.overlaps,
    catalogSize: envelope.input.catalog.length,
    top: [...envelope.output.scores]
      .sort((a, b) => b.p - a.p)
      .slice(0, 5)
      .map(s => ({ code: s.code, p: s.p, masked: s.masked, reason: s.maskReason })),
  };

  if (asJson) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`envelope   ${result.hash}`);
    console.log(`seal       ${ok ? "VERIFIED" : "TAMPERED — hash mismatch"}`);
    if (replay) console.log(`replay     ${replayOk ? "DETERMINISTIC — recomputed hash matches" : "DIVERGED"}`);
    console.log(`selected   ${result.selectedId ?? "(none)"}`);
    console.log(`panels     ${result.panels} · overlaps ${result.overlaps} · catalog ${result.catalogSize} presets`);
    console.log("scores     " + result.top.map(t => `${t.code} ${(t.p * 100).toFixed(1)}%${t.masked ? " [masked]" : ""}`).join("  "));
  }
  if (!ok) process.exitCode = 1;
  if (replay && replayOk === false) process.exitCode = 1;
  return result;
}
