/**
 * Framekraft registry — the prop contract (Phase 4).
 *
 * A prop is a renderer someone else wrote. The one rule that governs the
 * registry: an extension may never change a decision. A prop changes how
 * content looks AFTER the kernel decided WHERE it lives — it cannot touch
 * scoring, masking, or layout.
 *
 * The five-field declaration (plus identity/version):
 *
 *   kind             stable id, matches a preset's PanelSpec.kind
 *   accepts          which data axes it can render (the mask contract)
 *   minSize          the smallest box it can render legibly (solver floor)
 *   modality         TEXT/MOTION/VIDEO/AUDIO — masks read this; a prop without
 *                    a declared modality silently breaks reduced-motion and
 *                    voice masking, so it is a lint VIOLATION, not a warning
 *   textAlternative  data → string, for voice mode, SSR fallbacks and audits
 *   fallback         the kind to substitute when data does not fit
 *   version          semver — registry lint enforces compatibility
 *
 * Registry lint is a build gate: `framekraft lint-registry` exits non-zero on
 * any violation, from Phase 4 onward for third-party packs too.
 */

import type { DataVector, LayoutPanel, Modality, PaletteDefinition } from "../core/types";
import type { VChild } from "../runtime/vdom";

/** Minimal data-shape contract: which topology axes the prop consumes. */
/**
 * What a prop renderer receives. Deliberately narrower than the stage's
 * PanelCtx: a prop may read its panel, its content and the palette — it may
 * NOT reach the stage handle, because a prop must never trigger a decision.
 */
export interface PropRenderCtx {
  panel: LayoutPanel;
  content: unknown;
  palette: PaletteDefinition;
  /**
   * Re-render this panel's content, and nothing else. For props that own
   * mutable state — a form, a sortable table — so a keystroke never re-runs
   * the decision. Absent during prerender, where there is nothing to re-render.
   */
  refresh?: () => void;
}

export type PropRenderer = (ctx: PropRenderCtx) => VChild;

export interface PropSchema {
  /** DataVector axes this prop renders from. Empty = chrome-only prop. */
  dataAxes: (keyof DataVector)[];
  /** Human description of the record shape it expects under contentKey. */
  record?: string;
}

export interface PropDecl {
  kind: string;
  accepts: PropSchema;
  /**
   * Smallest box this prop renders legibly, in PIXELS.
   *
   * Pixels, not percent: a table needs ~320px to be a table at any viewport,
   * and a touch target needs 44px on any screen. A percentage floor is
   * satisfied by definition on a wide stage and meaningless on a narrow one —
   * which is how a clipped panel passed a "minimum size" check for months.
   */
  minSize: { w: number; h: number };
  modality: Modality[];
  /** data → plain-text rendering (voice mode, zero-JS, audits). */
  textAlternative: (data: unknown) => string;
  /** Substitution kind when data does not fit this prop. */
  fallback: string;
  /**
   * The implementation. Optional so a registry can declare a contract for a
   * prop whose renderer lives elsewhere (the stage's own renderers map), but a
   * registry-backed prop should provide it — that is what makes the registry
   * shape what renders instead of only what lints.
   */
  render?: PropRenderer;
  /** Semver. */
  version: string;
}

export interface RegistryViolation {
  rule:
    | "modality-declared"
    | "min-size-floor"
    | "text-alternative"
    | "fallback-missing"
    | "fallback-cycle"
    | "version-format"
    | "duplicate-kind"
    | "accepts-axes"
    | "unregistered-kind";
  kind: string;
  detail: string;
}

/** The framework floor: nothing may claim a smaller minSize than the solver's default. */
export const PROP_MIN_FLOOR = { w: 120, h: 80 } as const;
const VERSION_RE = /^\d+\.\d+\.\d+$/;

export class PropRegistry {
  private decls = new Map<string, PropDecl>();

  register(decl: PropDecl): this {
    this.decls.set(decl.kind, decl);
    return this;
  }

  get(kind: string): PropDecl | undefined {
    return this.decls.get(kind);
  }

  /** kind → intrinsic pixel minimum, for the projection gate. */
  minimums(): Record<string, { w: number; h: number }> {
    const out: Record<string, { w: number; h: number }> = {};
    for (const [kind, d] of this.decls) out[kind] = { ...d.minSize };
    return out;
  }

  kinds(): string[] {
    return [...this.decls.keys()];
  }

  /** Does following fallbacks from `from` reach `to`? (Cycle detection.) */
  private reaches(from: string, to: string, seen: Set<string>): boolean {
    const next = this.decls.get(from)?.fallback;
    if (next === undefined) return false;
    if (next === to) return true;
    if (seen.has(next)) return false;
    seen.add(next);
    return this.reaches(next, to, seen);
  }

  /**
   * Lint the contract. THE BUILD GATE: every violation here is a way a
   * third-party prop could silently break reduced-motion, voice masking, or
   * the layout contract — which is exactly what the Phase 4 exit test forbids.
   */
  lint(): RegistryViolation[] {
    const out: RegistryViolation[] = [];
    for (const [kind, d] of this.decls) {
      if (d.modality.length === 0) {
        out.push({ rule: "modality-declared", kind, detail: `${kind} declares no modality — masks cannot see it` });
      }
      if (d.minSize.w < PROP_MIN_FLOOR.w || d.minSize.h < PROP_MIN_FLOOR.h) {
        out.push({
          rule: "min-size-floor",
          kind,
          detail: `${kind} minSize ${d.minSize.w}×${d.minSize.h} below framework floor ${PROP_MIN_FLOOR.w}×${PROP_MIN_FLOOR.h}`,
        });
      }
      if (typeof d.textAlternative !== "function") {
        out.push({ rule: "text-alternative", kind, detail: `${kind} has no textAlternative` });
      }
      if (!this.decls.has(d.fallback)) {
        out.push({ rule: "fallback-missing", kind, detail: `${kind} fallback "${d.fallback}" not registered` });
      } else if (d.fallback !== kind && this.reaches(d.fallback, kind, new Set([kind]))) {
        out.push({ rule: "fallback-cycle", kind, detail: `${kind} fallback chain cycles back to ${kind}` });
      }
      if (!VERSION_RE.test(d.version)) {
        out.push({ rule: "version-format", kind, detail: `${kind} version "${d.version}" is not semver` });
      }
      const axes = d.accepts?.dataAxes;
      if (!Array.isArray(axes)) {
        out.push({ rule: "accepts-axes", kind, detail: `${kind} accepts.dataAxes must be an array` });
      }
    }
    return out;
  }
}

/** Map kind → pixel minimum, for the linter and any projection gate. */
export function propMinimums(decls: PropDecl[]): Record<string, { w: number; h: number }> {
  const out: Record<string, { w: number; h: number }> = {};
  for (const d of decls) out[d.kind] = { ...d.minSize };
  return out;
}
