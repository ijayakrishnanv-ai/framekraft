/**
 * Framekraft runtime — StageRuntime (the canonical host).
 *
 * Responsibilities:
 *  1. RESUME: if the document carries a prerendered envelope
 *     (window.__FRAMEKRAFT__.envelope, injected by `framekraft build`),
 *     verify its hash and paint the sealed layout WITHOUT running the kernel.
 *     First paint is the kernel's decision, hash-verifiable — zero layout
 *     re-derivation on the client, zero CLS by construction.
 *  2. RECOMPUTE: when intent/topology/context/geometry signals change, run
 *     the Director and morph: FLIP (First-Last-Invert-Play) via
 *     transform/opacity only; panels keep stable ids across presets.
 *  3. AUTHORING SURFACE: defineStage() is what a user .tsx file exports; the
 *     same file self-mounts in the browser and stays import-safe in Node
 *     (for the CLI's prerender), so one file is the whole app.
 *
 * Testing: mountStage exposes window.__framekraft (resumed flag, latest
 * output, rerun()) so E2E tests can assert resume-without-recompute and
 * hash determinism directly. See examples/basic and FRAMEWORK.md.
 */

import { zeroContext, zeroData, zeroIntent } from "../core/axes";
import { BUILTIN_PRESETS, DEFAULT_PALETTE } from "../core/catalog";
import { defaultDirectorInput, runDirector } from "../core/director";
import { makeEnvelope, verifyEnvelope } from "../core/envelope";
import type { Envelope } from "../core/types";
import type {
  ContextVector,
  DataVector,
  DirectorInput,
  DirectorOutput,
  IntentVector,
  LayoutPanel,
  PaletteDefinition,
  PanelKind,
  PresetDefinition,
} from "../core/types";
import { createEffect, createRoot, onCleanup, signal } from "./signal";
import { applyPalette } from "./theme";
import { renderInto, type VNode } from "./vdom";

export interface PanelCtx {
  panel: LayoutPanel;
  content: unknown;
  palette: PaletteDefinition;
  stage: StageHandle;
}

export type PanelRenderer = (ctx: PanelCtx) => VNode;

export interface StageDefinition {
  name: string;
  catalog: PresetDefinition[];
  initial: { intent: IntentVector; topology: DataVector; context: ContextVector };
  chips: { label: string; intent: Partial<IntentVector>; context?: Partial<ContextVector> }[];
  data: Record<string, unknown>;
  renderers: Partial<Record<PanelKind | (string & {}), PanelRenderer>>;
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
  renderers: StageDefinition["renderers"];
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
    renderers: options.renderers,
    palette: { ...DEFAULT_PALETTE, ...options.palette },
    temperature: options.temperature ?? 0.5,
  };
}

export interface StageHandle {
  definition: StageDefinition;
  setIntent(partial: Partial<IntentVector>): void;
  setTopology(partial: Partial<DataVector>): void;
  setContext(partial: Partial<ContextVector>): void;
  envelope(): Envelope | null;
  /** Force a re-run; returns the new envelope hash. */
  rerun(): string | null;
  /**
   * Tear the stage down: dispose every reactive effect and cleanup owned by
   * the mount (including the ResizeObserver), remove the DOM. After destroy()
   * the handle is inert — mounting again requires a fresh mountStage() call.
   */
  destroy(): void;
}

const ZONE_Z: Record<string, number> = { Z0: 1, Z1: 2, Z2: 3, Z3: 4, Z4: 5 };

interface FramekraftGlobal {
  __FRAMEKRAFT__?: { envelope?: Envelope };
  __framekraft?: unknown;
}

export function mountStage(mount: HTMLElement, def: StageDefinition): StageHandle {
  const root = document.createElement("div");
  root.className = "fw-root";
  mount.appendChild(root);
  applyPalette(root, def.palette);

  const u = signal<IntentVector>({ ...def.initial.intent });
  const d = signal<DataVector>({ ...def.initial.topology });
  const c = signal<ContextVector>({ ...def.initial.context });
  const geom = signal<{ width: number; height: number }>({
    width: mount.clientWidth || 1280,
    height: mount.clientHeight || 800,
  });

  const panelsEl = document.createElement("div");
  panelsEl.className = "fw-stage";
  root.appendChild(panelsEl);

  let currentLayout: LayoutPanel[] = [];
  let currentEnvelope: Envelope | null = null;
  let lastOutput: DirectorOutput | null = null;
  let resumed = false;

  function buildInput(): DirectorInput {
    return defaultDirectorInput({
      u: u(),
      d: d(),
      c: c(),
      temperature: def.temperature,
      stage: geom(),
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

  function paintPanelContent(panel: LayoutPanel, handle: StageHandle) {
    const node = panelNode(panel);
    const body = node.querySelector<HTMLElement>(".fw-panel-body");
    if (!body) return;
    const renderer = def.renderers[panel.kind] ?? def.renderers["__fallback"];
    renderInto(
      body,
      renderer
        ? renderer({ panel, content: def.data[panel.contentKey], palette: def.palette, stage: handle })
        : { type: "p", props: {}, children: [`No renderer for kind "${panel.kind}".`] },
    );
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

  function applyOutput(output: DirectorOutput, flip: boolean, handle: StageHandle) {
    const before = new Map<string, DOMRect>();
    if (flip) {
      for (const node of panelsEl.querySelectorAll<HTMLElement>("[data-fw-panel]")) {
        before.set(node.dataset.fwPanel ?? "", node.getBoundingClientRect());
      }
    }

    const nextIds = new Set(output.layout.map(p => p.id));
    for (const node of [...panelsEl.querySelectorAll<HTMLElement>("[data-fw-panel]")]) {
      const id = node.dataset.fwPanel ?? "";
      if (!nextIds.has(id)) {
        node.classList.add("fw-exit");
        setTimeout(() => node.remove(), 240);
      }
    }

    for (const panel of output.layout) {
      const node = panelNode(panel);
      node.classList.remove("fw-enter");
      positionPanel(node, panel);
      paintPanelContent(panel, handle);
    }

    if (flip) {
      for (const delta of output.morph.deltas) {
        const node = panelsEl.querySelector<HTMLElement>(`[data-fw-panel="${delta.id}"]`);
        const first = before.get(delta.id);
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
      for (const id of output.morph.entered) {
        panelsEl.querySelector(`[data-fw-panel="${id}"]`)?.classList.add("fw-enter");
      }
    }
    currentLayout = output.layout;
  }

  const handle: StageHandle = {
    definition: def,
    setIntent(partial) {
      u.set(prev => ({ ...prev, ...partial }));
    },
    setTopology(partial) {
      d.set(prev => ({ ...prev, ...partial }));
    },
    setContext(partial) {
      c.set(prev => ({ ...prev, ...partial }));
    },
    envelope() {
      return currentEnvelope;
    },
    rerun() {
      const input = buildInput();
      const output = runDirector(input, { previous: currentLayout });
      lastOutput = output;
      currentEnvelope = makeEnvelope(input, output);
      applyOutput(output, true, handle);
      publishDebug();
      return output.envelopeHash;
    },
    destroy() {
      disposeStage?.();
      disposeStage = null;
      root.remove();
    },
  };

  function publishDebug() {
    const g = globalThis as FramekraftGlobal;
    g.__framekraft = {
      name: def.name,
      resumed,
      envelopeHash: currentEnvelope?.envelopeHash ?? null,
      selectedId: lastOutput?.selectedId ?? null,
      panelCount: currentLayout.length,
      rerun: () => handle.rerun(),
      get output() {
        return lastOutput;
      },
      get envelope() {
        return currentEnvelope;
      },
    };
  }

  // 1) Resume from a prerendered envelope when present and intact.
  const prerendered = (globalThis as FramekraftGlobal).__FRAMEKRAFT__?.envelope;
  if (prerendered && verifyEnvelope(prerendered)) {
    lastOutput = prerendered.output;
    applyOutput(prerendered.output, false, handle);
    currentEnvelope = prerendered;
    resumed = true;
  } else {
    handle.rerun();
  }
  publishDebug();

  // 2) Recompute on vector changes. All reactive scope lives under one
  //    stage root so destroy() tears everything down deterministically.
  let scheduled = false;
  const scheduleRerun = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      handle.rerun();
    });
  };
  let disposeStage: (() => void) | null = null;
  createRoot((dispose) => {
    disposeStage = dispose;
    let firstRun = true;
    createEffect(() => {
      // Read every driver signal; the effect re-runs (microtask) when any
      // of them moves, and rAF coalesces bursts into one Director run.
      u();
      d();
      c();
      geom();
      // The initial synchronous run must not trigger a recompute — on a
      // resumed envelope that would re-derive a layout the server sealed.
      if (firstRun) {
        firstRun = false;
        return;
      }
      scheduleRerun();
    });
    // 3) Geometry tracking — observer dies with the stage.
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(entries => {
        for (const entry of entries) {
          const w = Math.round(entry.contentRect.width);
          const h = Math.round(entry.contentRect.height);
          if (Math.abs(w - geom().width) > 1 || Math.abs(h - geom().height) > 1) {
            geom.set({ width: w, height: h });
          }
        }
      });
      ro.observe(mount);
      onCleanup(() => ro.disconnect());
    }
  });

  // 4) Intent chips chrome (quick-intent router from the reference console).
  if (def.chips.length) {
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
        // Chips are complete intent expressions: they REPLACE the vector,
        // not merge into it — "Compare plans" means comparison, not
        // comparison-plus-whatever-was-there.
        u.set({ ...zeroIntent(), ...chip.intent });
        if (chip.context) c.set({ ...zeroContext(), ...chip.context });
      });
      bar.appendChild(btn);
    }
    root.appendChild(bar);
  }

  return handle;
}
