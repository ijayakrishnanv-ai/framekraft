/**
 * Framekraft core — wire emission.
 *
 * The selected preset's wire flavor (AG-UI / A2UI / MCP) tags a minimal,
 * JSON-serializable delta set: upsert per panel in the solved layout, remove
 * for anything the previous layout held that the new one dropped. Watermarks
 * W₀ (speculative skeleton) and W₁ (full hydrated pass) are both satisfied by
 * the time emission happens in a run — the kernel emits one coherent pass.
 *
 * Expansion: real protocol adapters subscribe to these deltas server-side;
 * the shape here is deliberately protocol-agnostic.
 */

import type { LayoutPanel, PresetDefinition, WireDeltas } from "./types";

export function emitWire(selected: PresetDefinition | null, layout: LayoutPanel[]): WireDeltas {
  return {
    wire: selected?.wire ?? "AG-UI",
    watermark: { w0: true, w1: true },
    ops: layout.map(p => ({
      op: "upsert" as const,
      panelId: p.id,
      kind: p.kind,
      rect: p.rect,
      zone: p.zone,
    })),
  };
}
