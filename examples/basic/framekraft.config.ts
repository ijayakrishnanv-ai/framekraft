/**
 * App config — the CLI's entry contract. `framekraft build .` reads this,
 * bundles each stage, prerenders its envelope, and emits dist/.
 */
import { defineConfig } from "framekraft";

export default defineConfig({
  title: "Meridian Ops — Framekraft",
  stages: ["./stages/console.tsx"],
  styles: "./styles.css",
  outDir: "./dist",
});
