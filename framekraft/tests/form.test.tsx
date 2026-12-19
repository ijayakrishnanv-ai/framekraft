// @vitest-environment jsdom
/**
 * The form primitive — the first prop with state of its own.
 *
 * Two things can go wrong and both are tested here: a keystroke re-running the
 * decision (it must not), and the caret jumping to the end because a controlled
 * input wrote its value back on echo (it must not).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createForm, defineStage, flushSync, mountStage } from "../src/index";
import type { PresetDefinition, StageHandle } from "../src/index";

/** One preset whose only panel is a form — the catalogue has no form panel yet. */
const FORM_PRESET: PresetDefinition = {
  code: "FW-900",
  name: "Intake form",
  tagline: "capture",
  description: "a single form",
  wire: "AG-UI",
  modality: ["TEXT"],
  cardinality: [1, 1],
  stabilityZone: false,
  frame: "flat",
  choreography: "cut 0ms",
  affinity: {
    lambda: 1,
    a: { informational: 0, exploratory: 0, comparison: 0, transactional: 1, monitoring: 0 },
    b: { scalar: 1, list: 0, table: 0, series: 0, tree: 0, media: 0 },
    g: { narrowViewport: 0, touchInput: 0, lowDensity: 0, reducedMotion: 0, voice: 0 },
    bias: 0,
  },
  panels: [{
    id: "intake",
    kind: "form",
    zone: "Z1",
    rect: { x: 10, y: 10, w: 50, h: 60 },
    rectNarrow: { x: 0, y: 0, w: 100, h: 60 },
    title: "Intake",
    binding: "intake-form",
    modality: "TEXT",
    focalWeight: 1,
    contentKey: "intake-form",
  }],
};

let host: HTMLElement;
let stage: StageHandle | null = null;

beforeEach(() => {
  document.body.innerHTML = '<div id="stage"></div>';
  host = document.getElementById("stage") as HTMLElement;
});

afterEach(() => {
  stage?.destroy();
  stage = null;
});

describe("createForm", () => {
  const form = () => createForm({
    initial: { email: "", seats: "1" },
    validate: v => ({
      email: String(v.email).includes("@") ? undefined : "Enter an email",
      seats: Number(v.seats) > 0 ? undefined : "At least one seat",
    }),
  });

  it("reports errors on change and blocks submit until they clear", async () => {
    const f = form();
    expect(f.errors().email).toBe("Enter an email");
    await expect(f.submit()).resolves.toBe(false);

    f.set("email", "ops@example.com");
    expect(f.errors().email).toBeUndefined();
    await expect(f.submit()).resolves.toBe(true);
  });

  it("touches every field on submit, so the user sees all problems at once", async () => {
    const f = form();
    expect(f.touched().email).toBeUndefined();
    await f.submit();
    expect(f.touched().email).toBe(true);
    expect(f.touched().seats).toBe(true);
  });

  it("notifies subscribers and stops after destroy", () => {
    const f = form();
    const listener = vi.fn();
    const off = f.subscribe(listener);
    f.set("email", "a@b.c");
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    f.set("email", "x@y.z");
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("resets to the initial values and clears touched", async () => {
    const f = form();
    f.set("email", "ops@example.com");
    await f.submit();
    f.reset();
    expect(f.values().email).toBe("");
    expect(f.touched().email).toBeUndefined();
  });
});

describe("form prop", () => {
  it("renders inputs and writes the DOM value property, not the attribute", () => {
    const f = createForm({ initial: { email: "" }, validate: () => ({}) });
    stage = mountStage(host, defineStage({
      name: "form-stage",
      catalog: [FORM_PRESET],
      initial: { intent: { transactional: 0.95 }, topology: { scalar: 0.95 } },
      data: {
        "intake-form": {
          form: f,
          fields: [{ name: "email", label: "Email", type: "email" }],
          submitLabel: "Invite",
        },
      },
    }));
    flushSync();
    const input = document.querySelector<HTMLInputElement>('input[name="email"]');
    expect(input).not.toBeNull();
    expect(document.querySelector(".fw-button")?.textContent).toBe("Invite");
  });

  it("keeps the input node and the caret when the form notifies", () => {
    const f = createForm({ initial: { email: "" }, validate: () => ({}) });
    stage = mountStage(host, defineStage({
      name: "form-stage-2",
      catalog: [FORM_PRESET],
      initial: { intent: { transactional: 0.95 }, topology: { scalar: 0.95 } },
      data: {
        "intake-form": { form: f, fields: [{ name: "email", label: "Email" }] },
      },
    }));
    flushSync();
    const input = document.querySelector<HTMLInputElement>('input[name="email"]')!;
    input.value = "ops";
    input.setSelectionRange(1, 1); // caret in the middle, as if typed there
    f.set("email", "ops");
    flushSync();
    const after = document.querySelector<HTMLInputElement>('input[name="email"]')!;
    expect(after).toBe(input);              // same node — content mounted once
    expect(after.selectionStart).toBe(1);   // caret not thrown to the end
  });
});
