/**
 * Overflow probe — the gate that measures what the kernel cannot see.
 *
 * A panel can satisfy every geometric rule and still clip its content, because
 * only layout knows whether text fits. This drives a real browser over a built
 * site and compares each panel body's scrollHeight/clientHeight.
 *
 * Ratchet semantics: `testdata/overflow-baseline.json` records the clips we
 * already know about. A NEW clip fails the run; a fixed clip shrinks the
 * baseline when you regenerate with --update. That keeps the gate honest
 * without being permanently red over debt the catalogue has not paid yet.
 *
 *   node framekraft/scripts/overflow-probe.mjs <distDir> [--update]
 */

import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { existsSync, readdirSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json",
};

const VIEWPORTS = [
  { w: 390, h: 844, label: "phone" },
  { w: 768, h: 1024, label: "tablet" },
  { w: 1440, h: 900, label: "desktop" },
];

const distDir = resolve(process.argv[2] ?? "examples/basic/dist");
const update = process.argv.includes("--update");
const baselinePath = resolve("framekraft/testdata/overflow-baseline.json");

if (!existsSync(distDir)) {
  console.error(`[probe] no build at ${distDir} — run \`framekraft build\` first`);
  process.exit(2);
}

const routes = readdirSync(distDir)
  .filter(d => statSync(join(distDir, d)).isDirectory())
  .filter(d => existsSync(join(distDir, d, "index.html")));
if (!routes.length) {
  console.error(`[probe] no route directories under ${distDir}`);
  process.exit(2);
}

let puppeteer;
try {
  puppeteer = (await import("puppeteer-core")).default;
} catch {
  console.error("[probe] puppeteer-core is not installed — npm i -D puppeteer-core");
  process.exit(2);
}

const executablePath =
  process.env.PUPPETEER_EXECUTABLE_PATH ??
  ["/usr/local/bin/chromium", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(p => existsSync(p));
if (!executablePath) {
  console.error("[probe] no Chrome/Chromium found — set PUPPETEER_EXECUTABLE_PATH");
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

// Console findings: the runtime reports hydration mismatches and layout
// divergence here. They are the same class of bug as clipping — the DOM not
// honouring the decision — so they get the same ratchet.
const consoleFindings = [];
// Layout divergence is reported, not gated: the measurement races layout
// settlement (fonts, reflow), so it flaps between runs. A flaky gate teaches
// people to re-run until green, which is worse than no gate. Hydration
// mismatches are deterministic and are gated.
const advisory = [];
let currentViewport = "";
page.on("console", m => {
  const text = m.text();
  if (!text.includes("[framekraft]")) return;
  const stable = text.replace(/\d+/g, "N").slice(0, 120);
  if (text.includes("layout divergence")) advisory.push(`${currentViewport}:${stable}`);
  else consoleFindings.push(`${currentViewport}:${stable}`);
});
page.on("pageerror", e => {
  consoleFindings.push(`${currentViewport}:pageerror:${String(e.message).slice(0, 120)}`);
});

const found = [];
for (const route of routes) {
  for (const vp of VIEWPORTS) {
    currentViewport = `${route}@${vp.w}x${vp.h}`;
    await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 1 });
    await page.goto(`http://localhost:${port}/${route}/`, { waitUntil: "networkidle0" });
    await new Promise(r => setTimeout(r, 700));
    const rows = await page.evaluate(() => {
      const out = [];
      for (const panel of document.querySelectorAll("[data-fw-panel]")) {
        const body = panel.querySelector(".fw-panel-body");
        if (!body) continue;
        const dy = Math.round(body.scrollHeight - body.clientHeight);
        const dx = Math.round(body.scrollWidth - body.clientWidth);
        if (dy > 2 || dx > 2) out.push({ id: panel.dataset.fwPanel, dy: Math.max(0, dy), dx: Math.max(0, dx) });
      }
      return out;
    });
    for (const r of rows) found.push({ key: `${route}@${vp.w}x${vp.h}:${r.id}`, dy: r.dy, dx: r.dx });
  }
}

await browser.close();
server.close();

const baseline = existsSync(baselinePath)
  ? JSON.parse(await readFile(baselinePath, "utf8"))
  : { known: [], knownConsole: [] };
const known = new Set(baseline.known);
const knownConsole = new Set(baseline.knownConsole ?? []);
const current = found.map(f => f.key);
const fresh = current.filter(k => !known.has(k));
const fixed = [...known].filter(k => !current.includes(k));
const freshConsole = [...new Set(consoleFindings)].filter(k => !knownConsole.has(k));

console.log(`[probe] ${routes.length} routes × ${VIEWPORTS.length} viewports — ${current.length} clipped panel(s)`);
for (const f of found) console.log(`  clip ${f.key} (y+${f.dy}px, x+${f.dx}px)`);
if (fixed.length) console.log(`[probe] ${fixed.length} baseline entr(ies) no longer clip — regenerate with --update to ratchet down`);

if (update) {
  await writeFile(baselinePath, JSON.stringify({
    known: current.sort(),
    knownConsole: [...new Set(consoleFindings)].sort(),
  }, null, 2) + "\n");
  console.log(`[probe] baseline written: ${baselinePath}`);
  process.exit(0);
}

if (fresh.length) {
  console.error(`[probe] FAIL — ${fresh.length} NEW clip(s) not in the baseline:`);
  for (const f of fresh) console.error(`  ${f}`);
  process.exitCode = 1;
}
if (freshConsole.length) {
  console.error(`[probe] FAIL — ${freshConsole.length} NEW console finding(s):`);
  for (const f of freshConsole) console.error(`  ${f}`);
  process.exitCode = 1;
}
if (advisory.length) {
  console.log(`[probe] ${new Set(advisory).size} advisory divergence report(s) — not gated (see claims.md)`);
}
if (!fresh.length && !freshConsole.length) {
  console.log(`[probe] no new clips; ${new Set(consoleFindings).size} known console finding(s)`);
}
