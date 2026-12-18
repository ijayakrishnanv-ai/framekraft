/**
 * Framekraft runtime — the choreography player.
 *
 * One rAF loop for the whole stage, not one per panel. It samples the sealed
 * plan and writes `transform` / `opacity` on the panel BODY, never on the
 * panel element itself: the panel owns layout position and the FLIP morph, the
 * body owns prop-level motion. One element, one transform owner — the rule
 * that keeps a morph and an entry animation from fighting over the same
 * property.
 *
 * Interruption: a second plan arriving mid-flight cancels the previous loop and
 * retargets from the element's CURRENT visual state, so a panel never snaps
 * back to the start of its animation when the user changes their mind.
 */

import { collapseTracks, sampleTrack, trackDone } from "../core/motion";
import type { Track } from "../core/types";

export interface MotionOptions {
  /** Collapse every track to its end state — no travel, same composition. */
  reducedMotion?: boolean;
  /** Clock injection for tests. */
  now?: () => number;
}

type Stopper = () => void;
const active = new Map<string, Stopper>();

function bodyOf(root: ParentNode, panelId: string): HTMLElement | null {
  return root.querySelector<HTMLElement>(
    `[data-fw-panel="${panelId}"] .fw-panel-body`,
  );
}

/** Read the element's live translate/opacity so an interrupted track can start from it. */
function currentState(el: HTMLElement): { y: number; opacity: number; scale: number } | null {
  if (typeof getComputedStyle !== "function") return null;
  const style = getComputedStyle(el);
  const opacity = Number.parseFloat(style.opacity);
  const matrix = style.transform;
  if (!matrix || matrix === "none") return { y: 0, opacity: Number.isFinite(opacity) ? opacity : 1, scale: 1 };
  const m = /matrix\(([^)]+)\)/.exec(matrix);
  if (!m) return null;
  const parts = m[1].split(",").map(v => Number.parseFloat(v.trim()));
  if (parts.length < 6) return null;
  return { y: parts[5], opacity: Number.isFinite(opacity) ? opacity : 1, scale: parts[0] || 1 };
}

function write(el: HTMLElement, state: { x: number; y: number; scale: number; opacity: number }) {
  el.style.transform = `translate3d(${state.x}px, ${state.y}px, 0) scale(${state.scale})`;
  el.style.opacity = String(state.opacity);
}

/** Play a plan. Returns a stop function that leaves elements at their current state. */
export function playTracks(
  root: ParentNode,
  tracks: Track[],
  options: MotionOptions = {},
): () => void {
  const now = options.now ?? (() => performance.now());
  const plan = options.reducedMotion ? collapseTracks(tracks) : tracks;
  const stoppers: Stopper[] = [];

  for (const track of plan) {
    const el = bodyOf(root, track.panelId);
    if (!el) continue;

    // Interruption: cancel the previous loop for this panel and adopt whatever
    // is on screen as the new starting point.
    active.get(track.panelId)?.();
    const previous = currentState(el);
    const retargeted = previous && previous.opacity < 1
      ? {
          ...track,
          keyframes: [
            { t: 0, y: previous.y, opacity: previous.opacity, scale: previous.scale },
            ...track.keyframes.filter(f => f.t > 0),
          ],
        }
      : track;

    const start = now();
    let raf = 0;
    let done = false;

    const finish = () => {
      done = true;
      active.delete(track.panelId);
      // Hand the transform back: the element must not keep a stale matrix.
      el.style.transform = "";
      el.style.opacity = "";
    };

    const step = () => {
      if (done) return;
      const elapsed = now() - start;
      if (trackDone(retargeted, elapsed)) {
        finish();
        return;
      }
      const local = elapsed - (retargeted.delayMs ?? 0);
      if (local >= 0) write(el, sampleTrack(retargeted, local));
      raf = requestAnimationFrame(step);
    };

    if ((retargeted.delayMs ?? 0) + retargeted.durationMs <= 0) {
      finish();
      continue;
    }

    const stop = () => {
      if (done) return;
      done = true;
      if (raf) cancelAnimationFrame(raf);
      active.delete(track.panelId);
    };
    active.set(track.panelId, stop);
    stoppers.push(stop);
    raf = requestAnimationFrame(step);
  }

  return () => { for (const s of stoppers) s(); };
}
