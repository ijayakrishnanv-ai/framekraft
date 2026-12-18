/**
 * Framekraft — renderer resolution, shared by the browser runtime and the
 * prerenderer.
 *
 * This lives in the registry rather than the runtime because the CLI needs the
 * same answer: if the build resolves renderers differently from the client, the
 * prerendered markup and the hydrated markup disagree — which is exactly how a
 * "No renderer for kind" placeholder ended up above every panel in the built
 * page while the client rendered the real thing.
 *
 * Precedence is by specificity:
 *   1. the stage's own renderers map (the application's explicit choice)
 *   2. the registry's implementation for this kind (framework defaults)
 *   3. the declared fallback chain, cycle-safe
 *   4. the stage's "__fallback"
 */

import type { PanelRenderer, StageDefinition } from "../runtime/stage";

export function resolveRenderer(def: StageDefinition, kind: string): PanelRenderer | undefined {
  const direct = def.renderers[kind];
  if (direct) return direct;

  const own = def.registry.get(kind);
  if (own?.render) return own.render;

  const seen = new Set<string>([kind]);
  let next = own?.fallback;
  while (next && !seen.has(next)) {
    seen.add(next);
    const decl = def.registry.get(next);
    if (decl?.render) return decl.render;
    const fallbackRenderer = def.renderers[next];
    if (fallbackRenderer) return fallbackRenderer;
    next = decl?.fallback;
  }
  return def.renderers["__fallback"];
}
