/**
 * Meridian Ops console — a user-authored Framekraft stage.
 *
 * This single file is the whole app: initial vectors (what the operator
 * seems to want), data records bound by contentKey, panel renderers, intent
 * chips. The kernel decides which catalog preset wins for any (u, d, c) and
 * where every panel sits; clicking a chip re-runs the Director and the stage
 * FLIP-morphs. `framekraft build` prerenders this stage's envelope — the
 * client resumes from the seal without re-deriving the layout.
 *
 * The same file imports safely under Node (mount is guarded), so the CLI's
 * prerender can import it directly.
 */

import { defineStage, INTENT_CHIPS, mountStage, staticSource } from "framekraft";
import { CONTENT } from "../components/content";

const stage = defineStage({
  name: "console",
  initial: {
    intent: { monitoring: 0.9, informational: 0.35 },
    topology: { series: 0.9, scalar: 0.7, list: 0.6, table: 0.4 },
    context: {},
  },
  chips: INTENT_CHIPS.map(c => ({ label: c.label, intent: c.intent, context: c.context })),
  // The data engine: records resolve through a source, and the topology the
  // kernel scores is DERIVED from their shape rather than hand-typed.
  source: staticSource(CONTENT, { id: "meridian-demo" }),
});

export default stage;

if (typeof document !== "undefined") {
  const host = document.getElementById("stage");
  if (host) mountStage(host, stage);
}
