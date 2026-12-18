/**
 * Framekraft core — wire emission.
 *
 * The selected preset's wire flavour (AG-UI / A2UI / MCP) tags a minimal,
 * JSON-serializable delta set: upsert per panel in the solved layout, and a
 * remove for anything the previous layout held that the new one dropped.
 *
 * Removals are not optional. A consumer that only ever receives upserts keeps
 * painting panels the decision has already abandoned — which is how a wire
 * protocol silently diverges from the interface it describes.
 */

import type { LayoutPanel, PresetDefinition, WireDeltas, WireOp } from "./types";

export function emitWire(
  selected: PresetDefinition | null,
  layout: LayoutPanel[],
  previous: LayoutPanel[] = [],
): WireDeltas {
  const nextIds = new Set(layout.map(p => p.id));
  const ops: WireOp[] = layout.map(p => ({
    op: "upsert" as const,
    panelId: p.id,
    kind: p.kind,
    rect: p.rect,
    zone: p.zone,
  }));
  for (const p of previous) {
    if (!nextIds.has(p.id)) ops.push({ op: "remove" as const, panelId: p.id });
  }
  return {
    wire: selected?.wire ?? "AG-UI",
    watermark: { w0: true, w1: true },
    ops,
  };
}
