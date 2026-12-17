/**
 * Framekraft runtime — Prop Engine theming.
 *
 * A palette is a Π_k container: the kernel never knows about colors, the
 * runtime pushes them onto the stage root as CSS custom properties, and every
 * user renderer reads `var(--fw-*)`. Swapping a palette re-themes the whole
 * stage without touching the layout — the Studio's "bind & derive" flow is
 * exactly this function plus a re-run of the Director.
 */

import type { PaletteDefinition } from "../core/types";

export function applyPalette(root: HTMLElement, p: PaletteDefinition) {
  const s = root.style;
  s.setProperty("--fw-bg", p.background);
  s.setProperty("--fw-surface", p.surface);
  s.setProperty("--fw-surface-raised", p.surfaceRaised);
  s.setProperty("--fw-border", p.border);
  s.setProperty("--fw-text", p.text);
  s.setProperty("--fw-text-muted", p.textMuted);
  s.setProperty("--fw-accent", p.accent);
  s.setProperty("--fw-verified", p.verified);
  s.setProperty("--fw-warning", p.warning);
  s.setProperty("--fw-critical", p.critical);
  s.backgroundColor = p.background;
  s.color = p.text;
}
