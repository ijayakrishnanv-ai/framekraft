/**
 * Hot reload — the pure parts.
 *
 * The interesting decisions are which change does what, and that a CSS update
 * never costs the page its state. Both are decidable without a server.
 */
import { describe, expect, it } from "vitest";
import { classifyChange, injectHmr, sseFrame, HMR_CLIENT } from "../src/cli/hmr";

describe("classifyChange", () => {
  it("swaps stylesheets in place", () => {
    expect(classifyChange("stages/console.css")).toBe("css");
    expect(classifyChange("components/panel.css")).toBe("css");
  });

  it("reloads for anything that changes module state", () => {
    expect(classifyChange("stages/console.tsx")).toBe("reload");
    expect(classifyChange("components/panel.ts")).toBe("reload");
    expect(classifyChange("framekraft.config.json")).toBe("reload");
  });

  it("ignores what the build owns", () => {
    expect(classifyChange("node_modules/x/y.css")).toBe("ignore");
    expect(classifyChange("dist/assets/console.js")).toBe("ignore");
    expect(classifyChange("stages/console.css.map")).toBe("ignore");
  });
});

describe("sseFrame", () => {
  it("is a named event with JSON data", () => {
    const frame = sseFrame("css", "stages/console.css");
    expect(frame.startsWith("event: css\n")).toBe(true);
    expect(frame.endsWith("\n\n")).toBe(true);
    const data = JSON.parse(frame.split("data: ")[1].trim());
    expect(data).toMatchObject({ kind: "css", detail: "stages/console.css" });
    expect(typeof data.at).toBe("number");
  });
});

describe("injectHmr", () => {
  it("adds the client before </body> exactly once", () => {
    const html = "<html><body><div id=\"stage\"></div></body></html>";
    const once = injectHmr(html);
    expect(once).toContain("/__fk/events");
    expect(injectHmr(once)).toBe(once); // idempotent
    expect(once.indexOf("__fk/events")).toBeLessThan(once.indexOf("</body>"));
  });

  it("appends when there is no body tag", () => {
    expect(injectHmr("<div></div>")).toContain(HMR_CLIENT.slice(0, 20));
  });

  it("subscribes to both events and never reloads on css", () => {
    expect(HMR_CLIENT).toContain('addEventListener("css"');
    expect(HMR_CLIENT).toContain('addEventListener("reload"');
    const cssBlock = HMR_CLIENT.slice(HMR_CLIENT.indexOf('addEventListener("css"'), HMR_CLIENT.indexOf('addEventListener("reload"'));
    expect(cssBlock).not.toContain("location.reload");
  });
});
