// @vitest-environment jsdom
/**
 * Choreography engine — the sealed plan, sampled.
 *
 * Motion is data here: per-panel keyframes with a stagger offset, sealed into
 * the decision. The runtime samples it; nothing is authored imperatively and
 * nothing depends on a timer, so the same decision always moves the same way.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  collapseTracks, entryTracks, flushSync, mountStage, planMorph, sampleTrack, trackDone,
} from "../src/index";
import type { LayoutPanel, Track } from "../src/index";
import { BUILTIN_PRESETS, defineStage } from "../src/index";

const track: Track = {
  panelId: "p",
  delayMs: 0,
  durationMs: 320,
  amplitude: 12,
  keyframes: [
    { t: 0, y: 12, opacity: 0, scale: 0.98 },
    { t: 1, y: 0, opacity: 1, scale: 1 },
  ],
};

describe("track sampling", () => {
  it("starts at the first keyframe and ends exactly at the last", () => {
    const start = sampleTrack(track, 0);
    expect(start.y).toBe(12);
    expect(start.opacity).toBe(0);
    const end = sampleTrack(track, 320);
    expect(end.y).toBe(0);
    expect(end.opacity).toBe(1);
    expect(end.scale).toBe(1);
  });

  it("moves monotonically in between", () => {
    const mid = sampleTrack(track, 160);
    expect(mid.y).toBeGreaterThan(0);
    expect(mid.y).toBeLessThan(12);
    expect(mid.opacity).toBeGreaterThan(0);
    expect(mid.opacity).toBeLessThan(1);
  });

  it("clamps past the end instead of overshooting", () => {
    expect(sampleTrack(track, 10_000).y).toBe(0);
    expect(sampleTrack(track, -50).y).toBe(12);
  });

  it("knows when it is done, including its stagger delay", () => {
    const delayed: Track = { ...track, delayMs: 120 };
    expect(trackDone(delayed, 100)).toBe(false);
    expect(trackDone(delayed, 440)).toBe(true);
  });
});

describe("choreography plans", () => {
  it("staggers entered panels deterministically by index", () => {
    const tracks = entryTracks(["a", "b", "c"]);
    expect(tracks.map(t => t.panelId)).toEqual(["a", "b", "c"]);
    expect(tracks.map(t => t.delayMs)).toEqual([0, 60, 120]);
    // same input, same plan — this is what seals
    expect(entryTracks(["a", "b", "c"])).toEqual(tracks);
  });

  it("collapses to zero duration for reduced motion, keeping the end state", () => {
    const collapsed = collapseTracks(entryTracks(["a", "b"]));
    expect(collapsed.every(t => t.durationMs === 0 && t.delayMs === 0)).toBe(true);
    expect(collapsed[0].keyframes.at(-1)).toEqual({ t: 1, y: 0, opacity: 1, scale: 1 });
  });

  it("planMorph emits entry tracks for panels that appeared", () => {
    const previous: LayoutPanel[] = [];
    const next = [{ id: "x" }, { id: "y" }] as unknown as LayoutPanel[];
    const plan = planMorph(previous, next);
    expect(plan.entered).toEqual(["x", "y"]);
    expect(plan.tracks.map(t => t.delayMs)).toEqual([0, 60]);
  });
});

describe("reduced motion in the runtime", () => {
  let host: HTMLElement;
  let stage: ReturnType<typeof mountStage> | null = null;

  beforeEach(() => {
    document.body.innerHTML = '<div id="stage"></div>';
    host = document.getElementById("stage") as HTMLElement;
  });

  afterEach(() => {
    stage?.destroy();
    stage = null;
  });

  it("writes no transform when the context asks for reduced motion", () => {
    stage = mountStage(host, defineStage({
      name: "reduced",
      catalog: BUILTIN_PRESETS,
      initial: {
        intent: { monitoring: 0.9, informational: 0.35 },
        topology: { series: 0.9, scalar: 0.7, list: 0.6, table: 0.4 },
        context: { reducedMotion: 1 },
      },
      data: { "ops-kpis": { items: [{ label: "A", value: "1" }] } },
    }));
    flushSync();
    const bodies = [...document.querySelectorAll<HTMLElement>(".fw-panel-body")];
    expect(bodies.length).toBeGreaterThan(0);
    expect(bodies.every(b => !b.style.transform || b.style.transform === "")).toBe(true);
  });
});
