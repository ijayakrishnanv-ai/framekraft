/**
 * Framekraft core — deterministic intent decomposition.
 *
 * `routeIntentText` is the reference AsyncIntentRunner: keyword rules fold
 * free text into a partial intent vector (base mass 0.08 per axis, additive
 * rule weights capped at 1). It is deterministic by construction — same text,
 * same vector — which is what makes sealed envelopes replayable from intent
 * strings in tests.
 *
 * Expansion: add domain keyword rules at the end of `rules`; keep them
 * lowercase regexes against the lowercased input.
 */

export interface IntentChip {
  label: string;
  text: string;
  intent: Record<string, number>;
  context?: Record<string, number>;
}

export const INTENT_CHIPS: IntentChip[] = [
  {
    label: "Triage urgent ticket",
    text: "Triage the urgent refund tickets in my queue and prepare the gated actions",
    intent: { transactional: 0.9, monitoring: 0.7, informational: 0.3 },
  },
  {
    label: "Compare plans",
    text: "Compare the three service plans side by side on price, SLA and support tier",
    intent: { comparison: 0.95, informational: 0.4 },
  },
  {
    label: "Guide refund workflow",
    text: "Guide me step by step through issuing a compliant refund for order 88-4412",
    intent: { transactional: 0.95, informational: 0.3 },
  },
  {
    label: "Monitor queue health",
    text: "Monitor contact rate, SLA breaches and queue depth across all skills",
    intent: { monitoring: 0.95, informational: 0.4 },
  },
  {
    label: "What is the SLA?",
    text: "What is the coverage window of the Meridian support SLA?",
    intent: { informational: 0.95 },
  },
  {
    label: "Browse collections",
    text: "Show me the new collections and what's trending this week",
    intent: { exploratory: 0.95 },
  },
  {
    label: "Voice status check",
    text: "Give me a spoken summary of today's operations",
    intent: { monitoring: 0.6, informational: 0.8 },
    context: { voice: 1 },
  },
];

export function routeIntentText(text: string): Record<string, number> {
  const t = text.toLowerCase();
  const score: Record<string, number> = {
    informational: 0.08,
    exploratory: 0.08,
    comparison: 0.08,
    transactional: 0.08,
    monitoring: 0.08,
  };
  const rules: [RegExp, string, number][] = [
    [/compare|versus|vs\b|side by side|difference/i, "comparison", 0.75],
    [/triage|refund|issue|approve|execute|workflow|step|pay|checkout|order/i, "transactional", 0.7],
    [/monitor|dashboard|status|health|live|alert|breach|queue depth|track/i, "monitoring", 0.7],
    [/show|browse|discover|trending|collection|explore|what'?s new/i, "exploratory", 0.65],
    [/what|when|where|who|how|why|summary|explain|policy|sla|coverage/i, "informational", 0.6],
    [/urgent|asap|immediately|critical/i, "transactional", 0.2],
    [/urgent|asap|immediately|critical/i, "monitoring", 0.2],
  ];
  for (const [re, axis, w] of rules) {
    if (re.test(t)) score[axis] = Math.min(1, score[axis] + w);
  }
  return score;
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}
