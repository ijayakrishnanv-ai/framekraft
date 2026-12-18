/**
 * Framekraft CLI — `framekraft audit <envelope.json> [--replay] [--chain]`.
 *
 * The auditor is the framework's trust anchor: any sealed v2 envelope can be
 * checked offline, without the app that produced it.
 *
 *   audit            — verify the SHA-256 seal over the sealed decision
 *   audit --replay   — re-run the Director from the sealed decision and prove
 *                      the recomputed hash equals the sealed hash
 *   audit --chain    — verify a JSON ARRAY of envelopes as an append-only log
 *                      (continuity + seals; reports the first break)
 *   --json           — machine-readable summary
 *
 * The WHY readout: per-preset attribution (quantized per-axis products) is
 * printed so the auditor can explain a decision, not only validate it.
 */

import { readFileSync } from "node:fs";
import { runDirector, verifyChain, verifyEnvelopeFull } from "../index";
import type { Attribution, Envelope } from "../index";

export interface AuditResult {
  ok: boolean;
  replayOk?: boolean;
  chainOk?: boolean;
  breakAt?: number;
  hash: string;
  kernel: string;
  catalog: string;
  selectedId: string | null;
  panels: number;
  overrides: number;
  top: { code: string; s: number; p: number; masked: boolean; reason?: string }[];
}

function attributionSummary(a: Attribution | undefined): string {
  if (!a) return "";
  const top = (obj: Record<string, number>) =>
    Object.entries(obj)
      .sort((x, y) => y[1] - x[1])
      .slice(0, 2)
      .filter(([, v]) => v > 0)
      .map(([k, v]) => `${k} ${(v / 1e8).toFixed(3)}`)
      .join(", ");
  return `intent[${top(a.intent)}] data[${top(a.data)}] context[${top(a.context)}]`;
}

export function auditEnvelope(file: string, replay: boolean, asJson: boolean, chain = false): AuditResult {
  const parsed = JSON.parse(readFileSync(file, "utf8")) as Envelope | Envelope[];
  const envelopes = Array.isArray(parsed) ? parsed : [parsed];
  const envelope = envelopes[0];

  if (chain) {
    const chainResult = verifyChain(envelopes);
    if (asJson) {
      console.log(JSON.stringify({ chain: chainResult }, null, 2));
    } else {
      console.log(
        chainResult.ok
          ? `chain      INTACT — ${chainResult.verified} envelopes verified`
          : `chain      BROKEN at record ${chainResult.breakAt}`,
      );
    }
    if (!chainResult.ok) process.exitCode = 1;
    return {
      ok: chainResult.ok,
      chainOk: chainResult.ok,
      breakAt: chainResult.breakAt === -1 ? undefined : chainResult.breakAt,
      hash: "",
      kernel: "",
      catalog: "",
      selectedId: null,
      panels: 0,
      overrides: 0,
      top: [],
    };
  }

  const full = verifyEnvelopeFull(envelope);
  const ok = full.ok;
  let replayOk: boolean | undefined;
  if (replay) {
    const output = runDirector({
      u: envelope.decision.u,
      d: envelope.decision.d,
      c: envelope.decision.c,
      temperature: envelope.decision.temperature,
      session: envelope.decision.session,
      catalog: envelope.decision.catalog,
    });
    replayOk = output.envelopeHash === envelope.hash;
  }
  const scores = envelope.decision.scores;
  // p comes from the SEALED rows (softmax with max-subtraction over eligible
  // presets only, R3) — recomputing exp(s/τ) here overflows on integer scores.
  const sealedP = (code: string): number => scores.find(s => s.code === code)?.p ?? 0;
  const result: AuditResult = {
    ok,
    replayOk,
    hash: envelope.hash,
    kernel: envelope.kernel,
    catalog: envelope.catalog,
    selectedId: envelope.decision.selectedId,
    panels: envelope.decision.panels.length,
    overrides: envelope.decision.overrides.length,
    top: [...scores]
      .sort((a, b) => b.s - a.s)
      .slice(0, 5)
      .map(s => ({ code: s.code, s: s.s, p: s.masked ? 0 : sealedP(s.code), masked: s.masked, reason: s.maskReason })),
  };

  if (asJson) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`envelope   ${result.hash}`);
    console.log(`versions   kernel ${result.kernel} · catalog ${result.catalog} · axes v${envelope.axes}`);
    console.log(`seal       ${ok ? "VERIFIED" : `TAMPERED — ${full.reason ?? "hash mismatch"}`}`);
    if (replay) console.log(`replay     ${replayOk ? "DETERMINISTIC — recomputed hash matches" : "DIVERGED"}`);
    console.log(`selected   ${result.selectedId ?? "(none)"} · ${result.panels} panels · ${result.overrides} overrides`);
    for (const t of result.top) {
      const attr = attributionSummary(envelope.decision.attribution[t.code]);
      console.log(
        `  ${t.code.padEnd(8)} s=${String(t.s).padStart(8)}  p=${(t.p * 100).toFixed(1).padStart(5)}%${t.masked ? "  [masked]" : ""}${t.reason ? ` — ${t.reason}` : ""}${attr ? `\n           ${attr}` : ""}`,
      );
    }
  }
  if (!ok) process.exitCode = 1;
  if (replay && replayOk === false) process.exitCode = 1;
  return result;
}
