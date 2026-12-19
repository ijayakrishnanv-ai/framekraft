/**
 * framekraft — CLI entry.
 *
 *   framekraft build <appDir>     prerender + bundle a Framekraft app to dist/
 *   framekraft dev <appDir>       dev server with envelope prerender on rebuild
 *   framekraft audit <env.json>   verify a sealed envelope (--replay --json)
 *   framekraft lint-presets       sweep the catalog matrix; non-zero on violations
 *   framekraft verify             replay the golden-vector corpus
 *   framekraft golden --update    regenerate the corpus (tagged kernel version)
 *   framekraft new <dir>          scaffold a new app
 *   framekraft version            print the framework version
 */

import { FRAMEKRAFT_VERSION } from "../index";
import { lintPresets } from "../core/lint";
import { BUILTIN_PRESETS } from "../core/catalog";
import { BUILTIN_PROPS } from "../registry/builtin";
import { propMinimums } from "../registry/prop";
import { auditEnvelope } from "./audit";
import { auditPalette } from "../core/contrast";
import { DEFAULT_PALETTE } from "../core/catalog";
import { buildApp } from "./build";
import { devApp } from "./dev";
import { updateCorpus, verifyCorpus } from "./golden";
import { lintRegistry } from "./registry";
import { scaffoldApp } from "./scaffold";

const HELP = `framekraft ${FRAMEKRAFT_VERSION} — deterministic generative-UI framework

usage:
  framekraft build <appDir> [--force <FW-###>]   bundle + prerender to dist/
  framekraft dev <appDir> [port]                 dev server (rebuilds + prerenders)
  framekraft audit <envelope.json>               verify seal  [--replay] [--json] [--chain]
  framekraft lint-presets [--json]               catalog matrix sweep
  framekraft lint-contrast                       palette contrast audit (WCAG 2.1)
  framekraft lint-registry [module.ts]           prop-contract gate (exit 1 on violations)
  framekraft verify                              golden-vector corpus check
  framekraft golden --update                     regenerate the corpus
  framekraft new <dir>                           scaffold a new app
  framekraft version
`;

async function main() {
  const [cmd, arg, ...rest] = process.argv.slice(2);
  switch (cmd) {
    case "build": {
      const forceIdx = rest.indexOf("--force");
      const force = forceIdx >= 0 ? rest[forceIdx + 1] : undefined;
      const summary = await buildApp(arg ?? ".", undefined, force);
      for (const s of summary.stages) {
        console.log(`built ${s.name}: ${s.panels} panels → ${summary.outDir}/${s.name}/index.html`);
        console.log(`envelope ${s.envelopeHash}`);
      }
      break;
    }
    case "dev": {
      const port = rest[0] ? Number(rest[0]) : undefined;
      await devApp(arg ?? ".", port);
      break;
    }
    case "audit": {
      const flags = new Set(rest);
      if (!arg) throw new Error("usage: framekraft audit <envelope.json> [--replay] [--json] [--chain]");
      auditEnvelope(arg, flags.has("--replay"), flags.has("--json"), flags.has("--chain"));
      break;
    }
    case "lint-contrast": {
      const checks = auditPalette(DEFAULT_PALETTE);
      const failed = checks.filter(c => !c.pass);
      const flags = new Set([arg, ...rest].filter((f): f is string => Boolean(f)));
      if (flags.has("--json")) {
        console.log(JSON.stringify({ palette: DEFAULT_PALETTE.name, checks }, null, 2));
      } else if (!failed.length) {
        const tightest = [...checks].sort((a, b) => a.ratio / a.required - b.ratio / b.required)[0];
        console.log(
          `[framekraft] palette "${DEFAULT_PALETTE.name}" — ${checks.length} pairs, all pass ` +
          `(tightest: ${tightest.label} ${tightest.ratio}:${tightest.required})`,
        );
      } else {
        console.log(`[framekraft] palette "${DEFAULT_PALETTE.name}" — ${failed.length} contrast failure(s):`);
        for (const f of failed) {
          console.log(`  ${f.label}: ${f.ratio} (needs ${f.required}) — ${f.fg} on ${f.bg}`);
        }
      }
      if (failed.length) process.exitCode = 1;
      break;
    }
    case "lint-registry": {
      const { violations } = await lintRegistry(arg);
      if (violations.length > 0) process.exitCode = 1;
      break;
    }
    case "lint-presets": {
      // `arg` holds the first flag when the command takes none, so build the
      // set from both positions.
      const flags = new Set([arg, ...rest].filter((f): f is string => Boolean(f)));
      const violations = lintPresets(BUILTIN_PRESETS, {
        propMins: propMinimums(BUILTIN_PROPS),
        enforceMinSize: flags.has("--min-size"),
      });
      const asJson = flags.has("--json");
      if (asJson) {
        console.log(JSON.stringify(violations, null, 2));
      } else if (violations.length === 0) {
        console.log(`[framekraft] preset matrix clean — ${BUILTIN_PRESETS.length} presets × widths 320–1920 × density × motion flags`);
      } else {
        console.log(`[framekraft] ${violations.length} preset-matrix violations:`);
        for (const v of violations.slice(0, 40)) {
          console.log(
            `  ${v.rule} ${v.preset} @${v.width}px (density:${v.lowDensity} rm:${v.reducedMotion} voice:${v.voice}) — ${v.detail}`,
          );
        }
        if (violations.length > 40) console.log(`  … and ${violations.length - 40} more`);
      }
      if (violations.length > 0) process.exitCode = 1;
      break;
    }
    case "verify": {
      const result = verifyCorpus();
      for (const f of result.failures) {
        console.log(`DRIFT ${f.name}: expected ${f.expected}…, got ${f.actual}…`);
      }
      console.log(
        result.ok
          ? `[framekraft] golden corpus verified — ${result.checked} vectors, zero drift`
          : `[framekraft] corpus drift detected (${result.failures.length}/${result.checked})`,
      );
      if (!result.ok) process.exitCode = 1;
      break;
    }
    case "golden": {
      const wantsUpdate = arg === "--update" || rest.includes("--update");
      if (!wantsUpdate) throw new Error("usage: framekraft golden --update");
      const file = updateCorpus();
      const result = verifyCorpus(file);
      console.log(`[framekraft] corpus regenerated → ${file} (${result.checked} vectors, self-check ${result.ok ? "ok" : "FAILED"})`);
      if (!result.ok) process.exitCode = 1;
      break;
    }
    case "new": {
      if (!arg) throw new Error("usage: framekraft new <dir>");
      await scaffoldApp(arg);
      break;
    }
    case "version": {
      console.log(FRAMEKRAFT_VERSION);
      break;
    }
    default: {
      console.log(HELP);
      if (cmd !== undefined && cmd !== "help") process.exitCode = 2;
    }
  }
}

main().catch(err => {
  console.error(`[framekraft] ${err instanceof Error ? err.message : err}`);
  process.exitCode = 1;
});
