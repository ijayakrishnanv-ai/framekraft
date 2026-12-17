/**
 * Framekraft runtime — fine-grained reactivity core (Solid-style owner tree).
 *
 * The kernel is a pure function of (intent, topology, context, geometry) —
 * reactivity is what *feeds* it. This module is the canonical host
 * reactivity, deliberately small but real:
 *
 *   createRoot(fn)      scope boundary; returns a dispose() that tears down
 *                       everything owned inside (effects, nested roots,
 *                       cleanups) — stage.ts calls this from destroy().
 *   createSignal(v)     [read, write] pair; reads inside an effect or memo
 *                       are tracked, writes mark dependents dirty.
 *   createEffect(fn)    re-runs fn whenever a signal it read changed; owns
 *                       whatever it created (nested effects, cleanups) and
 *                       disposes that before each re-run.
 *   createMemo(fn)      cached derived signal; re-computes only when its
 *                       deps change, notifies its own readers once.
 *   onCleanup(fn)       registers fn on the current owner — runs at owner
 *                       disposal and before each effect re-run.
 *   untrack(fn)         read signals without subscribing (e.g. logging).
 *   batch(fn)           coalesce writes; observers flush once at batch end.
 *
 * Scheduling rule: a signal write never synchronously re-enters the kernel.
 * Effects flush in a microtask queue; mountStage further coalesces kernel
 * re-runs through requestAnimationFrame, so one gesture = one Director run
 * even when several signals move together.
 *
 * The legacy `signal()` getter/setter wrapper is kept for StageDefinition
 * compatibility — it is createSignal plus a subscribe() escape hatch.
 */

// ---------------------------------------------------------------- owners

interface Owner {
  owner: Owner | null;
  owned: Owner[];
  cleanups: (() => void)[];
  disposed: boolean;
}

let currentOwner: Owner | null = null;

function makeOwner(parent: Owner | null): Owner {
  const o: Owner = { owner: parent, owned: [], cleanups: [], disposed: false };
  if (parent) parent.owned.push(o);
  return o;
}

function disposeOwner(o: Owner) {
  if (o.disposed) return;
  o.disposed = true;
  for (const fn of [...o.cleanups]) {
    try {
      fn();
    } catch {
      /* a failing cleanup must not block the rest of the teardown */
    }
  }
  o.cleanups.length = 0;
  for (const child of [...o.owned]) disposeOwner(child);
  o.owned.length = 0;
  if (o.owner) {
    const i = o.owner.owned.indexOf(o);
    if (i >= 0) o.owner.owned.splice(i, 1);
  }
}

export interface RootHandle {
  dispose(): void;
}

export function createRoot<T>(fn: (dispose: () => void) => T): T {
  const root = makeOwner(currentOwner);
  const prev = currentOwner;
  currentOwner = root;
  let result: T;
  try {
    result = fn(() => disposeOwner(root));
  } finally {
    currentOwner = prev;
  }
  return result;
}

export function onCleanup(fn: () => void) {
  if (!currentOwner) {
    throw new Error("onCleanup() outside of a reactive owner — wrap in createRoot/createEffect");
  }
  currentOwner.cleanups.push(fn);
}

export function untrack<T>(fn: () => T): T {
  const prev = currentObserver;
  currentObserver = null;
  try {
    return fn();
  } finally {
    currentObserver = prev;
  }
}

// ---------------------------------------------------------------- signals

type Subscriber = { run(): void };

let currentObserver: Subscriber | null = null;

let batchDepth = 0;
const pendingEffects = new Set<EffectImpl>();

interface SignalImpl<T> {
  value: T;
  subscribers: Set<Subscriber>;
}

function readSignal<T>(impl: SignalImpl<T>): T {
  if (currentObserver) {
    impl.subscribers.add(currentObserver);
    (currentObserver as EffectImpl).deps.add(impl as SignalImpl<unknown>);
  }
  return impl.value;
}

function writeSignal<T>(impl: SignalImpl<T>, next: T | ((prev: T) => T)): boolean {
  const resolved = typeof next === "function" ? (next as (prev: T) => T)(impl.value) : next;
  if (Object.is(resolved, impl.value)) return false;
  impl.value = resolved;
  for (const sub of [...impl.subscribers]) sub.run();
  return true;
}

export type SignalReader<T> = () => T;
export type SignalWriter<T> = (value: T | ((prev: T) => T)) => void;

export function createSignal<T>(initial: T): [SignalReader<T>, SignalWriter<T>] {
  const impl: SignalImpl<T> = { value: initial, subscribers: new Set() };
  return [() => readSignal(impl), (next) => void writeSignal(impl, next)];
}

export function batch<T>(fn: () => T): T {
  batchDepth++;
  try {
    return fn();
  } finally {
    batchDepth--;
    if (batchDepth === 0) flushEffects();
  }
}

// ---------------------------------------------------------------- effects

interface EffectImpl extends Subscriber {
  fn(): void;
  owner: Owner;
  deps: Set<SignalImpl<unknown>>;
}

function scheduleEffect(e: EffectImpl) {
  pendingEffects.add(e);
  if (batchDepth === 0) flushEffects();
}

let flushing = false;

function flushEffects() {
  if (flushing) return;
  flushing = true;
  // Effects flush in a microtask so a signal write never synchronously
  // re-enters subscriber code (the kernel-reentrancy rule).
  queueMicrotask(() => {
    try {
      while (pendingEffects.size) {
        const wave = [...pendingEffects];
        pendingEffects.clear();
        for (const e of wave) {
          if (e.owner.disposed) continue;
          executeEffect(e);
        }
      }
    } finally {
      flushing = false;
    }
  });
}

function executeEffect(e: EffectImpl) {
  // Tear down children and cleanups from the previous run, then re-track.
  for (const child of [...e.owner.owned]) disposeOwner(child);
  e.owner.owned.length = 0;
  for (const fn of [...e.owner.cleanups]) {
    try {
      fn();
    } catch {
      /* cleanup errors never block re-execution */
    }
  }
  e.owner.cleanups.length = 0;
  e.deps.clear();
  const prevObserver = currentObserver;
  currentObserver = e as Subscriber;
  const prevOwner = currentOwner;
  currentOwner = e.owner;
  try {
    e.fn();
  } finally {
    currentObserver = prevObserver;
    currentOwner = prevOwner;
  }
}

export interface EffectHandle {
  /** Stop the effect and dispose everything it owns. */
  dispose(): void;
}

export function createEffect(fn: () => void): EffectHandle {
  const owner = makeOwner(currentOwner);
  const impl: EffectImpl = { fn, owner, deps: new Set(), run: () => scheduleEffect(impl) };
  executeEffect(impl);
  return {
    dispose() {
      for (const dep of impl.deps) dep.subscribers.delete(impl);
      impl.deps.clear();
      disposeOwner(owner);
    },
  };
}

export function createMemo<T>(fn: () => T): SignalReader<T> {
  const impl: SignalImpl<T> = { value: undefined as T, subscribers: new Set() };
  let seeded = false;
  createEffect(() => {
    const next = fn();
    // First run only seeds — there are no readers yet, so skip notification.
    if (!seeded) {
      seeded = true;
      impl.value = next;
      return;
    }
    writeSignal(impl, next);
  });
  return () => readSignal(impl);
}

// ---------------------------------------------------------------- legacy API

/**
 * Backwards-compatible getter/setter signal with explicit subscribe() —
 * the shape StageDefinition code and the reference console already use.
 * New code should prefer createSignal/createEffect.
 */
export interface Signal<T> {
  (): T;
  set(value: T | ((prev: T) => T)): void;
  subscribe(fn: (value: T) => void): () => void;
}

export function signal<T>(initial: T): Signal<T> {
  const impl: SignalImpl<T> = { value: initial, subscribers: new Set() };
  const read = (() => readSignal(impl)) as Signal<T>;
  read.set = (next: T | ((prev: T) => T)) => void writeSignal(impl, next);
  read.subscribe = (fn: (value: T) => void) => {
    const sub: Subscriber = { run: () => fn(impl.value) };
    impl.subscribers.add(sub);
    return () => impl.subscribers.delete(sub);
  };
  return read;
}

export function effect(run: () => void): () => void {
  const handle = createEffect(run);
  return () => handle.dispose();
}
