/**
 * Framekraft core — choreography plans (pure, no DOM).
 *
 * A choreography is data: per-panel tracks of keyframes over time. It seals
 * into the decision like everything else, which is what makes motion
 * replayable — the same decision produces the same movement, and an auditor
 * can see that panel 3 was told to rise for 320ms at a 120ms offset.
 *
 * The runtime samples these; this module only decides WHAT moves and WHEN.
 * Execution varies by device. The instruction does not.
 */

import type { Track } from "./types";

export interface MotionState {
  x: number;
  y: number;
  scale: number;
  opacity: number;
}

const EASE_OUT = (u: number) => 1 - Math.pow(1 - u, 3);

/** Interpolate a track at `elapsedMs`, clamped to its ends. */
export function sampleTrack(track: Track, elapsedMs: number): MotionState {
  const frames = track.keyframes;
  if (!frames.length) return { x: 0, y: 0, scale: 1, opacity: 1 };
  if (frames.length === 1) return frameState(frames[0]);

  const local = Math.max(0, Math.min(1, elapsedMs / Math.max(track.durationMs, 1)));
  let a = frames[0];
  let b = frames[frames.length - 1];
  for (let i = 0; i < frames.length - 1; i++) {
    if (local >= frames[i].t && local <= frames[i + 1].t) {
      a = frames[i];
      b = frames[i + 1];
      break;
    }
  }
  const span = b.t - a.t;
  const u = span <= 0 ? 1 : EASE_OUT((local - a.t) / span);
  const from = frameState(a);
  const to = frameState(b);
  return {
    x: from.x + (to.x - from.x) * u,
    y: from.y + (to.y - from.y) * u,
    scale: from.scale + (to.scale - from.scale) * u,
    opacity: from.opacity + (to.opacity - from.opacity) * u,
  };
}

function frameState(f: Partial<MotionState> & { t: number }): MotionState {
  return { x: f.x ?? 0, y: f.y ?? 0, scale: f.scale ?? 1, opacity: f.opacity ?? 1 };
}

/** Is this track finished at `elapsedMs` (including its stagger delay)? */
export function trackDone(track: Track, elapsedMs: number): boolean {
  return elapsedMs >= (track.delayMs ?? 0) + track.durationMs;
}

/**
 * Staggered entry tracks for panels that just appeared.
 *
 * Deterministic by construction: the offset is the panel's index in the
 * entered list, so the same decision always produces the same choreography.
 * That is the difference between motion as data and motion as decoration.
 */
export function entryTracks(
  entered: string[],
  options: { staggerMs?: number; durationMs?: number; amplitude?: number } = {},
): Track[] {
  const stagger = options.staggerMs ?? 60;
  const duration = options.durationMs ?? 320;
  const amplitude = options.amplitude ?? 12;
  return entered.map((panelId, i) => ({
    panelId,
    delayMs: i * stagger,
    durationMs: duration,
    amplitude,
    keyframes: [
      { t: 0, y: amplitude, opacity: 0, scale: 0.985 },
      { t: 1, y: 0, opacity: 1, scale: 1 },
    ],
  }));
}

/**
 * Reduced motion: keep the composition, drop the movement.
 *
 * Collapsing to a zero-length track lands on the final keyframe, so the panel
 * still appears where the kernel decided — it just does not travel. This is
 * degradation instead of exclusion, which is why the mask no longer has to
 * drop a whole preset for a motion preference.
 */
export function collapseTracks(tracks: Track[]): Track[] {
  return tracks.map(t => ({ ...t, delayMs: 0, durationMs: 0 }));
}
