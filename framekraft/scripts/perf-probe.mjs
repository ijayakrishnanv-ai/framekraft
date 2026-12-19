/**
 * Performance probe — the numbers a phone would see, not a laptop.
 *
 * Runs the built site in Chromium at 390×844 with the CPU throttled 4×, which
 * is the standard approximation of a mid-tier Android. Reports FCP, LCP, total
 * blocking time and long-task count, then fails when they exceed the budget.
 *
 *   node framekraft/scripts/perf-probe.mjs <distDir> [--json]
 */

import { createServer } from "node:http";
import { existsSync, readdirSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png",
};

/** Budgets for a mid-tier phone. Generous, and still meaningful. */
export const BUDGET = { fcp: 1800, lcp: 2500, tbt: 300 };

const distDir = resolve(process.argv[2] ?? "examples/basic/dist");
const asJson = process.argv.includes("--json");

if (!existsSync(distDir)) {
  console.error(`[perf] no build at ${distDir} — run \`framekraft build\` first`);
  process.exit(2);
}

const routes = readdirSync(distDir)
  .filter(d => statSync(join(distDir, d)).isDirectory())
  .filter(d => existsSync(join(distDir, d, "index.html")));
if (!routes.length) {
  console.error("[perf] no route directories under " + distDir);
  process.exit(2);
}

let puppeteer;
try {
  puppeteer = (await import("puppeteer-core")).default;
} catch {
  console.error("[perf] puppeteer-core is not installed — npm i -D puppeteer-core");
  process.exit(2);
}
const executablePath =
  process.env.PUPPETEER_EXECUTABLE_PATH ??
  ["/usr/local/bin/chromium", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(p => existsSync(p));
if (!executablePath) {
  console.error("[perf] no Chrome/Chromium found — set PUPPETEER_EXECUTABLE_PATH");
  process.exit(2);
}

const server = createServer(async (req, res) => {
  const url = decodeURIComponent((req.url ?? "/").split("?")[0]);
  const file = join(distDir, url.endsWith("/") ? `${url}index.html` : url);
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
});
await new Promise(r => server.listen(0, r));
const port = server.address().port;

const browser = await puppeteer.launch({ executablePath, args: ["--no-sandbox", "--disable-gpu"] });
const page = await browser.newPage();
const cdp = await page.target().createCDPSession();
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

// LCP and long tasks are only reliable through an observer registered before
// the document runs; getEntriesByType returns nothing for LCP in this build.
await page.evaluateOnNewDocument(() => {
  window.__perf = { lcp: 0, longTasks: [] };
  try {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) window.__perf.lcp = entry.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  } catch {}
  try {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) window.__perf.longTasks.push(entry.duration);
    }).observe({ type: "longtask", buffered: true });
  } catch {}
});

const results = [];
for (const route of routes) {
  await page.goto(`http://localhost:${port}/${route}/`, { waitUntil: "networkidle0" });
  // let the stage mount and settle
  await new Promise(r => setTimeout(r, 800));

  const metrics = await page.evaluate(() => {
    const paint = performance.getEntriesByType("paint");
    const fcp = paint.find(p => p.name === "first-contentful-paint")?.startTime ?? 0;
    const lcp = window.__perf?.lcp ?? 0;
    const longTasks = window.__perf?.longTasks ?? [];
    const tbt = longTasks.reduce((sum, d) => sum + Math.max(0, d - 50), 0);
    const panels = document.querySelectorAll("[data-fw-panel]").length;
    return {
      fcp: Math.round(fcp),
      lcp: Math.round(lcp),
      tbt: Math.round(tbt),
      longTasks: longTasks.length,
      panels,
      transferBytes: performance.getEntriesByType("resource")
        .reduce((sum, r) => sum + (r.transferSize || 0), 0),
    };
  });
  results.push({ route, ...metrics });
}

await browser.close();
server.close();

if (asJson) {
  console.log(JSON.stringify({ viewport: "390x844", cpuThrottle: 4, budget: BUDGET, results }, null, 2));
} else {
  console.log(`[perf] 390×844, CPU 4× slower — ${results.length} route(s)`);
  console.log("  route        FCP    LCP    TBT   long  panels   bytes");
  for (const r of results) {
    const flag = r.fcp > BUDGET.fcp || r.lcp > BUDGET.lcp || r.tbt > BUDGET.tbt ? " ✗" : "";
    console.log(
      `  ${r.route.padEnd(12)} ${String(r.fcp).padStart(4)}ms ${String(r.lcp).padStart(5)}ms ` +
      `${String(r.tbt).padStart(5)}ms ${String(r.longTasks).padStart(4)} ${String(r.panels).padStart(6)} ` +
      `${String(Math.round(r.transferBytes / 1024)).padStart(6)}KB${flag}`,
    );
  }
  console.log(`  budget       ${BUDGET.fcp}ms  ${BUDGET.lcp}ms   ${BUDGET.tbt}ms`);
}

const over = results.filter(r => r.fcp > BUDGET.fcp || r.lcp > BUDGET.lcp || r.tbt > BUDGET.tbt);
if (over.length) {
  console.error(`[perf] FAIL — ${over.length} route(s) over budget: ${over.map(r => r.route).join(", ")}`);
  process.exitCode = 1;
}
