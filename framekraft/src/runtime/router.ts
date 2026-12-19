/**
 * Framekraft runtime — the router.
 *
 * Deliberately small: a route is a path and a stage. Navigating tears the old
 * stage down and mounts the new one, which is honest — two stages have two
 * catalogues, two data sources and two envelopes, and pretending they are one
 * continuous page would hide that.
 *
 * The build already emits one HTML file and one sealed envelope per stage, so
 * every route works on a cold load without JavaScript doing the routing. This
 * only handles navigation *within* a loaded page: it swaps the stage and pushes
 * history, and the back button swaps it back.
 */

import { mountStage, type StageDefinition, type StageHandle } from "./stage";

export interface Route {
  /** Exact path, e.g. "/pricing". "*" matches anything not claimed. */
  path: string;
  /** A stage, or a factory so a stage is built fresh on each entry. */
  stage: StageDefinition | (() => StageDefinition);
}

export interface RouterHandle {
  /** Navigate programmatically; resolves to the path actually shown. */
  navigate(to: string, options?: { replace?: boolean }): string;
  /** The path currently mounted. */
  current(): string;
  /** The live stage, or null before the first mount. */
  stage(): StageHandle | null;
  /** Unmount the stage and stop listening. */
  destroy(): void;
}

/** Pure: which route wins for a path. Exact match first, then "*". */
export function matchRoute(routes: Route[], path: string): Route | null {
  const clean = normalize(path);
  for (const route of routes) if (route.path !== "*" && normalize(route.path) === clean) return route;
  return routes.find(r => r.path === "*") ?? null;
}

export function normalize(path: string): string {
  const withoutQuery = path.split("?")[0].split("#")[0];
  if (!withoutQuery) return "/";
  const trimmed = withoutQuery.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}

export interface RouterOptions {
  /** Where to start when the URL is empty. Default "/". */
  initial?: string;
  /** Called after each mount, for titles or analytics. */
  onNavigate?: (path: string, route: Route) => void;
}

export function createRouter(
  mount: HTMLElement,
  routes: Route[],
  options: RouterOptions = {},
): RouterHandle {
  let handle: StageHandle | null = null;
  let currentPath = "";

  const resolve = (route: Route): StageDefinition =>
    typeof route.stage === "function" ? route.stage() : route.stage;

  const show = (path: string): string => {
    const target = normalize(path);
    const route = matchRoute(routes, target);
    if (!route) {
      // No match and no "*": leave what is mounted alone rather than blanking
      // the page. A 404 is a route the app declares, not a failure mode the
      // router invents.
      return currentPath;
    }
    if (handle && currentPath === target) return currentPath;

    handle?.destroy();
    mount.replaceChildren();
    handle = mountStage(mount, resolve(route));
    currentPath = target;
    options.onNavigate?.(target, route);
    return target;
  };

  const navigate = (to: string, nav: { replace?: boolean } = {}): string => {
    const shown = show(to);
    if (shown !== currentPath) return shown;
    if (typeof window === "undefined" || !window.history) return shown;
    if (nav.replace) window.history.replaceState({ fk: shown }, "", shown);
    else window.history.pushState({ fk: shown }, "", shown);
    return shown;
  };

  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const anchor = (event.target as HTMLElement | null)?.closest?.("[data-fk-link]") as HTMLElement | null;
    if (!anchor) return;
    const to = anchor.getAttribute("data-fk-link") || anchor.getAttribute("href");
    if (!to || /^https?:|^mailto:|^#/.test(to)) return;
    event.preventDefault();
    navigate(to);
  };

  const onPop = () => show(window.location.pathname);

  if (typeof window !== "undefined") {
    window.addEventListener("click", onClick);
    window.addEventListener("popstate", onPop);
  }

  const start = options.initial
    ?? (typeof window !== "undefined" ? window.location.pathname : "/");
  show(start);

  return {
    navigate,
    current: () => currentPath,
    stage: () => handle,
    destroy() {
      if (typeof window !== "undefined") {
        window.removeEventListener("click", onClick);
        window.removeEventListener("popstate", onPop);
      }
      handle?.destroy();
      handle = null;
    },
  };
}
