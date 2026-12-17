/**
 * Framekraft CLI — `framekraft build <appDir>`.
 *
 * Per stage file:
 *   1. Browser bundle (esbuild, jsx automatic against framekraft/jsx-runtime)
 *      -> dist/assets/<stage>.js        (shared across stages)
 *   2. Node bundle of the stage module -> temp file -> import() to obtain the
 *      StageDefinition (stage files guard their mount with a document check,
 *      so they import cleanly under Node).
 *   3. Prerender: runDirector() over the stage's initial vectors in Node,
 *      seal the envelope, embed it in the stage's index.html as
 *      window.__FRAMEKRAFT__.envelope, and write envelope.json next to it.
 *
 * Multi-stage output layout (one stage must never overwrite another's
 * index.html — the previous single-file layout lost every stage but the
 * last):
 *
 *   dist/
 *     index.html                  single-stage: redirect to ./<stage>/
 *                                 multi-stage: stage picker with links
 *     assets/<stage>.js           browser bundles (shared)
 *     assets/styles.css           optional app stylesheet (shared)
 *     <stage>/index.html          per-stage shell + embedded envelope
 *     <stage>/envelope.json       sealed envelope (auditable offline)
 *
 * `force` (a preset code like "FW-021") overrides the director's preset
 * choice at prerender time, exactly as the session.forcePresetId override
 * does at runtime — `framekraft build <appDir> --force FW-021` produces a
 * build pinned to that preset.
 *
 * The client runtime resumes from the embedded envelope — first paint is the
 * kernel's decision, never re-derived. `framekraft audit --replay` can
 * recompute the sealed hash offline from envelope.json alone.
 */

import { mkdirSync, cpSync, writeFileSync, readdirSync, rmSync, statSync, unlinkSync, rmdirSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import * as esbuild from "esbuild";
import { defaultDirectorInput, runDirector, verifyEnvelope } from "../index";
import type { StageDefinition } from "../runtime/stage";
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
`;

function htmlShell(opts: {
  title: string;
  stageName: string;
  envelopeJson: string;
  bundleRel: string;
  stylesRel?: string;
}): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${opts.title} — built with Framekraft, the deterministic generative-UI framework.">
<title>${opts.title}</title>
<style>${BASE_CSS}</style>
${opts.stylesRel ? `<link rel="stylesheet" href="${opts.stylesRel}">` : ""}
</head>
<body>
<div id="stage"></div>
<script>window.__FRAMEKRAFT__ = { envelope: ${opts.envelopeJson} };</script>
<script type="module" src="${opts.bundleRel}"></script>
<noscript>${opts.title} requires JavaScript — the Framekraft kernel runs in your browser.</noscript>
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
    if (!def || !def.initial || !def.renderers) {
      throw new Error(`${stageRel} must default-export a StageDefinition from defineStage()`);
    }

    // 3) prerender + seal
    const input = defaultDirectorInput({
      u: def.initial.intent,
      d: def.initial.topology,
      c: def.initial.context,
      temperature: def.temperature,
      catalog: def.catalog,
      stage: { width: 1280, height: 800 },
      session: { blacklist: [], forcePresetId: force ?? null, canvasVersion: 1 },
    });
    const output = runDirector(input);
    const envelope = { v: 1 as const, input, output, envelopeHash: output.envelopeHash };
    if (!verifyEnvelope(envelope)) {
      throw new Error("internal: freshly sealed envelope failed verification");
    }
    writeFileSync(join(stageDir, "envelope.json"), JSON.stringify(envelope, null, 2));

    const html = htmlShell({
      title: cfg.title,
      stageName: name,
      envelopeJson: JSON.stringify(envelope),
      bundleRel: `../assets/${name}.js`,
      stylesRel: cfg.styles ? "../assets/styles.css" : undefined,
    });
    writeFileSync(join(stageDir, "index.html"), html);

    summary.stages.push({
      name,
      html: `${name}/index.html`,
      bundle: `assets/${name}.js`,
      envelopeHash: envelope.envelopeHash,
      panels: output.layout.length,
    });
  }

  // Root entry: redirect for a single stage, picker for several.
  const root = summary.stages.length === 1
    ? `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=./${summary.stages[0].name}/"><title>${cfg.title}</title></head><body><p><a href="./${summary.stages[0].name}/">${cfg.title}</a></p></body></html>`
    : `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${cfg.title} — stages</title><style>body{font-family:ui-monospace,monospace;margin:40px;background:#0d1117;color:#e6edf3}a{color:#58a6ff}</style></head><body><h1>${cfg.title}</h1><ul>${summary.stages.map((s) => `<li><a href="./${s.name}/">${s.name}</a> — envelope <code>${s.envelopeHash.slice(0, 12)}…</code>, ${s.panels} panels</li>`).join("")}</ul></body></html>`;
  writeFileSync(join(outDir, "index.html"), root);

  return summary;
}
