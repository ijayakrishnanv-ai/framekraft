/**
 * Framekraft core — morph planning (FLIP delta computation).
 *
 * Panels carry stable identities across presets (anchors persist through
 * morphs — "operator memory" in the choreography notes). The plan diffing
 * two layouts is purely declarative: `deltas` for panels present in both,
 * `entered`/`exited` lists. The host runtime executes the actual
 * First-Last-Invert-Play transform/opacity animation; this module only
 * decides WHAT moves, never touches the DOM.
 */

import { entryTracks } from "./motion";
import type { ContextVector, LayoutPanel, MorphPlan, PanelRect } from "./types";

export function planMorph(
  previous: LayoutPanel[],
  next: LayoutPanel[],
  _context?: ContextVector,
): MorphPlan {
  const prevById = new Map(previous.map(p => [p.id, p]));
  const nextById = new Map(next.map(p => [p.id, p]));
  const deltas: MorphPlan["deltas"] = [];
  const entered: string[] = [];
  const exited: string[] = [];

  for (const p of next) {
    const prev = prevById.get(p.id);
    if (prev) {
      const from: PanelRect = prev.rect;
      const to: PanelRect = p.rect;
      if (from.x !== to.x || from.y !== to.y || from.w !== to.w || from.h !== to.h) {
        deltas.push({ id: p.id, from, to });
      }
    } else {
      entered.push(p.id);
    }
  }
  for (const p of previous) {
    if (!nextById.has(p.id)) exited.push(p.id);
  }
  // Choreography: panels that just appeared rise in, staggered by their order
  // in the plan. Deterministic — the offset is the index, not a timer.
  const tracks = entryTracks(entered);
  return { deltas, entered, exited, tracks };
}
