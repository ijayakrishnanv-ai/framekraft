/**
 * Data Engine content catalog — pre-vetted records bound to panel slots (Θ_k).
 *
 * Every contentKey referenced by a preset's panels must exist here. This is
 * deliberately static sample data: in production the Data Engine would fetch
 * and topology-classify real records (scalar/series/table/list/media/tree)
 * and the d-vector would be measured, not slid. Swap CONTENT entries with live
 * adapters to integrate; the panel contract (kind + data shape) is the seam.
 */

// Data Engine content catalog — pre-vetted records bound to panel slots (Θ_k).

export type Tone = "ok" | "warn" | "crit" | "neutral";

export interface KpiContent {
  tiles: { label: string; value: string; delta: string; tone: Tone }[];
}
export interface ChartContent {
  title: string;
  unit: string;
  labels: string[];
  series: number[];
  secondary: number[];
}
export interface RailContent {
  items: { title: string; meta: string; tone: Tone }[];
}
export interface ActionContent {
  title: string;
  body: string;
  cta: string;
  tone: Tone;
  gated?: boolean;
  command?: string;
}
export interface TableContent {
  columns: string[];
  rows: string[][];
  highlight?: number[];
  urgent?: number[];
}
export interface QaContent {
  heading?: string;
  body: string[];
  footnote?: string;
}
export interface StepsContent {
  steps: { label: string; desc: string; state: "done" | "active" | "todo" }[];
}
export interface CarouselContent {
  items: { title: string; meta: string; tone: Tone }[];
}
export interface MediaContent {
  title: string;
  subtitle: string;
  stat: string;
  statLabel: string;
}
export interface ReadoutContent {
  big: string;
  sub: string;
}
export interface WaveformContent {
  peaks: number[];
  duration: string;
  track: string;
}

export type PanelContent =
  | { kind: "kpi"; data: KpiContent }
  | { kind: "chart"; data: ChartContent }
  | { kind: "rail"; data: RailContent }
  | { kind: "action"; data: ActionContent }
  | { kind: "table"; data: TableContent }
  | { kind: "qa"; data: QaContent }
  | { kind: "steps"; data: StepsContent }
  | { kind: "carousel"; data: CarouselContent }
  | { kind: "media"; data: MediaContent }
  | { kind: "readout"; data: ReadoutContent }
  | { kind: "waveform"; data: WaveformContent };

export const CONTENT: Record<string, PanelContent> = {
  "ops-kpis": {
    kind: "kpi",
    data: {
      tiles: [
        { label: "CONTACT RATE", value: "142/h", delta: "+6.2% vs 7d", tone: "warn" },
        { label: "SLA RISK", value: "3", delta: "threshold 5", tone: "ok" },
        { label: "CSAT", value: "4.7", delta: "+0.1 wow", tone: "ok" },
        { label: "RESPONSE", value: "38s", delta: "-4s wow", tone: "ok" },
      ],
    },
  },
  "ops-chart": {
    kind: "chart",
    data: {
      title: "INBOUND CONTACTS",
      unit: "contacts / hour",
      labels: ["00", "04", "08", "12", "16", "20"],
      series: [32, 18, 74, 128, 142, 96],
      secondary: [28, 22, 66, 118, 131, 88],
    },
  },
  "alert-rail": {
    kind: "rail",
    data: {
      items: [
        { title: "Refund queue +31% above baseline", meta: "POLICY-7 · 4m ago", tone: "warn" },
        { title: "VIP skill group down to 6 agents", meta: "STAFFING · 12m ago", tone: "crit" },
        { title: "Macro «WELCOME-2» deployed", meta: "CONTENT · 1h ago", tone: "ok" },
        { title: "Billing connector healthy", meta: "CONNECTOR · 1h ago", tone: "neutral" },
        { title: "KB article #4821 refreshed", meta: "CONTENT · 3h ago", tone: "neutral" },
      ],
    },
  },
  "escalate-action": {
    kind: "action",
    data: {
      title: "ESCALATE TO TIER-2",
      body: "3 tickets breach the 15-minute first-response SLA within the next 20 minutes at current staffing.",
      cta: "PAGE ON-CALL TIER-2",
      tone: "warn",
    },
  },
  "queue-table": {
    kind: "table",
    data: {
      columns: ["SKILL GROUP", "OPEN", "WAITING", "LONGEST WAIT", "STAFFED"],
      rows: [
        ["Refunds", "31", "12", "14m 02s", "8"],
        ["Technical", "22", "6", "06m 41s", "11"],
        ["Billing", "14", "3", "03m 12s", "6"],
        ["VIP", "6", "1", "01m 48s", "4"],
        ["Wholesale", "9", "2", "04m 55s", "5"],
      ],
      highlight: [0],
    },
  },
  "hero-media": {
    kind: "media",
    data: {
      title: "MERIDIAN ONE",
      subtitle: "The adaptive console for support operations",
      stat: "0.4ms",
      statLabel: "MEDIAN LAYOUT RESOLUTION",
    },
  },
  "hero-copy": {
    kind: "qa",
    data: {
      heading: "Every visitor, an interface shaped by intent.",
      body: [
        "Framekraft reads the shape of the request — urgency, data topology, device — and resolves the exact layout your design system would have chosen, in under a millisecond.",
        "No streamed markup. No brand drift. Every pixel stays inside your tokens.",
      ],
    },
  },
  "proof-kpis": {
    kind: "kpi",
    data: {
      tiles: [
        { label: "TTFR MEDIAN", value: "182ms", delta: "vs 9.4s LLM stream", tone: "ok" },
        { label: "INFERENCE COST", value: "-64%", delta: "0.8B router only", tone: "ok" },
        { label: "LAYOUT DRIFT", value: "0", delta: "audited per turn", tone: "ok" },
      ],
    },
  },
  "primary-action": {
    kind: "action",
    data: {
      title: "SEE IT ON YOUR DATA",
      body: "Point the playground at your own catalog and watch the Director re-route in real time.",
      cta: "REQUEST PILOT ACCESS",
      tone: "ok",
    },
  },
  "discovery-rail": {
    kind: "rail",
    data: {
      items: [
        { title: "Compare support tiers side-by-side", meta: "FW-017 · comparison", tone: "neutral" },
        { title: "Walk through a compliant refund", meta: "FW-021 · transactional", tone: "neutral" },
        { title: "Monitor live queue health", meta: "FW-011 · monitoring", tone: "neutral" },
        { title: "Ask the grounded knowledge base", meta: "FW-027 · informational", tone: "neutral" },
      ],
    },
  },
  "compare-table": {
    kind: "table",
    data: {
      columns: ["CAPABILITY", "STARTER", "PROFESSIONAL", "ENTERPRISE"],
      rows: [
        ["Seats", "5", "50", "Unlimited"],
        ["Preset catalog", "40+", "40+ custom", "Custom + private"],
        ["Stability zones", "—", "Checkout, auth", "Regulated flows"],
        ["Tensor runner", "Shared", "Shared", "Dedicated VPC"],
        ["Auditor / observer", "—", "✓", "✓ + replay export"],
        ["Support SLA", "Community", "99.9%", "99.95%"],
      ],
      highlight: [2],
    },
  },
  "criteria-rail": {
    kind: "rail",
    data: {
      items: [
        { title: "SOC 2 Type II", meta: "REQUIRED · all tiers", tone: "ok" },
        { title: "WCAG 2.2 AA", meta: "REQUIRED · enforced at solve time", tone: "ok" },
        { title: "Data residency", meta: "PREFERRED · enterprise only", tone: "warn" },
        { title: "SSO / SAML", meta: "PREFERRED · pro and up", tone: "neutral" },
      ],
    },
  },
  "decide-action": {
    kind: "action",
    data: {
      title: "DECISION READY",
      body: "All required criteria pass on Professional and Enterprise. The Director recommends Enterprise for residency pinning.",
      cta: "LOCK ENTERPRISE TIER",
      tone: "ok",
    },
  },
  disclosure: {
    kind: "qa",
    data: {
      body: [
        "Pricing shown is list price in USD, billed annually. Stability-zone lockouts are contractual and cannot be overridden by runtime routing; regulated flows (checkout, authentication, legal disclosure) always render through certified canonical templates with zero layout drift.",
      ],
      footnote: "DETERMINISTIC STABILITY ZONE · LOCKED TEMPLATE · v4.2",
    },
  },
  "workflow-steps": {
    kind: "steps",
    data: {
      steps: [
        { label: "VERIFY IDENTITY", desc: "Customer verified via order email + last 4 of card.", state: "done" },
        { label: "CHECK ENTITLEMENT", desc: "Order 88-4412 is inside the 30-day refund window.", state: "done" },
        { label: "INSPECT GOODS", desc: "Return scanned at hub 12 — restockable condition.", state: "active" },
        { label: "ISSUE REFUND", desc: "Gated action. Requires tier-2 countersign.", state: "todo" },
        { label: "NOTIFY CUSTOMER", desc: "Compliant follow-up drafted from template R-2.", state: "todo" },
      ],
    },
  },
  "policy-rail": {
    kind: "rail",
    data: {
      items: [
        { title: "Window: 30 days from delivery", meta: "POLICY-REFUND-§2.1", tone: "ok" },
        { title: "Restocking fee waived for defects", meta: "POLICY-REFUND-§2.4", tone: "neutral" },
        { title: "Tier-2 countersign above $500", meta: "POLICY-REFUND-§3.0", tone: "warn" },
        { title: "Legal disclosure mandatory in EU", meta: "POLICY-LEGAL-§9", tone: "crit" },
      ],
    },
  },
  "refund-action": {
    kind: "action",
    data: {
      title: "GATED REFUND — $480.00",
      body: "All preconditions pass. Countersign required by POLICY-REFUND-§3.0 before wire emission.",
      cta: "COUNTERSIGN & EXECUTE",
      tone: "warn",
      gated: true,
    },
  },
  "outcome-kpis": {
    kind: "kpi",
    data: {
      tiles: [
        { label: "REFUNDS TODAY", value: "27", delta: "median 3m 40s", tone: "ok" },
        { label: "ESCALATIONS", value: "2", delta: "-1 vs yesterday", tone: "ok" },
        { label: "POLICY EXCEPTIONS", value: "0", delta: "clean day", tone: "ok" },
      ],
    },
  },
  "carousel-items": {
    kind: "carousel",
    data: {
      items: [
        { title: "Winter drop — Atlas shell", meta: "OUTERWEAR · 24 SKUs", tone: "ok" },
        { title: "Meridian basics restock", meta: "CORE · 61 SKUs", tone: "neutral" },
        { title: "Field kit — pro edition", meta: "GEAR · 12 SKUs", tone: "warn" },
        { title: "Archive sale — last sizes", meta: "CLEARANCE · 88 SKUs", tone: "crit" },
      ],
    },
  },
  "carousel-copy": {
    kind: "qa",
    data: {
      heading: "This week's drops, resolved from live catalog data.",
      body: [
        "The Director bound 186 SKUs across four collections and chose a swipeable track — because your intent vector said exploratory, and the data topology said media-rich list.",
      ],
    },
  },
  "brief-answer": {
    kind: "qa",
    data: {
      heading: "Coverage window: 24×7, with a 15-minute first-response SLA.",
      body: [
        "Meridian's support SLA covers every channel — chat, email, and voice — around the clock. First response is guaranteed within 15 minutes for Professional and Enterprise tiers, and within 4 business hours on Starter.",
        "The SLA is grounded in policy document SLA-2026-01, section 1, last verified by the Data Engine 2 hours ago.",
      ],
    },
  },
  "source-rail": {
    kind: "rail",
    data: {
      items: [
        { title: "SLA-2026-01 · §1 Coverage window", meta: "VERIFIED 2H AGO · POLICY", tone: "ok" },
        { title: "Pricing page — plan matrix", meta: "VERIFIED 5H AGO · WEB", tone: "ok" },
        { title: "Support handbook — escalation", meta: "VERIFIED 1D AGO · KB", tone: "neutral" },
      ],
    },
  },
  "glance-kpis": {
    kind: "kpi",
    data: {
      tiles: [
        { label: "RESPONSE SLA", value: "15m", delta: "pro / enterprise", tone: "ok" },
        { label: "COVERAGE", value: "24×7", delta: "all channels", tone: "ok" },
        { label: "UPTIME COMMIT", value: "99.95%", delta: "enterprise", tone: "ok" },
      ],
    },
  },
  "related-qs": {
    kind: "qa",
    data: {
      body: [
        "How do holiday hours affect the coverage window?  ·  What is the escalation path for a breached SLA?  ·  Does the SLA cover third-party integrations?",
      ],
    },
  },
  "tickets-table": {
    kind: "table",
    data: {
      columns: ["TICKET", "CUSTOMER", "SKILL", "WAITING", "PRIORITY"],
      rows: [
        ["#88412", "Aldana V.", "Refunds", "12m", "P1 · URGENT"],
        ["#88409", "Chen W.", "Billing", "04m", "P2"],
        ["#88401", "Okafor N.", "Technical", "02m", "P2"],
        ["#88397", "Stein R.", "VIP", "01m", "P1"],
        ["#88388", "Marino P.", "Wholesale", "09m", "P3"],
      ],
      urgent: [0, 3],
    },
  },
  "triage-kpis": {
    kind: "kpi",
    data: {
      tiles: [
        { label: "P1 OPEN", value: "2", delta: "both triaged", tone: "crit" },
        { label: "MED. WAIT", value: "4m 12s", delta: "+22s wow", tone: "warn" },
        { label: "AGENTS", value: "34", delta: "6 on break", tone: "neutral" },
      ],
    },
  },
  "entitlement-rail": {
    kind: "rail",
    data: {
      items: [
        { title: "Plan: Professional (annual)", meta: "ACCOUNT · ACTIVE", tone: "ok" },
        { title: "Refund window: until Jan 14", meta: "ORDER 88-4412", tone: "ok" },
        { title: "Prior refunds this cycle: 1", meta: "LIMIT 3 · OK", tone: "neutral" },
        { title: "Chargeback risk: low", meta: "RISK ENGINE · 0.08", tone: "ok" },
      ],
    },
  },
  "policy-table": {
    kind: "table",
    data: {
      columns: ["POLICY", "CLAUSE", "EFFECT ON #88412"],
      rows: [
        ["REFUND §2.1", "30-day window", "ELIGIBLE"],
        ["REFUND §3.0", "Countersign > $500", "REQUIRED"],
        ["LEGAL §9", "EU disclosure", "NOT APPLICABLE (US)"],
        ["CHARGEBACK §1.2", "Risk < 0.2", "AUTO-APPROVE"],
      ],
    },
  },
  "voice-readout": {
    kind: "readout",
    data: {
      big: "All systems nominal. Two priority-one tickets in triage, median wait four minutes. Refund queue elevated but inside policy limits.",
      sub: "MERIDIAN OPS · SPOKEN SUMMARY · GROUNDED IN 4 LIVE CONNECTORS",
    },
  },
  "waveform-dock": {
    kind: "waveform",
    data: {
      peaks: [3, 8, 14, 9, 16, 22, 12, 7, 18, 25, 14, 9, 20, 28, 16, 10, 6, 12, 19, 11, 8, 15, 10, 5, 9, 13, 7, 4, 11, 8, 14, 18],
      duration: "00:42",
      track: "OPS-BRIEF-1832.ogg · -16 LUFS",
    },
  },
  "voice-actions": {
    kind: "action",
    data: {
      title: "VOICE TRIGGERS ARMED",
      body: "«Escalate ticket 88412» · «Read me the refund policy» · «Page the on-call lead»",
      cta: "HOLD TO SPEAK",
      tone: "ok",
      command: "push-to-talk",
    },
  },
  "ambient-kpis": {
    kind: "kpi",
    data: {
      tiles: [
        { label: "ASR CONF.", value: "0.97", delta: "router nominal", tone: "ok" },
        { label: "INTENT RUNNER", value: "87µs", delta: "budget 40ms", tone: "ok" },
      ],
    },
  },
};
