/**
 * Framekraft runtime — StageRuntime (the canonical host), v0.3.
 *
 * The renderer split that defines the framework:
 *
 *   GEOMETRY  applyOutput writes only style.left/top/width/height/zIndex on
 *             EXISTING panel nodes — the only layout write there is.
 *   CONTENT   each panel's body mounts ONCE and updates in place through
 *             keyed reconciliation (vdom.ts). Nothing under an input's feet
 *             is ever destroyed on an intent change — focus, caret and
 *             selection survive, by construction, across any number of
 *             decisions (the Phase 1 exit test proves it over 1,000).
 *
 * RESUME: if the document carries a prerendered v2 envelope
 * (window.__FRAMEKRAFT__.envelope from `framekraft build`), verify its seal
 * and paint the sealed decision's PROJECTION — without re-running the kernel.
 * RECOMPUTE: when intent/topology/context signals change, re-run the Director
 * and FLIP-morph; panels keep stable ids and DOM nodes across presets.
 *
 * Reactivity: createSignal/createEffect only — the legacy signal()/effect()
 * API is deleted (Phase 1 ends with one reactivity model, not two).
 */

import { zeroContext, zeroData, zeroIntent } from "../core/axes";
import { BUILTIN_PRESETS, DEFAULT_PALETTE } from "../core/catalog";
import { builtinPropRegistry } from "../registry/builtin";
import type { PropDecl, PropRegistry } from "../registry/prop";
import { resolveRenderer } from "../registry/resolve";
import type { DataSource } from "../data/source";
import { layoutDivergence, type MeasuredBox } from "./layout-check";
import { playTracks } from "./motion";
import { defaultDirectorInput, runDirector } from "../core/director";
import { projectGeometry, sealEnvelope, verifyEnvelope } from "../core/envelope";
import type { Envelope } from "../core/types";
import type {
  ContextVector,
  DataVector,
  DirectorInput,
  IntentVector,
  LayoutPanel,
  PaletteDefinition,
  PanelKind,
  PresetDefinition,
} from "../core/types";
import { createEffect, createRoot, createSignal, onCleanup } from "./signal";
import { applyPalette } from "./theme";
import { hydrate, reconcile, render, type VChild } from "./vdom";

type DirectorResult = ReturnType<typeof runDirector>;

export interface PanelCtx {
  panel: LayoutPanel;
  content: unknown;
  palette: PaletteDefinition;
  stage: StageHandle;
  /**
   * Re-render THIS panel's content, and nothing else. A prop that owns mutable
   * state — a form with validation errors, a table with a sort — uses this
   * instead of touching the stage, which would re-run the kernel for a change
   * the kernel does not care about.
   */
  refresh?: () => void;
}

export type PanelRenderer = (ctx: PanelCtx) => VChild;

export interface StageDefinition {
  name: string;
  catalog: PresetDefinition[];
  initial: { intent: IntentVector; topology: DataVector; context: ContextVector };
  chips: { label: string; intent: Partial<IntentVector>; context?: Partial<ContextVector> }[];
  data: Record<string, unknown>;
  /** Optional data engine. When present, records arrive asynchronously. */
  source?: DataSource;
  /** Let the source's topology drive the decision (default true). */
  deriveTopology: boolean;
  renderers: Partial<Record<PanelKind | (string & {}), PanelRenderer>>;
  /** The prop registry this stage renders through. */
  registry: PropRegistry;
  palette: PaletteDefinition;
  temperature: number;
}

export interface DefineStageOptions {
  name: string;
  catalog?: PresetDefinition[];
  initial: {
    intent: Partial<IntentVector>;
    topology: Partial<DataVector>;
    context?: Partial<ContextVector>;
  };
  chips?: StageDefinition["chips"];
  data?: Record<string, unknown>;
  /** Optional data engine — records resolve at mount and on demand. */
  source?: DataSource;
  /** Let the source's derived topology drive the kernel (default true). */
  deriveTopology?: boolean;
  /** Stage-local renderers. Optional: the prop registry supplies the built-ins. */
  renderers?: StageDefinition["renderers"];
  /** Extra prop declarations, merged over the built-ins. */
  props?: PropDecl[];
  palette?: Partial<PaletteDefinition>;
  temperature?: number;
}

/** What a user stage file exports. */
export function defineStage(options: DefineStageOptions): StageDefinition {
  return {
    name: options.name,
    catalog: options.catalog ?? BUILTIN_PRESETS,
    initial: {
      intent: { ...zeroIntent(), ...options.initial.intent },
      topology: { ...zeroData(), ...options.initial.topology },
      context: { ...zeroContext(), ...options.initial.context },
    },
    chips: options.chips ?? [],
    data: options.data ?? {},
    source: options.source,
    deriveTopology: options.deriveTopology ?? true,
    renderers: options.renderers ?? {},
    registry: buildRegistry(options.props),
    palette: { ...DEFAULT_PALETTE, ...options.palette },
    temperature: options.temperature ?? 0.5,
  };
}

/** Build the stage's registry: the framework's props, plus this stage's own. */
function buildRegistry(extra?: PropDecl[]): PropRegistry {
  const registry = builtinPropRegistry();
  for (const decl of extra ?? []) registry.register(decl);
  return registry;
}

/** A renderer that threw. Recorded, never swallowed. */
export interface PanelFailure {
  panelId: string;
  kind: string;
  message: string;
  /** Which renderer threw: the panel's own, or the fallback. */
  stage: "panel" | "fallback";
}

export interface StageDebug {
  panelNode(id: string): HTMLElement | null;
  panelIds(): string[];
  /** Every renderer failure this stage has seen, oldest first. */
  failures(): PanelFailure[];
}

export interface StageHandle {
  definition: StageDefinition;
  setIntent(partial: Partial<IntentVector>): void;
  setTopology(partial: Partial<DataVector>): void;
  setContext(partial: Partial<ContextVector>): void;
  envelope(): Envelope | null;
  /** Force a re-run; returns the new envelope hash. */
  rerun(): string | null;
  /** Renderer failures — a broken prop must not take the page with it. */
  failures(): PanelFailure[];
  /** Test/audit surface: DOM access without layout thrash. */
  __debug: StageDebug;
  /** Tear the stage down: dispose every effect and cleanup, remove the DOM. */
  destroy(): void;
}

const ZONE_Z: Record<string, number> = { Z0: 1, Z1: 2, Z2: 3, Z3: 4, Z4: 5 };

interface FramekraftGlobal {
  __FRAMEKRAFT__?: { envelope?: Envelope };
  __framekraft?: unknown;
}

/** What identifies a panel's content: same key ⇒ same render, skip the write. */
function contentKeyOf(panel: LayoutPanel, dataRevision: number, panelRevision = 0): string {
  // The revision is what lets a data source update content without breaking
  // the "mount once" contract: same panel, same contentKey, new records ⇒ one
  // re-render, not a re-render on every kernel run.
  return `${panel.id}|${panel.kind}|${panel.contentKey}|${dataRevision}|${panelRevision}`;
}

export function mountStage(mount: HTMLElement, def: StageDefinition): StageHandle {
  // Hydration: `framekraft build` prerenders .fw-root into #stage. When the
  // embedded envelope verifies, attach to the EXISTING DOM (replacements
  // counted; non-zero fails in dev) instead of building a second root.
  const prerendered = (globalThis as FramekraftGlobal).__FRAMEKRAFT__?.envelope;
  const existingRoot = mount.querySelector<HTMLElement>(":scope > .fw-root");
  let preRoot: HTMLElement | null = null;
  let preEnvelope: Envelope | null = null;
  if (existingRoot && prerendered && verifyEnvelope(prerendered)) {
    preRoot = existingRoot;
    preEnvelope = prerendered;
  } else if (existingRoot) {
    existingRoot.remove(); // stale or tampered prerender — rebuild fresh
  }

  const root = preRoot ?? document.createElement("div");
  if (!preRoot) {
    root.className = "fw-root";
    mount.appendChild(root);
  }
  applyPalette(root, def.palette);

  // Records are mutable: a data source replaces them and bumps the revision,
  // which changes each panel's content identity exactly once per update.
  const failures: PanelFailure[] = [];
  /** Per-panel content revision — bumped by PanelCtx.refresh(). */
  const panelRevisions = new Map<string, number>();
  let dataRef: Record<string, unknown> = { ...def.data };
  let dataRevision = 0;

  const [u, setU] = createSignal<IntentVector>({ ...def.initial.intent });
  const [d, setD] = createSignal<DataVector>({ ...def.initial.topology });
  const [c, setC] = createSignal<ContextVector>({ ...def.initial.context });
  /** Reduced motion from the context vector OR the platform preference. */
  const prefersReducedMotion = () => {
    if (c().reducedMotion >= 0.6) return true;
    return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  };

  const panelsEl = root.querySelector<HTMLElement>(":scope > .fw-stage") ?? document.createElement("div");
  if (!panelsEl.parentElement) {
    panelsEl.className = "fw-stage";
    root.appendChild(panelsEl);
  }

  // Percent rects resolve against the STAGE element, so the projection must
  // measure the stage. Measuring the root (or the mount) while the stage is
  // shorter by the chips bar made every grown panel render below its intrinsic
  // minimum — a panel told it had 140px rendered at 103.
  const stageBox = () => ({
    width: panelsEl.clientWidth || root.clientWidth || mount.clientWidth || 1280,
    height: panelsEl.clientHeight || root.clientHeight || mount.clientHeight || 800,
  });
  const [geom, setGeom] = createSignal<{ width: number; height: number }>(stageBox());

  /**
   * A renderer that throws is a broken prop, not a broken page. Catch it,
   * substitute the fallback prop, and record what happened — an error boundary
   * that silently swallows is as bad as one that crashes.
   */
  const safeRender = (
    panel: LayoutPanel,
    handle: StageHandle,
  ): { vchild: VChild; failure: PanelFailure | null } => {
    const renderer = resolveRenderer(def, panel.kind);
    const ctx = {
      panel,
      content: dataRef[panel.contentKey],
      palette: def.palette,
      stage: handle,
      refresh: () => {
        panelRevisions.set(panel.id, (panelRevisions.get(panel.id) ?? 0) + 1);
        paintPanelContent(panel, handle);
      },
    };
    try {
      const vchild = renderer
        ? renderer(ctx)
        : ({ type: "p", props: {}, children: [`No renderer for kind "${panel.kind}".`] } as VChild);
      return { vchild, failure: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const failure: PanelFailure = { panelId: panel.id, kind: panel.kind, message, stage: "panel" };
      const fallback = resolveRenderer(def, "__fallback");
      let vchild: VChild;
      try {
        vchild = fallback
          ? fallback(ctx)
          : ({ type: "p", props: {}, children: [`Renderer for "${panel.kind}" failed: ${message}`] } as VChild);
      } catch (fallbackErr) {
        failure.stage = "fallback";
        vchild = {
          type: "p",
          props: {},
          children: [`Renderer for "${panel.kind}" failed: ${message}`],
        } as VChild;
        console.error("[framekraft] fallback renderer also failed:", fallbackErr);
      }
      failures.push(failure);
      console.error(`[framekraft] renderer for "${panel.kind}" threw — panel "${panel.id}" substituted:`, message);
      return { vchild, failure };
    }
  };

  /**
   * Dev-only: does the DOM agree with the decision? A panel rendered short,
   * offset or resized is the class of bug that clipping hides. Cheap enough to
   * leave on outside production.
   */
  const checkLayout = (layout: LayoutPanel[]) => {
    if (typeof process !== "undefined" && process.env?.NODE_ENV === "production") return;
    const measured = new Map<string, MeasuredBox>();
    const parent = panelsEl.getBoundingClientRect();
    for (const panel of layout) {
      const el = panelsEl.querySelector<HTMLElement>(`[data-fw-panel="${panel.id}"]`);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      measured.set(panel.id, { x: r.left - parent.left, y: r.top - parent.top, w: r.width, h: r.height });
    }
    const drift = layoutDivergence(layout, stageBox(), measured);
    if (drift.length) {
      console.warn("[framekraft] layout divergence — the DOM disagrees with the decision:", drift);
    }
  };

  let currentLayout: LayoutPanel[] = [];
  let currentEnvelope: Envelope | null = null;
  let lastHash: string | null = null;
  let resumed = false;
  let hydrationReplacements = 0;

  /** Per-panel content state: mounted once, reconciled after. */
  const contentState = new Map<string, { key: string; vchild: VChild; body: HTMLElement }>();

  function buildInput(): DirectorInput {
    return defaultDirectorInput({
      u: u(),
      d: d(),
      c: c(),
      temperature: def.temperature,
      session: { blacklist: [], forcePresetId: null, canvasVersion: 1 },
      catalog: def.catalog,
    });
  }

  function panelNode(panel: LayoutPanel): HTMLElement {
    let node = panelsEl.querySelector<HTMLElement>(`[data-fw-panel="${panel.id}"]`);
    if (node) return node;
    node = document.createElement("section");
    node.className = "fw-panel";
    node.dataset.fwPanel = panel.id;
    const body = document.createElement("div");
    body.className = "fw-panel-body";
    node.appendChild(body);
    panelsEl.appendChild(node);
    return node;
  }

  /**
   * Content mounts once: the first time a panel appears we render into its
   * body; afterwards the SAME body node is updated by reconciliation, and if
   * the panel's content identity (id|kind|contentKey) is unchanged we skip
   * the write entirely. Geometry is applied to the panel node only.
   */
  function paintPanelContent(panel: LayoutPanel, handle: StageHandle) {
    const node = panelNode(panel);
    let body = node.querySelector<HTMLElement>(".fw-panel-body");
    if (!body) {
      body = document.createElement("div");
      body.className = "fw-panel-body";
      node.appendChild(body);
    }
    const key = contentKeyOf(panel, dataRevision, panelRevisions.get(panel.id) ?? 0);
    const state = contentState.get(panel.id);
    if (state && state.key === key) return; // content identity unchanged — hands off

    const { vchild } = safeRender(panel, handle);

    if (state) {
      reconcile(body, toChildArray(state.vchild), toChildArray(vchild));
      state.key = key;
      state.vchild = vchild;
    } else {
      body.replaceChildren(render(vchild));
      contentState.set(panel.id, { key, vchild, body });
    }
  }

  function toChildArray(vchild: VChild): VChild[] {
    if (vchild === null || vchild === undefined || typeof vchild === "boolean") return [];
    return [vchild];
  }

  function dropPanel(id: string) {
    contentState.delete(id);
  }

  function positionPanel(node: HTMLElement, panel: LayoutPanel) {
    const r = panel.rect;
    const s = node.style;
    s.left = `${r.x}%`;
    s.top = `${r.y}%`;
    s.width = `${r.w}%`;
    s.height = `${r.h}%`;
    s.zIndex = String(ZONE_Z[panel.zone] ?? 2);
  }

  function applyLayout(layout: LayoutPanel[], flip: boolean, handle: StageHandle) {
    const before = new Map<string, DOMRect>();
    if (flip) {
      for (const node of panelsEl.querySelectorAll<HTMLElement>("[data-fw-panel]")) {
        before.set(node.dataset.fwPanel ?? "", node.getBoundingClientRect());
      }
    }

    const nextIds = new Set(layout.map(p => p.id));
    for (const node of [...panelsEl.querySelectorAll<HTMLElement>("[data-fw-panel]")]) {
      const id = node.dataset.fwPanel ?? "";
      if (!nextIds.has(id)) {
        node.classList.add("fw-exit");
        dropPanel(id);
        setTimeout(() => node.remove(), 240);
      }
    }

    for (const panel of layout) {
      const node = panelNode(panel);
      node.classList.remove("fw-enter");
      positionPanel(node, panel);
      paintPanelContent(panel, handle);
    }
    currentLayout = layout;

    if (flip) {
      for (const p of layout) {
        if (!before.has(p.id)) continue;
        const node = panelsEl.querySelector<HTMLElement>(`[data-fw-panel="${p.id}"]`);
        const first = before.get(p.id);
        if (!node || !first) continue;
        const last = node.getBoundingClientRect();
        const dx = first.left - last.left;
        const dy = first.top - last.top;
        const sx = first.width / Math.max(last.width, 1);
        const sy = first.height / Math.max(last.height, 1);
        node.style.transition = "none";
        node.style.transformOrigin = "top left";
        node.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
        void node.getBoundingClientRect(); // reflow: commit the inverted state
        node.style.transition = "";
        node.style.transform = "";
      }
      for (const p of layout) {
        if (!before.has(p.id)) {
          panelsEl.querySelector(`[data-fw-panel="${p.id}"]`)?.classList.add("fw-enter");
        }
      }
    }
  }

  const handle: StageHandle = {
    definition: def,
    setIntent(partial) {
      setU(prev => ({ ...prev, ...partial }));
    },
    setTopology(partial) {
      setD(prev => ({ ...prev, ...partial }));
    },
    setContext(partial) {
      setC(prev => ({ ...prev, ...partial }));
    },
    envelope() {
      return currentEnvelope;
    },
    rerun() {
      const input = buildInput();
      const output = runDirector(input, {
        previous: currentLayout,
        stage: geom(),
        propMins: def.registry.minimums(),
      });
      lastHash = output.envelopeHash;
      // Chain the session log: each rerun seals after the previous hash.
      currentEnvelope = { ...sealEnvelope(output.decision, currentEnvelope?.hash ?? null), geometry: output.geometry };
      const nextLayout = layoutFrom(output);
      applyLayout(nextLayout, true, handle);
      // Choreography: the sealed plan, executed. Reduced motion collapses the
      // tracks to their end state instead of dropping the composition.
      playTracks(panelsEl, output.morph.tracks, { reducedMotion: prefersReducedMotion() });
      // Measure after the frame commits. Checking synchronously catches the
      // layout mid-reflow and reports drift that is about to disappear — a
      // flaky gate teaches people to re-run until it passes.
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => checkLayout(nextLayout));
      else queueMicrotask(() => checkLayout(nextLayout));
      publishDebug(output);
      return output.envelopeHash;
    },
    failures: () => [...failures],
    __debug: {
      failures: () => [...failures],
      panelNode(id) {
        return panelsEl.querySelector<HTMLElement>(`[data-fw-panel="${id}"]`);
      },
      panelIds() {
        return [...panelsEl.querySelectorAll<HTMLElement>("[data-fw-panel]")].map(n => n.dataset.fwPanel ?? "");
      },
    },
    destroy() {
      disposed = true;
      disposeStage?.();
      disposeStage = null;
      root.remove();
    },
  };

  function publishDebug(output: DirectorResult | null) {
    const g = globalThis as FramekraftGlobal;
    g.__framekraft = {
      name: def.name,
      resumed,
      envelopeHash: lastHash,
      selectedId: output?.decision.selectedId ?? currentEnvelope?.decision.selectedId ?? null,
      panelCount: currentLayout.length,
      replacements: hydrationReplacements,
      rerun: () => handle.rerun(),
      get envelope() {
        return currentEnvelope;
      },
    };
  }

  // 1) Resume: hydrate the prerendered DOM against the sealed decision.
  if (preEnvelope) {
    // Seed from the records the prerender actually rendered with: hydration
    // must produce the same vnodes the server did, or every panel counts as a
    // replacement.
    if (preEnvelope.seed?.records) {
      dataRef = { ...dataRef, ...preEnvelope.seed.records };
    }
    const projection = projectGeometry(preEnvelope.decision, geom(), undefined, def.registry.minimums());
    const layout = layoutFromProjection(preEnvelope.decision, projection);
    let replacements = 0;
    // A panel the client projection dropped was still in the prerendered DOM.
    // Leaving it there paints the panel the solver refused to place, on top of
    // the ones it kept.
    const keep = new Set(layout.map(p => p.id));
    for (const node of [...panelsEl.querySelectorAll<HTMLElement>("[data-fw-panel]")]) {
      if (!keep.has(node.dataset.fwPanel ?? "")) node.remove();
    }
    for (const panel of layout) {
      let node = panelsEl.querySelector<HTMLElement>(`[data-fw-panel="${panel.id}"]`);
      let created = false;
      if (!node) {
        node = document.createElement("section");
        node.className = "fw-panel";
        node.dataset.fwPanel = panel.id;
        panelsEl.appendChild(node);
        created = true;
      }
      positionPanel(node, panel);
      let body = node.querySelector<HTMLElement>(".fw-panel-body");
      if (!body) {
        body = document.createElement("div");
        body.className = "fw-panel-body";
        node.appendChild(body);
      }
      const key = contentKeyOf(panel, dataRevision, panelRevisions.get(panel.id) ?? 0);
      const { vchild } = safeRender(panel, handle);
      // hydrate(mount, node) expects mount to BE the node the vnode renders
      // (same contract as the unit test: firstElementChild ↔ vnode). The
      // renderer's root corresponds to the body's first element child.
      const pre = body.firstElementChild as HTMLElement | null;
      if (pre && vchild !== null && vchild !== undefined && typeof vchild !== "boolean") {
        const result = hydrate(pre, vchild);
        replacements += result.replacements + (created ? 1 : 0);
      } else {
        body.replaceChildren(render(vchild));
        replacements += 1; // prerendered content missing — had to create it
      }
      contentState.set(panel.id, { key, vchild, body });
    }
    currentLayout = layout;
    currentEnvelope = { ...preEnvelope, geometry: projection };
    lastHash = preEnvelope.hash;
    resumed = true;
    if (replacements > 0) {
      // Dev gate: hydration must replace NOTHING — a non-zero count means the
      // prerender and the client templates diverged, and the promise of zero
      // lost state is broken.
      console.error(`[framekraft] hydration replaced ${replacements} node(s) — prerender/client template mismatch`);
    }
    hydrationReplacements = replacements;
  } else {
    handle.rerun();
  }
  publishDebug(null);

  // 1a) Re-measure after layout. The first paint runs before the browser has
  // laid the stage out, so `stageBox()` can be a fallback; without this, every
  // percentage is computed against the wrong height and grown panels render
  // short. One deferred re-read, then the normal effect takes over.
  const remeasure = () => {
    const box = stageBox();
    if (Math.abs(box.width - geom().width) > 1 || Math.abs(box.height - geom().height) > 1) {
      setGeom(box);
    }
  };
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(remeasure);
  else queueMicrotask(remeasure);

  // 1b) Data engine: resolve the source, then let its topology drive the next
  // decision. This is the one place a decision depends on data — and it stays
  // deterministic because the resolved vectors are what get sealed.
  let disposed = false;
  if (def.source) {
    void def.source
      .resolve({ intent: u(), context: c() })
      .then(result => {
        if (disposed) return;
        dataRef = result.records;
        dataRevision += 1;
        if (def.deriveTopology) setD(result.topology);
        else handle.rerun();
      })
      .catch(err => {
        if (disposed) return;
        console.error(`[framekraft] data source "${def.source?.id}" failed:`, err);
      });
  }

  // 2) Recompute on vector changes; all reactive scope under one stage root.
  let scheduled = false;
  const scheduleRerun = () => {
    if (scheduled) return;
    scheduled = true;
    // Microtask (not rAF): jsdom/test hosts have no rAF, and the batching
    // rule already coalesces a burst of writes into one Director run.
    queueMicrotask(() => {
      scheduled = false;
      handle.rerun();
    });
  };
  let disposeStage: (() => void) | null = null;
  createRoot(dispose => {
    disposeStage = dispose;
    let firstRun = true;
    createEffect(() => {
      u();
      d();
      c();
      geom();
      if (firstRun) {
        firstRun = false;
        return;
      }
      scheduleRerun();
    });
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(entries => {
        for (const entry of entries) {
          const w = Math.round(entry.contentRect.width);
          const h = Math.round(entry.contentRect.height);
          if (Math.abs(w - geom().width) > 1 || Math.abs(h - geom().height) > 1) {
            setGeom({ width: w, height: h });
          }
        }
      });
      ro.observe(panelsEl); // the box percentages resolve against
      onCleanup(() => ro.disconnect());
    }
  });

  // 3) Intent chips chrome (prerendered markup already carries the chips).
  if (def.chips.length && !preRoot) {
    const bar = document.createElement("div");
    bar.className = "fw-chips";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "Intent shortcuts");
    for (const chip of def.chips) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fw-chip";
      btn.textContent = chip.label;
      btn.addEventListener("click", () => {
        setU({ ...zeroIntent(), ...chip.intent });
        if (chip.context) setC({ ...zeroContext(), ...chip.context });
      });
      bar.appendChild(btn);
    }
    root.appendChild(bar);
  }

  return handle;
}

/** LayoutPanels for a fresh Director run: declarative specs + solved boxes. */
function layoutFrom(output: DirectorResult): LayoutPanel[] {
  const boxes = new Map(output.geometry.boxes.map(b => [b.id, b.box]));
  return output.decision.panels.map(spec => ({
    ...spec,
    rect: boxes.get(spec.id) ?? spec.rect,
  }));
}

/** LayoutPanels for a resumed envelope: sealed specs + recomputed projection. */
function layoutFromProjection(decision: DirectorResult["decision"], projection: { boxes: { id: string; box: LayoutPanel["rect"] }[] }): LayoutPanel[] {
  const boxes = new Map(projection.boxes.map(b => [b.id, b.box]));
  // A panel the projection did NOT place is a dropped panel, not a missing
  // box: falling back to its preset rect would paint exactly the panel the
  // solver refused to place.
  return decision.panels
    .filter(spec => boxes.has(spec.id))
    .map(spec => ({ ...spec, rect: boxes.get(spec.id)! }));
}
