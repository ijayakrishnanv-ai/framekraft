/**
 * Framekraft CLI — `framekraft build <appDir>` (v0.3: real prerender).
 *
 * Per stage file:
 *   1. Browser bundle (esbuild, jsx automatic against framekraft/jsx-runtime)
 *      -> dist/assets/<stage>.js
 *   2. Node bundle of the stage module -> import() to obtain the
 *      StageDefinition (stage files guard their mount with a document check).
 *   3. Prerender: runDirector() over the stage's initial vectors in Node,
 *      seal the v2 envelope, then render the panel markup with renderToString
 *      — the SAME templates the client runs. The page is complete with
 *      JavaScript disabled; hydration attaches to the prerendered DOM and
 *      replaces nothing (non-zero replacements fail in dev).
 *
 * ESCAPING (injection probe): every interpolated string is escaped for its
 * context — titles/meta via escapeHtml, the embedded envelope via
 * escapeScript (`<` → \u003c). A preset named `</script><script>alert(1)</script>`
 * cannot break out of either context.
 *
 * Multi-stage output layout:
 *   dist/
 *     index.html                  single-stage: redirect to ./<stage>/
 *     assets/<stage>.js           browser bundles (shared)
 *     assets/styles.css           optional app stylesheet (shared)
 *     <stage>/index.html          per-stage prerendered shell + envelope
 *     <stage>/envelope.json       sealed envelope (auditable offline)
 *
 * `force` (a preset code like "FW-021") pins the prerender's preset choice,
 * exactly as session.forcePresetId does at runtime.
 */

import { mkdirSync, cpSync, writeFileSync, readdirSync, rmSync, statSync, unlinkSync, rmdirSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import * as esbuild from "esbuild";
import { sealEnvelope } from "../core/envelope";
import { sha256Hex } from "../core/sha256";
import { defaultDirectorInput, runDirector } from "../index";
import { PROP_CSS } from "../registry/props.css";
import { resolveRenderer } from "../registry/resolve";
import { escapeHtml, escapeScript, renderToString } from "../runtime/vdom";
import type { Envelope, LayoutPanel } from "../core/types";
import type { StageDefinition, StageHandle } from "../runtime/stage";
import { frameworkSrcDir, loadConfig, type FkConfig } from "./config";

export interface BuildSummary {
  outDir: string;
  stages: { name: string; html: string; bundle: string; envelopeHash: string; panels: number }[];
}

const BASE_CSS = `
html,body{margin:0;padding:0}
#stage{position:relative;width:100%;min-height:100dvh;overflow:hidden}
.fw-root{position:relative;width:100%;min-height:100dvh;display:flex;flex-direction:column;font-family:ui-monospace,'JetBrains Mono',SFMono-Regular,Menlo,monospace}
.fw-stage{position:relative;flex:1;min-height:60dvh}
.fw-panel{position:absolute;box-sizing:border-box;overflow:hidden;background:var(--fw-surface);border:1px solid var(--fw-border);border-radius:4px;transition:transform .26s cubic-bezier(.8,0,.55,.94),opacity .18s ease-out;display:flex;flex-direction:column}
.fw-panel-body{flex:1;min-height:0;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px}
.fw-enter{animation:fw-in .26s cubic-bezier(.8,0,.55,.94)}
.fw-exit{opacity:0;transform:scale(.96)}
.fw-chips{display:flex;flex-wrap:wrap;gap:8px;padding:10px 12px;border-top:1px solid var(--fw-border);background:var(--fw-surface-raised)}
.fw-chip{min-height:44px;padding:0 14px;border-radius:4px;border:1px solid var(--fw-border);background:transparent;color:var(--fw-text-muted);font:inherit;font-size:11px;letter-spacing:.08em;cursor:pointer}
.fw-chip:hover{color:var(--fw-accent);border-color:var(--fw-accent)}
.fw-chip:focus-visible{outline:2px solid var(--fw-accent);outline-offset:2px}
@keyframes fw-in{from{opacity:0;transform:scale(.95)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){.fw-panel,.fw-enter{transition:none;animation:none}}
${PROP_CSS}
`;

const PALETTE_VARS: [string, keyof StageDefinition["palette"]][] = [
  ["--fw-bg", "background"],
  ["--fw-surface", "surface"],
  ["--fw-surface-raised", "surfaceRaised"],
  ["--fw-border", "border"],
  ["--fw-text", "text"],
  ["--fw-text-muted", "textMuted"],
  ["--fw-accent", "accent"],
  ["--fw-verified", "verified"],
  ["--fw-warning", "warning"],
  ["--fw-critical", "critical"],
];

const ZONE_Z: Record<string, number> = { Z0: 1, Z1: 2, Z2: 3, Z3: 4, Z4: 5 };

/** Prerender stub handle: renderers receive it, the client never calls it. */
function prerenderHandle(def: StageDefinition): StageHandle {
  const stub = {} as StageHandle;
  stub.definition = def;
  stub.setIntent = () => {};
  stub.setTopology = () => {};
  stub.setContext = () => {};
  stub.envelope = () => null;
  stub.rerun = () => null;
  stub.failures = () => [];
  stub.__debug = { panelNode: () => null, panelIds: () => [], failures: () => [] };
  stub.destroy = () => {};
  return stub;
}

/** Render one panel's prerendered markup + content hash, exactly as the client would. */
function renderPanelMarkup(
  panel: LayoutPanel,
  def: StageDefinition,
): { html: string; contentHash: string } {
  const renderer = resolveRenderer(def, panel.kind);
  const vchild = renderer
    ? renderer({ panel, content: def.data[panel.contentKey], palette: def.palette, stage: prerenderHandle(def) })
    : { type: "p", props: {}, children: [`No renderer for kind "${panel.kind}".`] };
  const inner = renderToString(vchild);
  const style = `left:${panel.rect.x}%;top:${panel.rect.y}%;width:${panel.rect.w}%;height:${panel.rect.h}%;z-index:${ZONE_Z[panel.zone] ?? 2}`;
  return {
    html: `<section class="fw-panel" data-fw-panel="${escapeHtml(panel.id)}" style="${style}"><div class="fw-panel-body">${inner}</div></section>`,
    contentHash: sha256Hex(inner).slice(0, 16),
  };
}

function htmlShell(opts: {
  title: string;
  stageName: string;
  bodyHtml: string;
  paletteVars: string;
  envelopeJson: string;
  bundleRel: string;
  stylesRel?: string;
}): string {
  // Escape every interpolation for its context: title/meta via escapeHtml,
  // the envelope via escapeScript (< → \u003c) so no string can break out of
  // the script tag — the injection probe in tests proves both.
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${escapeHtml(opts.title)} — built with Framekraft, the deterministic generative-UI framework.">
<title>${escapeHtml(opts.title)}</title>
<style>${BASE_CSS}:root{${opts.paletteVars}}</style>
${opts.stylesRel ? `<link rel="stylesheet" href="${opts.stylesRel}">` : ""}
</head>
<body>
<div id="stage">${opts.bodyHtml}</div>
<script>window.__FRAMEKRAFT__ = { envelope: ${opts.envelopeJson} };</script>
<script type="module" src="${opts.bundleRel}"></script>
</body>
</html>
`;
}

/** FUSE-safe recursive clear: unlink files deepest-first, then rmdir. */
function emptyDir(dir: string) {
  try {
    rmSync(dir, { recursive: true, force: true });
    return;
  } catch {
    // some mounts reject rmdir of non-empty dirs mid-walk — clear manually
  }
  let entries: string[] = [];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  const dirs: string[] = [];
  for (const entry of entries) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) dirs.push(full);
    else unlinkSync(full);
  }
  for (const sub of dirs) emptyDir(sub);
  try {
    rmdirSync(dir);
  } catch {
    /* leave it; mkdir below is recursive */
  }
}

export async function buildApp(appDir: string, config?: FkConfig, force?: string): Promise<BuildSummary> {
  const cfg = config ?? (await loadConfig(appDir));
  const src = frameworkSrcDir();
  const outDir = cfg.outDir;
  emptyDir(outDir);
  mkdirSync(join(outDir, "assets"), { recursive: true });

  if (cfg.styles) {
    cpSync(resolve(appDir, cfg.styles), join(outDir, "assets", "styles.css"));
  }

  const summary: BuildSummary = { outDir, stages: [] };

  for (const stageRel of cfg.stages) {
    const stagePath = resolve(appDir, stageRel);
    const name = basename(stagePath).replace(/\.tsx?$/, "");
    const stageDir = join(outDir, name);
    mkdirSync(stageDir, { recursive: true });

    // 1) browser bundle
    await esbuild.build({
      entryPoints: [stagePath],
      bundle: true,
      format: "esm",
      platform: "browser",
      target: "es2022",
      jsx: "automatic",
      jsxImportSource: "framekraft",
      alias: {
        framekraft: join(src, "index.ts"),
        "framekraft/jsx-runtime": join(src, "jsx-runtime.ts"),
      },
      outfile: join(outDir, "assets", `${name}.js`),
      logLevel: "silent",
    });

    // 2) node bundle for prerender
    const tmp = join(mkdtempSync(join(tmpdir(), `framekraft-stage-${name}-`)), "stage.mjs");
    await esbuild.build({
      entryPoints: [stagePath],
      bundle: true,
      format: "esm",
      platform: "node",
      jsx: "automatic",
      jsxImportSource: "framekraft",
      alias: {
        framekraft: join(src, "index.ts"),
        "framekraft/jsx-runtime": join(src, "jsx-runtime.ts"),
      },
      outfile: tmp,
      logLevel: "silent",
    });
    const mod = (await import(pathToFileURL(tmp).href)) as { default?: StageDefinition };
    const def = mod.default;
    if (!def || !def.initial) {
      throw new Error(`${stageRel} must default-export a StageDefinition from defineStage()`);
    }

    // 3) DATA ENGINE: resolve the source before deciding, so the prerendered
    // decision is made over real data (and its derived topology) rather than
    // the hand-typed fallback vectors.
    let prerenderDef = def;
    if (def.source) {
      const result = await def.source.resolve({
        intent: def.initial.intent,
        context: def.initial.context,
      });
      prerenderDef = {
        ...def,
        data: { ...def.data, ...result.records },
        initial: {
          ...def.initial,
          topology: def.deriveTopology ? result.topology : def.initial.topology,
        },
      };
    }

    // 3b) decide + seal + PRERENDER REAL MARKUP (same templates as the client)
    const input = defaultDirectorInput({
      u: prerenderDef.initial.intent,
      d: prerenderDef.initial.topology,
      c: prerenderDef.initial.context,
      temperature: prerenderDef.temperature,
      catalog: def.catalog,
      session: { blacklist: [], forcePresetId: force ?? null, canvasVersion: 1 },
    });
    const output = runDirector(input, { stage: { width: 1280, height: 800 }, propMins: prerenderDef.registry.minimums() });
    const boxes = new Map(output.geometry.boxes.map(b => [b.id, b.box]));
    const layout: LayoutPanel[] = output.decision.panels.map(spec => ({
      ...spec,
      rect: boxes.get(spec.id) ?? spec.rect,
    }));
    const content: Record<string, string> = {};
    const panelsHtml = layout
      .map(p => {
        const rendered = renderPanelMarkup(p, prerenderDef);
        content[p.id] = rendered.contentHash;
        return rendered.html;
      })
      .join("");
    const chipsHtml = def.chips.length
      ? `<div class="fw-chips" role="group" aria-label="Intent shortcuts">${def.chips
          .map(c => `<button type="button" class="fw-chip">${escapeHtml(c.label)}</button>`)
          .join("")}</div>`
      : "";
    const bodyHtml = `<div class="fw-root"><div class="fw-stage">${panelsHtml}</div>${chipsHtml}</div>`;
    const paletteVars = PALETTE_VARS.map(([cssVar, key]) => `${cssVar}:${def.palette[key]}`).join(";");

    const envelope: Envelope = {
      ...sealEnvelope(output.decision, null),
      geometry: output.geometry,
      content,
      seed: { records: prerenderDef.data },
    };
    writeFileSync(join(stageDir, "envelope.json"), JSON.stringify(envelope, null, 2));

    const html = htmlShell({
      title: cfg.title,
      stageName: name,
      bodyHtml,
      paletteVars,
      envelopeJson: escapeScript(JSON.stringify(envelope)),
      bundleRel: `../assets/${name}.js`,
      stylesRel: cfg.styles ? "../assets/styles.css" : undefined,
    });
    writeFileSync(join(stageDir, "index.html"), html);

    summary.stages.push({
      name,
      html: `${name}/index.html`,
      bundle: `assets/${name}.js`,
      envelopeHash: envelope.hash,
      panels: layout.length,
    });
  }

  // Root entry: redirect for a single stage, picker for several.
  const root = summary.stages.length === 1
    ? `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=./${summary.stages[0].name}/"><title>${escapeHtml(cfg.title)}</title></head><body><p><a href="./${summary.stages[0].name}/">${escapeHtml(cfg.title)}</a></p></body></html>`
    : `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(cfg.title)} — stages</title><style>body{font-family:ui-monospace,monospace;margin:40px;background:#0d1117;color:#e6edf3}a{color:#58a6ff}</style></head><body><h1>${escapeHtml(cfg.title)}</h1><ul>${summary.stages.map((s) => `<li><a href="./${s.name}/">${s.name}</a> — envelope <code>${s.envelopeHash.slice(0, 12)}…</code>, ${s.panels} panels</li>`).join("")}</ul></body></html>`;
  writeFileSync(join(outDir, "index.html"), root);

  return summary;
}
