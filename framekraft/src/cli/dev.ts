/**
 * Framekraft CLI — `framekraft dev <appDir>`.
 *
 * Development server: rebuilds (bundle + envelope prerender) on every change
 * to the app's stage/component/config/css files, then serves the result
 * statically. The served page is byte-identical in shape to `build` output —
 * dev runs the same prerender path, so envelope resume is exercised while
 * developing, not only in production.
 */

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { watch } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { buildApp } from "./build";
import { loadConfig } from "./config";
import { classifyChange, injectHmr, sseFrame } from "./hmr";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};

export async function devApp(appDir: string, portArg?: number) {
  const cfg = await loadConfig(appDir);
  const port = portArg ?? cfg.port ?? 4730;

  let building = false;
  let rebuildQueued = false;
  async function rebuild(reason: string) {
    if (building) {
      rebuildQueued = true;
      return;
    }
    building = true;
    try {
      const t0 = Date.now();
      const summary = await buildApp(appDir, cfg);
      for (const s of summary.stages) {
        console.log(`  ${s.name}: ${s.panels} panels, envelope ${s.envelopeHash.slice(0, 16)}…  (${Date.now() - t0}ms)`);
      }
      if (reason) console.log(`[framekraft] rebuilt — ${reason}`);
      if (reason) {
        const kind = classifyChange(reason);
        if (kind === "css") broadcast("css", reason);
        else if (kind === "reload") broadcast("reload", reason);
      }
    } catch (err) {
      console.error("[framekraft] build failed:", err instanceof Error ? err.message : err);
    } finally {
      building = false;
      if (rebuildQueued) {
        rebuildQueued = false;
        void rebuild("");
      }
    }
  }

  /** Open SSE streams — one per connected page. */
  const clients = new Set<ServerResponse>();

  const broadcast = (kind: "css" | "reload", detail: string) => {
    const frame = sseFrame(kind, detail);
    for (const client of [...clients]) {
      try {
        client.write(frame);
      } catch {
        clients.delete(client);
      }
    }
  };

  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]);

    if (urlPath === "/__fk/events") {
      res.writeHead(200, {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
        connection: "keep-alive",
      });
      res.write(": connected\n\n");
      clients.add(res);
      req.on("close", () => clients.delete(res));
      return;
    }
    // Directory routes serve their index.html — without this every route other
    // than "/" 404s, because the path names a directory and readFile needs a file.
    const isDirectoryRoute = urlPath === "/" || urlPath.endsWith("/") || !extname(urlPath);
    const relative = urlPath === "/" ? "index.html" : urlPath;
    let filePath = normalize(join(cfg.outDir, isDirectoryRoute ? `${relative.replace(/\/$/, "")}/index.html` : relative));
    if (!filePath.startsWith(normalize(cfg.outDir))) {
      res.writeHead(403).end("forbidden");
      return;
    }
    readFile(filePath)
      .then(data => {
        const type = MIME[extname(filePath)] ?? "application/octet-stream";
        res.writeHead(200, { "content-type": type, "cache-control": "no-store" });
        res.end(extname(filePath) === ".html" ? injectHmr(data.toString("utf8")) : data);
      })
      .catch(() => {
        res.writeHead(404).end("not found");
      });
  });

  server.listen(port, () => {
    console.log(`[framekraft] dev server → http://localhost:${port}`);
    console.log(`[framekraft] watching ${appDir}`);
  });

  const watcher = watch(appDir, { recursive: true }, (_event, filename) => {
    if (!filename) return;
    if (filename.includes("node_modules") || filename.includes(cfg.outDir)) return;
    if (!/\.(tsx?|css|json)$/.test(filename)) return;
    void rebuild(filename);
  });

  await rebuild("initial");
  return { server, watcher, rebuild };
}
