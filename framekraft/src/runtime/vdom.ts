/**
 * Framekraft runtime — VNode layer.
 *
 * Users author panels and stage chrome as .tsx compiled against
 * framekraft/jsx-runtime. A VNode is a plain description; `render` mounts it
 * to real DOM. Component functions receive (props, children) and return
 * VNodes. This is intentionally minimal — the framework differentiates on
 * the Director kernel and layout morphing, not on a virtual-DOM diff engine
 * (content re-renders wholesale inside its panel; the layout never re-renders,
 * it morphs).
 *
 * Testing: render() is pure DOM construction — unit-test renderer output by
 * mounting into jsdom or a real browser page and asserting structure.
 */

export type ComponentFn = (props: Record<string, unknown>) => VNode | VChild;

export interface VNode {
  type: string | ComponentFn;
  props: Record<string, unknown>;
  children: VChild[];
}

export type VChild = VNode | string | number | null | undefined | boolean;

export const Fragment = "__fw_fragment__";

function flatten(children: unknown[]): VChild[] {
  const out: VChild[] = [];
  for (const c of children) {
    if (Array.isArray(c)) out.push(...flatten(c));
    else if (c !== null && c !== undefined && typeof c !== "boolean") out.push(c as VChild);
  }
  return out;
}

export function h(
  type: string | ComponentFn,
  props: Record<string, unknown> | null,
  ...children: unknown[]
): VNode {
  return { type, props: props ?? {}, children: flatten(children) };
}

function applyProps(el: HTMLElement, props: Record<string, unknown>) {
  for (const [key, raw] of Object.entries(props)) {
    if (raw === undefined || raw === null || raw === false) continue;
    if (key === "key" || key === "ref") continue;
    if (key === "className") {
      el.setAttribute("class", String(raw));
    } else if (key === "style" && typeof raw === "object") {
      for (const [prop, val] of Object.entries(raw as Record<string, unknown>)) {
        if (val !== undefined && val !== null) {
          (el.style as unknown as Record<string, string>)[prop] = String(val);
        }
      }
    } else if (key.startsWith("on") && typeof raw === "function") {
      el.addEventListener(key.slice(2).toLowerCase(), raw as EventListener);
    } else if (raw === true) {
      el.setAttribute(key, "");
    } else {
      el.setAttribute(key, String(raw));
    }
  }
}

export function render(child: VChild): Node {
  if (child === null || child === undefined || typeof child === "boolean") {
    return document.createTextNode("");
  }
  if (typeof child === "string" || typeof child === "number") {
    return document.createTextNode(String(child));
  }
  if (typeof child.type === "function") {
    return render(child.type({ ...child.props, children: child.children }) as VChild);
  }
  if (child.type === Fragment) {
    const frag = document.createDocumentFragment();
    for (const c of child.children) frag.appendChild(render(c));
    return frag;
  }
  const el = document.createElement(child.type);
  applyProps(el, child.props);
  for (const c of child.children) el.appendChild(render(c));
  return el;
}

/** Replace the children of `mount` with a fresh render of `node`. */
export function renderInto(mount: HTMLElement, node: VChild) {
  mount.replaceChildren(render(node));
}
