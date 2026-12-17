import { Fragment, h, type ComponentFn, type VNode } from "./runtime/vdom";

export { Fragment };

export namespace JSX {
  export type Element = VNode;
  export interface ElementChildrenAttribute {
    children: unknown;
  }
  export type IntrinsicElements = Record<string, unknown>;
  export interface ElementAttributesProperty {
    props: unknown;
  }
}

export function jsx(type: unknown, props: Record<string, unknown> | null, key?: string): VNode {
  const { children, ...rest } = props ?? {};
  if (key !== undefined) rest.key = key;
  return h(type as string | ComponentFn, rest, children);
}

export const jsxs = jsx;
export const jsxDEV = jsx;
