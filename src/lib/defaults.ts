/**
 * Default director input vectors + quick-intent chip patches.
 *
 * Chips carry a ChipPatch {u?, d?, c?} so one tap sets the axes that make the
 * target preset win AND pass its C_k constraints (e.g. "Compare plans" raises
 * u.comparison and d.table so FW-017 clears requires.table ≥ 0.3). When adding
 * a preset, add a chip patch that actually reaches it — verify against the
 * score readout, not intuition.
 */

import type { ContextVector, DataVector, IntentVector } from "@contracts/framekraft";

export const DEFAULT_U: IntentVector = {
  informational: 0.6,
  exploratory: 0.2,
  comparison: 0.1,
  transactional: 0.1,
  monitoring: 0.3,
};

export const DEFAULT_D: DataVector = {
  scalar: 0.7,
  list: 0.4,
  table: 0.2,
  series: 0.5,
  tree: 0.1,
  media: 0.2,
};

export const DEFAULT_C: ContextVector = {
  narrowViewport: 0,
  touchInput: 0,
  lowDensity: 0,
  reducedMotion: 0,
  voice: 0,
};

export interface ChipPatch {
  u?: Partial<IntentVector>;
  d?: Partial<DataVector>;
  c?: Partial<ContextVector>;
}

export const INTENT_CHIPS: { label: string; text: string; patch: ChipPatch }[] = [
  {
    label: "Triage urgent tickets",
    text: "Triage the urgent refund tickets in my queue and prepare the gated actions",
    patch: {
      u: { transactional: 0.9, monitoring: 0.7, informational: 0.3 },
      d: { list: 0.85, table: 0.75, scalar: 0.6 },
    },
  },
  {
    label: "Compare plans",
    text: "Compare the three service plans side by side on price, SLA and support tier",
    patch: {
      u: { comparison: 0.95, informational: 0.4 },
      d: { table: 0.85, scalar: 0.4 },
    },
  },
  {
    label: "Guide refund workflow",
    text: "Guide me step by step through issuing a compliant refund for order 88-4412",
    patch: {
      u: { transactional: 0.95, informational: 0.3 },
      d: { tree: 0.75, list: 0.5 },
    },
  },
  {
    label: "Monitor queue health",
    text: "Monitor contact rate, SLA breaches and queue depth across all skills",
    patch: {
      u: { monitoring: 0.95, informational: 0.4 },
      d: { series: 0.9, scalar: 0.8 },
    },
  },
  {
    label: "What is the SLA?",
    text: "What is the coverage window of the Meridian support SLA?",
    patch: {
      u: { informational: 0.95 },
      d: { scalar: 0.5 },
    },
  },
  {
    label: "Browse collections",
    text: "Show me the new collections and what's trending this week",
    patch: {
      u: { exploratory: 0.95 },
      d: { media: 0.9, list: 0.8 },
    },
  },
  {
    label: "Spoken summary",
    text: "Give me a spoken summary of today's operations",
    patch: {
      u: { informational: 0.8, monitoring: 0.6 },
      d: { scalar: 0.7, series: 0.5 },
      c: { voice: 1 },
    },
  },
];

/** Deterministic keyword router — mirrors AsyncIntentRunner's early signal. */
export function routeIntentText(text: string): IntentVector {
  const t = text.toLowerCase();
  const score: IntentVector = { ...DEFAULT_U };
  const rules: [RegExp, keyof IntentVector, number][] = [
    [/compare|versus|vs\b|side by side|difference/i, "comparison", 0.75],
    [/triage|refund|issue|approve|execute|workflow|step|pay|checkout|order/i, "transactional", 0.7],
    [/monitor|dashboard|status|health|live|alert|breach|track/i, "monitoring", 0.7],
    [/show|browse|discover|trending|collection|explore/i, "exploratory", 0.65],
    [/what|when|where|who|how|why|summary|explain|policy|sla|coverage/i, "informational", 0.6],
  ];
  for (const [re, axis, w] of rules) {
    if (re.test(t)) score[axis] = Math.min(1, score[axis] + w);
  }
  if (/urgent|asap|immediately|critical/i.test(t)) {
    score.transactional = Math.min(1, score.transactional + 0.2);
    score.monitoring = Math.min(1, score.monitoring + 0.2);
  }
  if (/spoken|voice|speak|read me/i.test(t)) {
    score.informational = Math.min(1, score.informational + 0.2);
  }
  return score;
}

export function intentFromChip(vector: Partial<IntentVector>): IntentVector {
  return { ...DEFAULT_U, ...vector };
}

export function dataFromChip(vector: Partial<DataVector>): DataVector {
  return { ...DEFAULT_D, ...vector };
}

export function contextFromChip(vector: Partial<ContextVector>): ContextVector {
  return { ...DEFAULT_C, ...vector };
}

export const fmtUs = (us: number) =>
  us >= 1000 ? `${(us / 1000).toFixed(2)} ms` : `${Math.round(us)} µs`;
