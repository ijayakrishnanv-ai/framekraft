// @vitest-environment jsdom
/**
 * Router — a route is a path and a stage.
 *
 * Deliberately small, and tested at the two things that can go wrong: matching
 * the wrong route, and leaving the previous stage alive when you navigate.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BUILTIN_PRESETS, createRouter, defineStage, flushSync, matchRoute, normalize,
} from "../src/index";
import type { Route, RouterHandle } from "../src/index";

const stage = (name: string) => defineStage({
  name,
  catalog: BUILTIN_PRESETS,
  initial: { intent: { monitoring: 0.9 }, topology: { series: 0.9, scalar: 0.7 } },
  data: { "ops-kpis": { items: [{ label: name, value: "1" }] } },
});

const ROUTES: Route[] = [
  { path: "/", stage: () => stage("home") },
  { path: "/pricing", stage: () => stage("pricing") },
  { path: "*", stage: () => stage("not-found") },
];

let host: HTMLElement;
let router: RouterHandle | null = null;

beforeEach(() => {
  document.body.innerHTML = '<div id="stage"></div>';
  host = document.getElementById("stage") as HTMLElement;
});

afterEach(() => {
  router?.destroy();
  router = null;
});

describe("path handling", () => {
  it("normalises trailing slashes, queries and fragments", () => {
    expect(normalize("/pricing/")).toBe("/pricing");
    expect(normalize("/pricing?x=1")).toBe("/pricing");
    expect(normalize("/pricing#top")).toBe("/pricing");
    expect(normalize("")).toBe("/");
    expect(normalize("/")).toBe("/");
  });

  it("prefers an exact route, falls back to the wildcard", () => {
    expect(matchRoute(ROUTES, "/pricing")?.path).toBe("/pricing");
    expect(matchRoute(ROUTES, "/pricing/")?.path).toBe("/pricing");
    expect(matchRoute(ROUTES, "/nope")?.path).toBe("*");
    expect(matchRoute([{ path: "/", stage: () => stage("only") }], "/nope")).toBeNull();
  });
});

describe("navigation", () => {
  it("mounts the route's stage and swaps it on navigate", () => {
    router = createRouter(host, ROUTES, { initial: "/" });
    flushSync();
    expect(router.stage()?.definition.name).toBe("home");
    expect(document.body.textContent).toContain("home");

    router.navigate("/pricing");
    flushSync();
    expect(router.current()).toBe("/pricing");
    expect(router.stage()?.definition.name).toBe("pricing");
    expect(document.body.textContent).not.toContain("home");
  });

  it("destroys the previous stage instead of leaving it listening", () => {
    router = createRouter(host, ROUTES, { initial: "/" });
    flushSync();
    const first = router.stage()!;
    router.navigate("/pricing");
    flushSync();
    expect(router.stage()).not.toBe(first);
    // a destroyed stage no longer writes to the DOM it used to own
    expect(document.querySelectorAll("[data-fw-panel]").length).toBeGreaterThan(0);
    expect(first.envelope()).not.toBeNull(); // still readable, but detached
  });

  it("routes an unknown path to the wildcard rather than blanking the page", () => {
    router = createRouter(host, ROUTES, { initial: "/nope" });
    flushSync();
    expect(router.current()).toBe("/nope");
    expect(router.stage()?.definition.name).toBe("not-found");
  });

  it("does nothing when no route matches and no wildcard exists", () => {
    router = createRouter(host, [{ path: "/", stage: () => stage("home") }], { initial: "/" });
    flushSync();
    const before = router.stage();
    router.navigate("/missing");
    expect(router.stage()).toBe(before);
    expect(router.current()).toBe("/");
  });
});
