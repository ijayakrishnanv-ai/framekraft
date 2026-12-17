/**
 * State-Space Canvas — the volumetric stage.
 *
 * Renders the solved PanelSpec[] inside a perspective container with depth
 * strata Z0..Z4 (translateZ). Morphs use FLIP: previous rects are captured on
 * commit, exiting panels render as ghosts at their last measured position,
 * entering panels play the `animate-panel-in` keyframe, and continuing panels
 * get an invert transform removed after one frame — so identity-stable panels
 * glide between layouts instead of remounting. Only transform/opacity animate
 * (compositor-friendly); the signature easing lives in src/index.css (.ease-fly).
 *
 * Testing: resize the stage across 1024px/640px breakpoints — narrow rect
 * variants must swap without overlap (solver guarantees AABB-disjoint rects;
 * the assertion is server-side in solveLayout).
 */

import { useLayoutEffect, useRef, useState } from "react";
import type { PaletteDefinition, PanelSpec, PresetDefinition } from "@contracts/framekraft";
import { EmptyStage, PanelChrome, StrataRail } from "./PanelView";

interface ExitPanel {
  id: string;
  rect: PanelSpec["rect"];
}

/**
 * State-Space Canvas: panels hold stable identities across presets; layout
 * changes are FLIP-animated (invert transform, play) so props transit between
 * depth strata with zero cumulative layout shift.
 */
export function StageCanvas({
  preset,
  palette,
}: {
  preset: PresetDefinition | null;
  palette: PaletteDefinition;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<string, HTMLDivElement>());
  const prevRects = useRef(new Map<string, DOMRect>());
  const prevIds = useRef<Set<string>>(new Set());
  const layoutKey = useRef<string>("");
  const [exitPanels, setExitPanels] = useState<ExitPanel[]>([]);

  const panels = preset?.panels ?? [];
  const key = preset ? preset.code : "";

  useLayoutEffect(() => {
    if (layoutKey.current === key) return;
    const changed = layoutKey.current !== "";
    layoutKey.current = key;

    const currentIds = new Set(panels.map(p => p.id));
    const prev = prevIds.current;

    if (changed) {
      // Fade out panels that left the layout (ghosts at their last position).
      const gone = [...prev].filter(id => !currentIds.has(id));
      const exits = gone
        .map(id => {
          const el = els.current.get(id);
          if (!el) return null;
          return { id, el, rect: el.getBoundingClientRect() };
        })
        .filter((x): x is { id: string; el: HTMLDivElement; rect: DOMRect } => x !== null);
      if (exits.length && stageRef.current) {
        const host = stageRef.current.getBoundingClientRect();
        setExitPanels(
          exits.map(({ id, rect }) => ({
            id,
            rect: {
              x: ((rect.left - host.left) / host.width) * 100,
              y: ((rect.top - host.top) / host.height) * 100,
              w: (rect.width / host.width) * 100,
              h: (rect.height / host.height) * 100,
            },
          })),
        );
        window.setTimeout(() => setExitPanels([]), 420);
      }

      // FLIP panels that continue across the morph.
      els.current.forEach((el, id) => {
        if (!prev.has(id)) return;
        const newRect = el.getBoundingClientRect();
        const oldRect = prevRects.current.get(id);
        if (!oldRect) return;
        const dx = oldRect.left - newRect.left;
        const dy = oldRect.top - newRect.top;
        const sx = oldRect.width / Math.max(newRect.width, 1);
        const sy = oldRect.height / Math.max(newRect.height, 1);
        if (
          Math.abs(dx) > 0.5 ||
          Math.abs(dy) > 0.5 ||
          Math.abs(sx - 1) > 0.01 ||
          Math.abs(sy - 1) > 0.01
        ) {
          el.style.transition = "none";
          el.style.transformOrigin = "top left";
          el.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
          void el.getBoundingClientRect();
          el.style.transition = "transform 420ms cubic-bezier(0.8,0,0.55,0.94)";
          el.style.transform = "";
        }
      });
    }

    els.current.forEach((el, id) => {
      prevRects.current.set(id, el.getBoundingClientRect());
    });
    prevIds.current = currentIds;
  }, [key, panels]);

  return (
    <div
      ref={stageRef}
      className="relative h-full w-full overflow-hidden bg-ink bg-grid-faint stage-3d"
    >
      <div className="absolute inset-0 scanlines pointer-events-none z-20" aria-hidden="true" />
      <StrataRail />
      {panels.length === 0 && <EmptyStage />}
      {panels.map(spec => (
        <PanelChrome
          key={spec.id}
          spec={spec}
          palette={palette}
          panelRef={el => {
            if (el) els.current.set(spec.id, el);
            else els.current.delete(spec.id);
          }}
          entering={key !== "" && !prevIds.current.has(spec.id)}
        />
      ))}
      {exitPanels.map((spec, i) => (
        <ExitGhost key={`${spec.id}-exit-${i}`} spec={spec} />
      ))}
    </div>
  );
}

function ExitGhost({ spec }: { spec: ExitPanel }) {
  return (
    <div
      className="absolute ease-fly"
      style={{
        left: `${spec.rect.x}%`,
        top: `${spec.rect.y}%`,
        width: `${spec.rect.w}%`,
        height: `${spec.rect.h}%`,
        opacity: 0.4,
        transition: "opacity 360ms cubic-bezier(0.8,0,0.55,0.94)",
      }}
      ref={el => {
        if (el) requestAnimationFrame(() => (el.style.opacity = "0"));
      }}
    >
      <div className="h-full w-full rounded-sm border border-hairline bg-panel/70" />
    </div>
  );
}
