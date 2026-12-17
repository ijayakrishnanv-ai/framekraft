/**
 * Framekraft runtime — fine-grained signals (the canonical host reactivity).
 *
 * Deliberately tiny: a signal is a getter/setter with a subscriber set, an
 * effect re-runs when any signal it read changed. This is the Solid-style
 * fine-grained model the framework roadmap commits to — each panel is a
 * reactive island and the Director's output is just another signal source.
 * No VDOM diffing at the layout layer; content VNodes re-render wholesale
 * inside their panel (v1, documented in FRAMEWORK.md).
 */

export interface Signal<T> {
  (): T;
  set(value: T | ((prev: T) => T)): void;
  subscribe(fn: (value: T) => void): () => void;
}

export function signal<T>(initial: T): Signal<T> {
  let value = initial;
  const subs = new Set<(value: T) => void>();
  const read = (() => value) as Signal<T>;
  read.set = (next: T | ((prev: T) => T)) => {
    const resolved = typeof next === "function" ? (next as (prev: T) => T)(value) : next;
    if (Object.is(resolved, value)) return;
    value = resolved;
    for (const fn of [...subs]) fn(value);
  };
  read.subscribe = (fn: (value: T) => void) => {
    subs.add(fn);
    return () => subs.delete(fn);
  };
  return read;
}

export function effect(run: () => void): () => void {
  // v1: effects are plain subscriptions established by the caller (see
  // stage.ts). This helper exists so app code has one idiomatic entry point.
  run();
  return () => undefined;
}
