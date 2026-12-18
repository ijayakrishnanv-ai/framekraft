/**
 * Framekraft runtime — reactivity core (owner tree) contract tests.
 *
 * The plan called effect() a no-op stub; these tests pin the real behavior:
 * dependency-tracked re-runs, disposal (createRoot/createEffect/onCleanup),
 * memo caching, batching, and the no-synchronous-reentrancy rule.
 */

import { describe, expect, it, vi } from "vitest";
import { batch, createEffect, createMemo, createRoot, createSignal, flushSync, onCleanup, untrack } from "../src/runtime/signal";

const tick = () => new Promise<void>(resolve => queueMicrotask(() => resolve()));

describe("createSignal / createEffect", () => {
  it("re-runs the effect when a read signal changes", async () => {
    const [count, setCount] = createSignal(0);
    const seen: number[] = [];
    createEffect(() => {
      seen.push(count());
    });
    expect(seen).toEqual([0]);
    setCount(1);
    setCount(2);
    await tick();
    expect(seen).toEqual([0, 2]); // microtask coalescing: one flush for both writes
  });

  it("does not re-run when an unrelated signal changes", async () => {
    const [a, setA] = createSignal(0);
    const [b, setB] = createSignal(0);
    const fn = vi.fn(() => {
      void a();
    });
    createEffect(fn);
    const calls = fn.mock.calls.length;
    setB(1);
    await tick();
    expect(fn.mock.calls.length).toBe(calls);
  });

  it("a signal write never synchronously re-enters the effect", async () => {
    const [a, setA] = createSignal(0);
    let reentered = false;
    createEffect(() => {
      a();
      reentered = true;
    });
    reentered = false;
    setA(1);
    expect(reentered).toBe(false); // flush is deferred to a microtask
    await tick();
    expect(reentered).toBe(true);
  });

  it("untrack reads without subscribing", async () => {
    const [a, setA] = createSignal(0);
    const [b, setB] = createSignal(0);
    const fn = vi.fn(() => {
      void a();
      untrack(() => b());
    });
    createEffect(fn);
    const calls = fn.mock.calls.length;
    setB(1);
    await tick();
    expect(fn.mock.calls.length).toBe(calls);
    setA(1);
    await tick();
    expect(fn.mock.calls.length).toBe(calls + 1);
  });
});

describe("flushSync", () => {
  it("drains pending effects synchronously (prerenderer determinism)", () => {
    const [a, setA] = createSignal(0);
    const seen: number[] = [];
    createEffect(() => {
      seen.push(a());
    });
    seen.length = 0;
    setA(42);
    expect(seen).toEqual([]); // still deferred
    flushSync();
    expect(seen).toEqual([42]); // now drained, no microtask wait
  });
});

describe("batch", () => {
  it("coalesces multiple writes into one effect run", async () => {
    const [a, setA] = createSignal(0);
    const [b, setB] = createSignal(0);
    const fn = vi.fn(() => {
      void a();
      void b();
    });
    createEffect(fn);
    batch(() => {
      setA(1);
      setB(1);
    });
    await tick();
    expect(fn.mock.calls.length).toBe(2); // initial + one batched re-run
  });
});

describe("createMemo", () => {
  it("recomputes only when deps change and notifies readers once", async () => {
    const [a, setA] = createSignal(2);
    const [b, setB] = createSignal(3);
    const compute = vi.fn(() => a() * b());
    const sum = createMemo(compute);
    const seen: number[] = [];
    createEffect(() => {
      seen.push(sum());
    });
    expect(seen).toEqual([6]);
    setA(4);
    await tick();
    expect(seen).toEqual([6, 12]);
    setB(5);
    setB(6);
    await tick();
    expect(seen).toEqual([6, 12, 24]);
    expect(compute.mock.calls.length).toBe(3);
  });
});

describe("owner tree", () => {
  it("createRoot dispose tears down effects and cleanups", async () => {
    const [a, setA] = createSignal(0);
    const cleanup = vi.fn();
    const fn = vi.fn(() => {
      void a();
    });
    let dispose!: () => void;
    createRoot((d) => {
      dispose = d;
      createEffect(fn);
      onCleanup(cleanup);
    });
    const calls = fn.mock.calls.length;
    dispose();
    setA(1);
    await tick();
    expect(fn.mock.calls.length).toBe(calls);
    expect(cleanup).toHaveBeenCalledOnce();
  });

  it("effect dispose unsubscribes from all signals", async () => {
    const [a, setA] = createSignal(0);
    const fn = vi.fn(() => {
      void a();
    });
    const handle = createEffect(fn);
    handle.dispose();
    const calls = fn.mock.calls.length;
    setA(1);
    await tick();
    expect(fn.mock.calls.length).toBe(calls);
  });

  it("nested effects created inside a re-running effect are disposed before re-run", async () => {
    const [outer, setOuter] = createSignal(0);
    const [inner, setInner] = createSignal(0);
    const innerRuns: number[] = [];
    createEffect(() => {
      const stamp = outer();
      createEffect(() => {
        innerRuns.push(stamp * 100 + inner());
      });
    });
    expect(innerRuns).toEqual([0]);
    setInner(1);
    await tick();
    expect(innerRuns).toEqual([0, 1]);
    setOuter(1);
    await tick();
    // The inner effect from the first run must not see the inner() write.
    setInner(2);
    await tick();
    expect(innerRuns).toEqual([0, 1, 101, 102]);
  });

  it("onCleanup outside an owner throws", () => {
    expect(() => onCleanup(() => {})).toThrow();
  });
});
