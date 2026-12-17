/**
 * Data Engine records for the Meridian Ops console.
 *
 * Every key maps a catalog panel's contentKey to a record its renderer
 * understands. In production these records come from live adapters — the
 * pipeline only needs the d-vector (data topology) to be *measured* from
 * them; the kernel is data-source agnostic.
 *
 * Sample content is realistic but fictional.
 */

export interface KpiItem {
  label: string;
  value: string;
  delta: string;
}
export interface RailItem {
  title: string;
  body?: string;
  status?: "ok" | "warn" | "crit";
}
export interface TableRecord {
  columns: string[];
  rows: string[][];
}
export interface ActionRecord {
  headline: string;
  body: string;
  cta: string;
  enabled: boolean;
}
export interface StepRecord {
  steps: { label: string; status: "done" | "active" | "todo" }[];
}
export interface QaRecord {
  body: string;
  items?: string[];
}

const kpis = (...items: [string, string, string][]): { items: KpiItem[] } => ({
  items: items.map(([label, value, delta]) => ({ label, value, delta })),
});
const rail = (...items: [string, string?, RailItem["status"]?][]): { items: RailItem[] } => ({
  items: items.map(([title, body, status]) => ({ title, body, status })),
});
const table = (columns: string[], ...rows: string[][]): TableRecord => ({ columns, rows });

export const CONTENT: Record<string, unknown> = {
  // FW-011 Command Overview
  "ops-kpis": kpis(
    ["CONTACT RATE", "1,204", "+4.2% vs 24h"],
    ["SLA COMPLIANCE", "99.2%", "+0.1pt"],
    ["QUEUE DEPTH", "37", "-12"],
    ["ACTIVE AGENTS", "86", "+3"],
  ),
  "ops-chart": {
    labels: ["00", "04", "08", "12", "16", "20", "24"],
    series: [412, 388, 502, 764, 812, 698, 455],
    caption: "Contacts per hour — all skills",
  },
  "alert-rail": rail(
    ["SLA breach risk — Billing", "Predicted within 18 min at current arrival rate", "warn"],
    ["Refund spike — EU region", "+31% hour-over-hour, root cause under review", "crit"],
    ["Staffing nominal — APAC", "Coverage 104% of forecast", "ok"],
    ["KB gap detected", "'Return window' article missing DE translation", "warn"],
  ),
  "escalate-action": {
    headline: "Escalate queue pressure",
    body: "Open a bridge to the EU senior pod and rebalance 12 tickets.",
    cta: "ESCALATE",
    enabled: true,
  } satisfies ActionRecord,
  "queue-table": table(
    ["SKILL", "OPEN", "WAIT MAX", "SLA"],
    ["Billing", "14", "4m 12s", "98.1%"],
    ["Returns", "9", "2m 40s", "99.4%"],
    ["Tier 2 — Tech", "8", "7m 05s", "97.2%"],
    ["VIP", "6", "0m 48s", "100%"],
  ),
  // FW-014 Hero Narrative
  "hero-media": {
    title: "MERIDIAN ONE",
    subtitle: "The operations console that directs itself",
  },
  "hero-copy": {
    body: "Framekraft replaces hand-assembled dashboards with a Tensor Director: intent, data topology and client context scored in sub-millisecond time — every surface deterministic, on-brand, and choreographed like cinema.",
  } satisfies QaRecord,
  "proof-kpis": kpis(
    ["RESOLUTION", "0.4ms", "P99 layout"],
    ["CLS", "0.000", "by construction"],
    ["UPTIME", "99.99%", "trailing 90d"],
  ),
  "primary-action": {
    headline: "Deploy your first stage",
    body: "One config file, one stage file. The kernel does the rest.",
    cta: "GET STARTED",
    enabled: true,
  } satisfies ActionRecord,
  "discovery-rail": rail(
    ["Quickstart — 5 min", "Vectors, presets, envelopes"],
    ["Preset catalog", "The 8 seed compositions P_k"],
    ["Audit trail", "Verify any sealed envelope offline"],
    ["Studio", "Publish contrast-verified palettes"],
  ),
  // FW-017 Comparison Matrix
  "compare-table": table(
    ["PLAN", "PRICE", "SLA", "SUPPORT"],
    ["Starter", "$0", "99.5%", "Community"],
    ["Growth", "$490/mo", "99.9%", "12h response"],
    ["Enterprise", "Custom", "99.99%", "Named pod + bridge"],
  ),
  "criteria-rail": rail(
    ["Uptime floor", "99.9% minimum across all candidates"],
    ["Data residency", "EU pinning required for EU customers"],
    ["Auditability", "SHA-256 decision envelopes mandatory"],
  ),
  "decide-action": {
    headline: "Select Growth plan",
    body: "Meets residency and audit requirements at the lowest cost.",
    cta: "CONFIRM PLAN",
    enabled: true,
  } satisfies ActionRecord,
  disclosure: {
    body: "Pricing shown at list rates; enterprise agreements may vary. SLA figures are contractual monthly uptime targets, not trailing measurements.",
  } satisfies QaRecord,
  // FW-021 Guided Workflow
  "workflow-steps": {
    steps: [
      { label: "Verify order 88-4412", status: "done" },
      { label: "Check return window", status: "done" },
      { label: "Confirm entitlement", status: "active" },
      { label: "Issue refund", status: "todo" },
      { label: "Notify customer", status: "todo" },
    ],
  } satisfies StepRecord,
  "policy-rail": rail(
    ["Return window", "30 days from delivery, EU 14-day statutory"],
    ["Refund method", "Original payment instrument, 3-5 business days"],
    ["Partial refunds", "Not permitted on bundled SKUs"],
  ),
  "refund-action": {
    headline: "Approve refund €128.00",
    body: "All gates passed: window open, entitlement verified, fraud score low.",
    cta: "APPROVE & ISSUE",
    enabled: true,
  } satisfies ActionRecord,
  "outcome-kpis": kpis(
    ["REFUNDS TODAY", "142", "+6%"],
    ["AVG HANDLE", "3m 41s", "-22s"],
    ["CSAT", "4.7 / 5", "+0.1"],
  ),
  // FW-024 Card Carousel
  "carousel-items": {
    items: [
      { title: "Spring drop", tag: "NEW" },
      { title: "Best sellers", tag: "TRENDING" },
      { title: "Back in stock", tag: "RESTOCK" },
      { title: "Meridian collab", tag: "LIMITED" },
    ],
  },
  "carousel-copy": {
    body: "Collections update nightly from the merchandising feed. Swipe or use arrow keys — the track keeps Z1 choreography with edge peeks.",
  } satisfies QaRecord,
  // FW-027 Q&A Brief
  "brief-answer": {
    body: "The Meridian support SLA guarantees a 99.9% monthly uptime with a 15-minute critical-incident response window, 24/7. Coverage extends to all paid tiers; Starter plans carry a best-effort response of 4 business hours.",
    items: ["Uptime target: 99.9%", "Critical response: 15 minutes", "Window: 24/7/365"],
  } satisfies QaRecord,
  "source-rail": rail(
    ["Service Agreement v4.2 — §3.1", "Uptime definitions and exclusions"],
    ["Incident Policy — 2026 revision", "Severity classification matrix"],
    ["Trust Center — status history", "Public postmortem archive"],
  ),
  "glance-kpis": kpis(
    ["TODAY", "312 tickets", "+8%"],
    ["FIRST RESPONSE", "48s", "median"],
    ["REOPEN RATE", "2.1%", "-0.4pt"],
  ),
  "related-qs": {
    body: "Related",
    items: [
      "What are the SLA credit tiers?",
      "How is incident severity classified?",
      "Does the SLA cover the EU region?",
      "Where can I download past reports?",
    ],
  } satisfies QaRecord,
  // FW-030 Ticket Triage
  "tickets-table": table(
    ["TICKET", "SUBJECT", "PRIORITY", "AGE"],
    ["T-88412", "Refund not received — order 88-4412", "P1", "12m"],
    ["T-88409", "Charged twice on renewal", "P1", "26m"],
    ["T-88401", "SSO login loop on Safari", "P2", "1h 04m"],
    ["T-88398", "Invoice missing VAT number", "P2", "2h 12m"],
    ["T-88391", "Feature request: export API", "P3", "5h 40m"],
  ),
  "triage-kpis": kpis(
    ["P1 OPEN", "2", "stable"],
    ["P2 OPEN", "11", "+2"],
    ["BREACH RISK", "18 min", "Billing"],
  ),
  "entitlement-rail": rail(
    ["Order 88-4412", "Full refund eligible — window open"],
    ["Order 87-1102", "Partial credit only — past window"],
    ["Account AC-3391", "VIP tier — expedited path unlocked"],
  ),
  "policy-table": table(
    ["POLICY", "SCOPE", "UPDATED"],
    ["REF-014 Return window", "All retail SKUs", "2026-09-01"],
    ["REF-022 Duplicate charge", "Payments", "2026-10-12"],
    ["REF-031 SSO fallback", "Platform", "2026-11-03"],
  ),
  // FW-033 Voice Readout
  "voice-readout": {
    text: "All queues nominal. Two priority-one tickets are in active handling. Billing carries a projected SLA risk in eighteen minutes.",
    caption: "Spoken summary — today, so far",
  },
  "waveform-dock": { bars: [4, 9, 14, 22, 18, 26, 31, 24, 17, 21, 12, 8, 5, 3] },
  "voice-actions": {
    headline: "Voice triggers",
    body: "Say a command or tap below.",
    cta: "SUMMARIZE NOW",
    enabled: true,
  } satisfies ActionRecord,
  "ambient-kpis": kpis(
    ["SENTIMENT", "Positive", "82% of interactions"],
    ["VOICE COVERAGE", "14 intents", "+3 this week"],
  ),
};
