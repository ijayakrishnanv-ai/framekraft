/**
 * Framekraft runtime — VNode layer (v0.3).
 *
 * Users author panels and stage chrome as .tsx compiled against
 * framekraft/jsx-runtime. A VNode is a plain description. Three consumers:
 *
 *   renderToString(v)   SSR: the SAME templates the client uses, emitted as
 *                       escaped markup (Phase 3 prerender).
 *   render(v)           first-paint DOM construction (and unit tests).
 *   reconcile(a,b)      keyed in-place patching: existing DOM nodes are
 *                       reused; only text/props/children that changed are
 *                       written. This is what keeps an input's DOM node —
 *                       and therefore its focus, caret and selection — alive
 *                       across intent changes (the Phase 1 exit test).
 *   hydrate(mount, v)   attach to prerendered DOM; replacements counted,
 *                       and non-zero is a failure in dev (Phase 3).
 *
 * The plan's end-state is a build-time compiler emitting {template, bindings}
 * with the runtime never parsing JSX; reconcile() is the small interim that
 * satisfies the node-identity contract until the compiler lands.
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

// ---------------------------------------------------------------- escaping

/** Escape for element text and double-quoted attribute values. */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Escape for inline <script> bodies: every </-sequence and HTML-significant char. */
export function escapeScript(s: string): string {
  return s.replace(/</g, "\\u003c").replace(/-->/g, "--\\>");
}

// ---------------------------------------------------------------- renderToString

function propsToString(props: Record<string, unknown>): string {
  let out = "";
  for (const [key, raw] of Object.entries(props)) {
    if (raw === undefined || raw === null || raw === false) continue;
    if (key === "key" || key === "ref") continue;
    if (key.startsWith("on") && typeof raw === "function") continue; // events are client-only
    if (key === "className") {
      out += ` class="${escapeHtml(String(raw))}"`;
    } else if (key === "style" && typeof raw === "object") {
      const css = Object.entries(raw as Record<string, unknown>)
        .filter(([, v]) => v !== undefined && v !== null)
        .map(([p, v]) => `${p}:${String(v)}`)
        .join(";");
      if (css) out += ` style="${escapeHtml(css)}"`;
    } else if (raw === true) {
      out += ` ${key}`;
    } else {
      out += ` ${key}="${escapeHtml(String(raw))}"`;
    }
  }
  return out;
}

function childToString(child: VChild): string {
  if (child === null || child === undefined || typeof child === "boolean") return "";
  if (typeof child === "string" || typeof child === "number") return escapeHtml(String(child));
  return nodeToString(child);
}

function nodeToString(node: VNode): string {
  if (typeof node.type === "function") {
    return childToString(node.type({ ...node.props, children: node.children }) as VChild);
  }
  if (node.type === Fragment) return node.children.map(childToString).join("");
  const inner = node.children.map(childToString).join("");
  return `<${node.type}${propsToString(node.props)}>${inner}</${node.type}>`;
}

/** SSR entry: one VNode tree → complete, escaped markup. */
export function renderToString(child: VChild): string {
  return childToString(child);
}

// ---------------------------------------------------------------- DOM render

function isValueElement(el: HTMLElement): el is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement {
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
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
    } else if (key === "value" && isValueElement(el)) {
      // A controlled input must write the PROPERTY, and must never write when
      // the value already matches — that write is what moves the caret to the
      // end on every keystroke.
      const next = String(raw);
      if (el.value !== next) el.value = next;
    } else if (key === "checked" && el instanceof HTMLInputElement) {
      if (el.checked !== Boolean(raw)) el.checked = Boolean(raw);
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

// ---------------------------------------------------------------- reconciliation

/** Replace the children of `mount` with a fresh render of `node`. */
export function renderInto(mount: HTMLElement, node: VChild) {
  mount.replaceChildren(render(node));
}

function keyOf(child: VChild, index: number): string {
  if (child !== null && typeof child === "object" && child.props && child.props.key !== undefined) {
    return `k:${String(child.props.key)}`;
  }
  return `i:${index}`;
}

function setProp(el: HTMLElement, key: string, prev: unknown, next: unknown) {
  if (key === "key" || key === "ref") return;
  if (next === undefined || next === null || next === false) {
    if (typeof prev === "function" && key.startsWith("on")) {
      el.removeEventListener(key.slice(2).toLowerCase(), prev as EventListener);
    } else if (prev !== undefined && prev !== null && prev !== false) {
      el.removeAttribute(key === "className" ? "class" : key);
    }
    return;
  }
  if (key === "className") {
    const v = String(next);
    if (el.getAttribute("class") !== v) el.setAttribute("class", v);
  } else if (key === "style" && typeof next === "object") {
    const style = el.style as unknown as Record<string, string>;
    for (const [prop, val] of Object.entries(next as Record<string, unknown>)) {
      const s = val === undefined || val === null ? "" : String(val);
      if (style[prop] !== s) style[prop] = s;
    }
  } else if (key.startsWith("on") && typeof next === "function") {
    const name = key.slice(2).toLowerCase();
    if (typeof prev === "function") el.removeEventListener(name, prev as EventListener);
    el.addEventListener(name, next as EventListener);
  } else if (next === true) {
    if (!el.hasAttribute(key)) el.setAttribute(key, "");
  } else {
    const v = String(next);
    if (el.getAttribute(key) !== v) el.setAttribute(key, v);
  }
}

/**
 * What was last rendered into each DOM node, so component VNodes can be
 * re-invoked and their output diffed against the previous inner tree rather
 * than replaced blindly.
 */
const renderedOf = new WeakMap<Node, VChild>();

/**
 * Patch `node` in place from oldVNode to newVNode. Returns the (possibly
 * replaced) DOM node. Node identity is preserved whenever the VNode type is
 * unchanged — the property that keeps focus alive.
 */
export function patch(node: Node, oldVNode: VChild, newVNode: VChild): Node {
  // Text ↔ text: write only on change.
  if (typeof oldVNode === "string" || typeof oldVNode === "number") {
    if (typeof newVNode === "string" || typeof newVNode === "number") {
      const v = String(newVNode);
      if (node.textContent !== v) node.textContent = v;
      return node;
    }
    return render(newVNode);
  }
  if (typeof newVNode === "string" || typeof newVNode === "number") {
    const t = document.createTextNode(String(newVNode));
    return t;
  }
  if (oldVNode === null || oldVNode === undefined || typeof oldVNode === "boolean") {
    return render(newVNode);
  }
  if (newVNode === null || newVNode === undefined || typeof newVNode === "boolean") {
    return document.createTextNode("");
  }
  // Component functions: re-run with new props, patch the rendered output
  // against the previously-rendered inner tree (kept per DOM node).
  if (typeof newVNode.type === "function") {
    const innerNew = newVNode.type({ ...newVNode.props, children: newVNode.children }) as VChild;
    const innerOld = renderedOf.get(node) ?? innerNew;
    const out = patch(node, innerOld, innerNew);
    renderedOf.set(out, innerNew);
    return out;
  }
  if (oldVNode.type !== newVNode.type) {
    return render(newVNode);
  }
  const el = node as HTMLElement;
  for (const key of Object.keys(oldVNode.props)) setProp(el, key, oldVNode.props[key], newVNode.props[key]);
  for (const key of Object.keys(newVNode.props)) {
    if (!(key in oldVNode.props)) setProp(el, key, undefined, newVNode.props[key]);
  }
  reconcileChildren(el, oldVNode.children, newVNode.children);
  renderedOf.set(el, newVNode);
  return node;
}

function reconcileChildren(parent: HTMLElement, oldChildren: VChild[], newChildren: VChild[]) {
  const keyed = newChildren.some((c, i) => keyOf(c, i).startsWith("k:"));
  const oldByKey = new Map<string, { child: VChild; node: Node }>();
  const oldNodes = [...parent.childNodes];
  oldChildren.forEach((c, i) => {
    oldByKey.set(keyOf(c, i), { child: c, node: oldNodes[i] });
  });

  // Build the new child list, reusing matched nodes via patch().
  const result: Node[] = [];
  const usedOld = new Set<Node>();
  newChildren.forEach((c, i) => {
    const key = keyed ? keyOf(c, i) : `i:${i}`;
    const match = oldByKey.get(key);
    if (match && !usedOld.has(match.node)) {
      const patched = patch(match.node, match.child, c);
      usedOld.add(match.node);
      result.push(patched); // a replaced node is removed below as unmatched
    } else {
      result.push(render(c));
    }
  });

  // Remove old nodes that were not reused.
  for (const { node } of oldByKey.values()) {
    if (!usedOld.has(node) && node.parentNode === parent) parent.removeChild(node);
  }
  // Insert/reorder into final order.
  result.forEach((node, i) => {
    const current = parent.childNodes[i] ?? null;
    if (current !== node) parent.insertBefore(node, current);
  });
}

/**
 * Keyed in-place reconciliation of `parent`'s children from one VChild list
 * to another. Existing DOM nodes survive whenever the VNode shape allows —
 * text writes are guarded (write only on change), event listeners are
 * swapped not stacked, and unmatched nodes are removed only at the end.
 */
export function reconcile(parent: HTMLElement, oldChildren: VChild[], newChildren: VChild[]) {
  reconcileChildren(parent, oldChildren, newChildren);
}

// ---------------------------------------------------------------- hydration

export interface HydrateResult {
  /** DOM nodes that had to be replaced rather than reused. MUST be 0. */
  replacements: number;
  hydrated: number;
}

/**
 * Attach client behavior to prerendered DOM: walk `mount`'s existing children
 * against the client VNode tree, patching in place. Every replacement is
 * counted — a prerender that matches its client templates replaces NOTHING,
 * and the dev server / tests fail loudly when the count is non-zero.
 */
export function hydrate(mount: HTMLElement, node: VChild): HydrateResult {
  let replacements = 0;
  let hydrated = 0;

  function walk(dom: Node, vchild: VChild): Node {
    hydrated++;
    if (typeof vchild === "string" || typeof vchild === "number") {
      if (dom.nodeType === 3) {
        const v = String(vchild);
        if (dom.textContent !== v) {
          replacements++;
          dom.textContent = v;
        }
        return dom;
      }
      replacements++;
      return document.createTextNode(String(vchild));
    }
    if (vchild === null || vchild === undefined || typeof vchild === "boolean") {
      replacements++;
      return document.createTextNode("");
    }
    if (typeof vchild.type === "function") {
      return walk(dom, vchild.type({ ...vchild.props, children: vchild.children }) as VChild);
    }
    if (vchild.type === Fragment) {
      // Flatten: hydrate the first child against this node, remainder against siblings.
      let n = dom;
      for (const c of vchild.children) {
        n = walk(n, c);
        n = n.nextSibling ?? n;
      }
      return dom;
    }
    if (dom.nodeType !== 1 || (dom as Element).tagName.toLowerCase() !== vchild.type) {
      replacements++;
      return render(vchild);
    }
    const el = dom as HTMLElement;
    applyProps(el, vchild.props); // idempotent for matching attrs; events attach
    const domKids = [...el.childNodes];
    vchild.children.forEach((c, i) => {
      const target = domKids[i];
      if (target) {
        const patched = walk(target, c);
        if (patched !== target) el.replaceChild(patched, target);
      } else {
        el.appendChild(render(c));
        replacements++;
      }
    });
    for (let i = vchild.children.length; i < domKids.length; i++) domKids[i].remove();
    return el;
  }

  const result = walk(mount, node);
  if (result !== mount && result.parentNode !== mount) mount.appendChild(result);
  return { replacements, hydrated };
}
