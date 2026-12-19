/**
 * WCAG contrast — the audit that a colour palette has to pass.
 *
 * A dark palette looks convincing and can still be unreadable: muted grey on a
 * near-black surface is the classic failure, and it is invisible to anyone with
 * good eyesight on a good monitor. This computes the real ratios so the claim
 * "the palette is accessible" is a number, not a feeling.
 *
 * Formula: WCAG 2.1 relative luminance and contrast ratio. No dependencies.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** "#rrggbb" or "#rgb" → channels. Throws on anything else, so a typo is loud. */
export function parseHex(hex: string): Rgb {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-f]{3}$|^[0-9a-f]{6}$/i.test(clean)) {
    throw new Error(`not a hex colour: ${hex}`);
  }
  const full = clean.length === 3 ? clean.split("").map(c => c + c).join("") : clean;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const { r, g, b } = parseHex(hex);
  const channel = (value: number) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Contrast ratio 1–21. 4.5 passes for body text, 3 for large text and UI edges. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [light, dark] = la > lb ? [la, lb] : [lb, la];
  return (light + 0.05) / (dark + 0.05);
}

export interface ContrastCheck {
  fg: string;
  bg: string;
  label: string;
  ratio: number;
  /** 4.5 for body text, 3 for large text and non-text UI. */
  required: number;
  pass: boolean;
}

/** Round to 2dp without lying about the pass/fail decision. */
const round = (n: number) => Math.round(n * 100) / 100;

export function check(fg: string, bg: string, label: string, required: number): ContrastCheck {
  const ratio = contrastRatio(fg, bg);
  return { fg, bg, label, ratio: round(ratio), required, pass: ratio >= required };
}

export interface PaletteLike {
  name: string;
  background: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  verified: string;
  warning: string;
  critical: string;
}

/**
 * Every pair the runtime actually paints, with the threshold each one owes:
 * body text owes 4.5, large text and non-text UI owe 3.
 */
export function auditPalette(p: PaletteLike): ContrastCheck[] {
  const surfaces: [string, string][] = [
    ["background", p.background],
    ["surface", p.surface],
    ["surfaceRaised", p.surfaceRaised],
  ];
  const out: ContrastCheck[] = [];
  for (const [name, bg] of surfaces) {
    out.push(check(p.text, bg, `text on ${name}`, 4.5));
    out.push(check(p.textMuted, bg, `muted text on ${name}`, 4.5));
    out.push(check(p.accent, bg, `accent on ${name}`, 3));
    out.push(check(p.verified, bg, `verified on ${name}`, 3));
    out.push(check(p.warning, bg, `warning on ${name}`, 3));
    out.push(check(p.critical, bg, `critical on ${name}`, 3));
    out.push(check(p.border, bg, `border on ${name}`, 1.4)); // must be visible, not readable
  }
  return out;
}
