/**
 * Framekraft CLI — `framekraft lint-registry [appDir]`.
 *
 * THE BUILD GATE for third-party props. Every violation here is a way a prop
 * contributed by someone else could silently break reduced-motion, voice
 * masking or the layout contract — which is exactly what the Phase 4 exit
 * test forbids.
 *
 * Two checks:
 *   1. the registry's own contract (PropRegistry.lint)
 *   2. every panel kind a stage's catalog references is actually registered
 */

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import * as esbuild from "esbuild";
import { builtinPropRegistry } from "../registry/builtin";
import type { RegistryViolation } from "../registry/prop";
import { frameworkSrcDir, loadConfig } from "./config";
import type { StageDefinition } from "../runtime/stage";

export interface RegistryLintResult {
  violations: RegistryViolation[];
  kinds: string[];
}

export async function lintRegistry(appDir?: string): Promise<RegistryLintResult> {
  const registry = builtinPropRegistry();
  const violations = registry.lint();
  const dir = resolve(appDir ?? ".");

  const configPath = join(dir, "framekraft.config.ts");
  if (!existsSync(configPath)) {
    return { violations, kinds: registry.kinds() };
  }

  const cfg = await loadConfig(dir);
  const src = frameworkSrcDir();
  const registered = new Set(registry.kinds());

  for (const stageRel of cfg.stages) {
    const stagePath = resolve(dir, stageRel);
    const tmp = join(mkdtempSync(join(tmpdir(), "framekraft-registry-")), "stage.mjs");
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
    if (!def?.catalog) continue;
    for (const preset of def.catalog) {
      for (const panel of preset.panels) {
        if (registered.has(panel.kind)) continue;
        violations.push({
          rule: "unregistered-kind",
          kind: panel.kind,
          detail: `${preset.code} (${stageRel}) uses kind "${panel.kind}", which no prop declares`,
        });
      }
    }
  }

  return { violations, kinds: registry.kinds() };
}
