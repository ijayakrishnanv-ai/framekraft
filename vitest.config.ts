import { defineConfig } from "vitest/config";
import path from "path";

const templateRoot = path.resolve(import.meta.dirname);

export default defineConfig({
  root: templateRoot,
  resolve: {
    alias: {
      "framekraft/jsx-runtime": path.resolve(templateRoot, "framekraft/src/jsx-runtime.ts"),
      "framekraft/jsx-dev-runtime": path.resolve(templateRoot, "framekraft/src/jsx-runtime.ts"),
      "framekraft": path.resolve(templateRoot, "framekraft/src/index.ts"),
      "@": path.resolve(templateRoot, "src"),
      "@contracts": path.resolve(templateRoot, "contracts"),
      "@assets": path.resolve(templateRoot, "attached_assets"),
    },
  },
  esbuild: { jsx: "automatic", jsxImportSource: "framekraft" },
  test: {
    environment: "node",
    include: ["api/**/*.test.ts", "api/**/*.spec.ts", "framekraft/**/*.test.ts", "framekraft/**/*.test.tsx"],
  },
});
