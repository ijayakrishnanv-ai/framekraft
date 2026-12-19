/**
 * Framekraft package build — publishes the framework as a real npm package:
 *
 *   dist/index.mjs        framework public API (bundle)
 *   dist/jsx-runtime.mjs  JSX transform target (jsxImportSource: "framekraft")
 *   dist/host-react.mjs   React bridge (react external — peer supplies it)
 *   dist/cli.mjs          the framekraft CLI (esbuild external)
 *   dist/*.d.ts           declaration emit from tsconfig.build.json
 *
 * Run: node scripts/build-package.mjs   (from framekraft/ or the repo root)
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(pkgRoot, "dist");
process.chdir(pkgRoot);

if (existsSync(dist)) rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const common = {
  bundle: true,
  format: "esm",
  target: "es2022",
  sourcemap: true,
  logLevel: "silent",
  // Comments are documentation, not runtime. They were shipping in the bundle
  // and were a third of its weight; the .d.ts files carry the API docs.
  minifyWhitespace: true,
  minifySyntax: true,
};

/** Entry points that ship as published modules. */
const entries = [
  { entry: "src/index.ts", out: "index.mjs" },
  { entry: "src/jsx-runtime.ts", out: "jsx-runtime.mjs" },
  { entry: "src/host-react.tsx", out: "host-react.mjs", external: ["react", "react-dom"] },
  { entry: "src/cli/index.ts", out: "cli.mjs", external: ["esbuild"], platform: "node", banner: "#!/usr/bin/env node" },
];

for (const e of entries) {
  await esbuild.build({
    ...common,
    platform: e.platform ?? "browser",
    // Absolute entry points: esbuild captures absWorkingDir when its module
    // loads, which is before the chdir above, so a relative entry resolves
    // against whatever directory the script was invoked from.
    entryPoints: [join(pkgRoot, e.entry)],
    outfile: join(dist, e.out),
    ...(e.external ? { external: e.external } : {}),
    ...(e.banner ? { banner: { js: e.banner } } : {}),
  });
  console.log(`built dist/${e.out}`);
}

// Declaration emit — tsconfig.build.json extends the repo's framekraft
// project with emit enabled and declaration output into dist/.
const tsconfigBuild = join(pkgRoot, "tsconfig.build.json");
if (existsSync(tsconfigBuild)) {
  execFileSync("npx", ["tsc", "-p", tsconfigBuild], { stdio: "inherit" });
} else {
  console.warn("tsconfig.build.json not found — skipping .d.ts emit");
}

console.log("[framekraft] package build complete");
