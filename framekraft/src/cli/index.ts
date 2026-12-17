/**
 * framekraft — CLI entry.
 *
 *   framekraft build <appDir>     prerender + bundle a Framekraft app to dist/
 *   framekraft dev <appDir>       dev server with envelope prerender on rebuild
 *   framekraft audit <env.json>   verify a sealed envelope (--replay --json)
 *   framekraft new <dir>          scaffold a new app
 *   framekraft version            print the framework version
 */

import { FRAMEKRAFT_VERSION } from "../index";
import { auditEnvelope } from "./audit";
import { buildApp } from "./build";
import { devApp } from "./dev";
import { scaffoldApp } from "./scaffold";

const HELP = `framekraft ${FRAMEKRAFT_VERSION} — deterministic generative-UI framework

usage:
  framekraft build <appDir>            bundle + prerender to dist/
  framekraft dev <appDir> [port]       dev server (rebuilds + prerenders)
  framekraft audit <envelope.json>     verify seal  [--replay] [--json]
  framekraft new <dir>                 scaffold a new app
  framekraft version
`;

async function main() {
  const [cmd, arg, ...rest] = process.argv.slice(2);
  switch (cmd) {
    case "build": {
      const summary = await buildApp(arg ?? ".");
      for (const s of summary.stages) {
        console.log(`built ${s.name}: ${s.panels} panels → ${summary.outDir}/index.html`);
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
      if (!arg) throw new Error("usage: framekraft audit <envelope.json> [--replay] [--json]");
      auditEnvelope(arg, flags.has("--replay"), flags.has("--json"));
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
