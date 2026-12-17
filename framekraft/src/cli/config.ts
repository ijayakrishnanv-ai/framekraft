/**
 * Framekraft CLI — app config loading.
 *
 * An app is a directory with framekraft.config.ts:
 *
 *   export default {
 *     title: "Meridian Console",
 *     stages: ["./stages/console.tsx"],
 *     styles: "./styles.css",       // optional
 *     outDir: "./dist",             // optional, default ./dist
 *   };
 *
 * The config is user TypeScript, so it is bundled with esbuild (platform
 * node) to a temp file and imported — the same trick the stage prerender
 * uses. `stages` entries are paths to .tsx files that default-export a
 * StageDefinition from defineStage().
 */

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

export interface FkConfig {
  title: string;
  stages: string[];
  styles?: string;
  outDir: string;
  port?: number;
}

export async function loadConfig(appDir: string): Promise<FkConfig> {
  const configPath = resolve(appDir, "framekraft.config.ts");
  const src = frameworkSrcDir();
  const tmp = join(mkdtempSync(join(tmpdir(), "framekraft-config-")), "config.mjs");
  await esbuild.build({
    entryPoints: [configPath],
    bundle: true,
    platform: "node",
    format: "esm",
    alias: {
      framekraft: join(src, "index.ts"),
      "framekraft/jsx-runtime": join(src, "jsx-runtime.ts"),
    },
    outfile: tmp,
    logLevel: "silent",
  });
  const mod = (await import(pathToFileURL(tmp).href)) as { default?: Partial<FkConfig> };
  const raw = mod.default ?? {};
  if (!Array.isArray(raw.stages) || raw.stages.length === 0) {
    throw new Error("framekraft.config.ts must export { stages: [\"./stages/*.tsx\"] }");
  }
  return {
    title: raw.title ?? "Framekraft App",
    stages: raw.stages,
    styles: raw.styles,
    outDir: resolve(appDir, raw.outDir ?? "./dist"),
    port: raw.port,
  };
}

/** Absolute path to the framework's own src/ (for esbuild aliases). */
export function frameworkSrcDir(): string {
  const here = new URL(".", import.meta.url).pathname; // dist/ -> src/
  return resolve(here, "../src");
}
