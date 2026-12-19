/**
 * Framekraft CLI — hot reload, honestly scoped.
 *
 * Two kinds of change, two behaviours:
 *
 *   CSS  → the stylesheet is swapped in place. No reload, no lost state, so a
 *          form keeps what the user typed while you adjust spacing.
 *   JS   → the page reloads. Module state cannot be preserved safely by a
 *          bundler that has already re-executed the module graph, and pretending
 *          otherwise is how HMR frameworks end up with ghost state.
 *
 * Transport is Server-Sent Events, not a websocket: it is one HTTP response
 * that stays open, it reconnects on its own, and it needs no dependency.
 *
 * The pure parts live here so they can be tested without a server.
 */

export type ChangeKind = "css" | "reload" | "ignore";

/** What a changed file should do to the running page. */
export function classifyChange(filename: string): ChangeKind {
  const clean = filename.replace(/\\/g, "/");
  if (clean.includes("node_modules") || clean.startsWith("dist/") || clean.includes("/dist/")) return "ignore";
  if (clean.endsWith(".css")) return "css";
  if (/\.(tsx?|jsx?|json|html)$/.test(clean)) return "reload";
  return "ignore";
}

/** One SSE frame. Named events so the client can switch on them. */
export function sseFrame(kind: Exclude<ChangeKind, "ignore">, detail: string): string {
  const payload = JSON.stringify({ kind, detail, at: Date.now() });
  return `event: ${kind}\ndata: ${payload}\n\n`;
}

/**
 * The client injected into every dev page. Deliberately tiny and dependency
 * free; it lives as a string because it must not be part of the app bundle.
 */
export const HMR_CLIENT = `
(function () {
  if (typeof EventSource === "undefined") return;
  var es = new EventSource("/__fk/events");
  es.addEventListener("css", function () {
    // Swap every stylesheet, keeping the DOM and its state exactly as it is.
    var links = document.querySelectorAll('link[rel="stylesheet"]');
    for (var i = 0; i < links.length; i++) {
      var link = links[i];
      var base = (link.getAttribute("href") || "").split("?")[0];
      link.setAttribute("href", base + "?v=" + Date.now());
    }
    console.log("[framekraft] css updated");
  });
  es.addEventListener("reload", function (e) {
    console.log("[framekraft] reloading — " + (e.data || "source changed"));
    location.reload();
  });
})();
`;

/** Inject the client into a served HTML document, once. */
export function injectHmr(html: string): string {
  if (html.includes("/__fk/events")) return html;
  const tag = `<script>${HMR_CLIENT}</script>`;
  return html.includes("</body>")
    ? html.replace("</body>", `${tag}</body>`)
    : html + tag;
}
