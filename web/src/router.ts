import { useMemo, useSyncExternalStore } from "react";
import { appBase } from "./base";

const APP_ROUTES = {
  library: "/",
  add: "/add",
  wishlist: "/wishlist",
  addWishlist: "/wishlist/add",
  book: "/books/:id",
  import: "/import",
  stats: "/stats",
  login: "/login",
} as const;

const DEV_ROUTES = {
  devScanner: "/dev/scanner",
} as const;

export const ROUTES = { ...APP_ROUTES, ...DEV_ROUTES } as const;

export type RouteName = keyof typeof ROUTES;

type ParamNames<P extends string> = P extends `${string}:${infer Name}/${infer Rest}`
  ? Name | ParamNames<`/${Rest}`>
  : P extends `${string}:${infer Name}`
    ? Name
    : never;

export type RouteParams<N extends RouteName> = { [K in ParamNames<(typeof ROUTES)[N]>]: string };

export type Route = { [N in RouteName]: { name: N; params: RouteParams<N> } }[RouteName];
export type RouteOf<N extends RouteName> = Extract<Route, { name: N }>;

export const LIBRARY: RouteOf<"library"> = { name: "library", params: {} };
export const ADD_BOOK: RouteOf<"add"> = { name: "add", params: {} };
export const WISHLIST: RouteOf<"wishlist"> = { name: "wishlist", params: {} };
export const ADD_TO_WISHLIST: RouteOf<"addWishlist"> = { name: "addWishlist", params: {} };
export const IMPORT_CSV: RouteOf<"import"> = { name: "import", params: {} };
export const STATS: RouteOf<"stats"> = { name: "stats", params: {} };
export const LOGIN: RouteOf<"login"> = { name: "login", params: {} };

export function bookRoute(id: number | string): RouteOf<"book"> {
  return { name: "book", params: { id: String(id) } };
}

export function route<N extends RouteName>(name: N, params: RouteParams<N>): RouteOf<N> {
  return { name, params } as RouteOf<N>;
}

type RouteTable = Readonly<Record<string, string>>;

function activeTable(): RouteTable {
  return import.meta.env.DEV ? ROUTES : APP_ROUTES;
}

function segments(path: string): string[] {
  return path.split("/").filter((segment) => segment !== "");
}

export function matchRoute(
  pathname: string,
  base: string = appBase(),
  table: RouteTable = activeTable(),
): Route | null {
  const root = base.replace(/\/+$/, "");
  if (pathname !== root && !pathname.startsWith(`${root}/`)) return null;
  const parts = segments(pathname.slice(root.length));

  for (const [name, pattern] of Object.entries(table)) {
    const expected = segments(pattern);
    if (expected.length !== parts.length) continue;
    const params: Record<string, string> = {};
    const matches = expected.every((segment, index) => {
      const part = parts[index] ?? "";
      if (!segment.startsWith(":")) return segment === part;
      const value = decode(part);
      if (value === null || value.trim() === "") return false;
      params[segment.slice(1)] = value;
      return true;
    });
    if (matches) return { name, params } as Route;
  }
  return null;
}

function decode(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

export function pathFor(to: Route, base: string = appBase()): string {
  const pattern: string = ROUTES[to.name];
  const params = to.params as Record<string, string>;
  const filled = segments(pattern).map((segment) =>
    segment.startsWith(":") ? encodeURIComponent(params[segment.slice(1)] ?? "") : segment,
  );
  return `${base}${filled.join("/")}`;
}

export function sameRoute(a: Route, b: Route): boolean {
  return a.name === b.name && pathFor(a, "/") === pathFor(b, "/");
}

export type Place = "library" | "add" | "wishlist";

export function placeOf(to: Route): Place | null {
  switch (to.name) {
    case "library":
    case "book":
    case "import":
    case "stats":
      return "library";
    case "add":
      return "add";
    case "wishlist":
    case "addWishlist":
      return "wishlist";
    default:
      return null;
  }
}

const NAVIGATE_EVENT = "shelfmark:navigate";

interface HistoryState {
  shelfmarkDepth?: number;
  shelfmarkFrom?: string;
}

function currentState(): HistoryState {
  return (window.history.state as HistoryState | null) ?? {};
}

function depth(): number {
  const { shelfmarkDepth } = currentState();
  return typeof shelfmarkDepth === "number" ? shelfmarkDepth : 0;
}

/** The entry on the screen. A `popstate` comes after the address has changed, so this says where it left from. */
let here = { depth: 0, path: "", href: "" };
/** A Back or Forward that a page holds, from its `popstate` until the page's own entry is shown again. */
let undoing: { steps: number; again?: ReturnType<typeof setTimeout> } | null = null;
let ask: ((leave: () => void) => void) | null = null;

const QUIET_MS = 100;

/**
 * Asks before the page is left, until the returned function is called. `ask` gets the move to make when the answer is
 * yes; for no there is nothing to do. One form on a page, so there is one ask.
 */
export function askBeforeLeaving(next: (leave: () => void) => void): () => void {
  ask = next;
  return () => {
    if (ask === next) ask = null;
  };
}

/** Makes a move that leaves the page, after its question if it has one. */
export function leaveBy(move: () => void): void {
  if (ask === null) return move();
  ask(() => {
    ask = null;
    move();
  });
}

export function navigate(to: Route, options: { replace?: boolean } = {}): void {
  const path = pathFor(to);
  if (!options.replace && window.location.pathname === path) return;
  leaveBy(() => {
    if (options.replace) {
      window.history.replaceState({ ...currentState() } satisfies HistoryState, "", path);
    } else {
      const entry: HistoryState = { shelfmarkDepth: depth() + 1, shelfmarkFrom: window.location.pathname };
      window.history.pushState(entry, "", path);
      window.scrollTo(0, 0);
    }
    window.dispatchEvent(new Event(NAVIGATE_EVENT));
  });
}

export function replaceWithCanonical(to: Route): void {
  const { search, hash } = window.location;
  window.history.replaceState({ ...currentState() } satisfies HistoryState, "", `${pathFor(to)}${search}${hash}`);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}

export function goBack(to: Route = LIBRARY): void {
  const { shelfmarkFrom } = currentState();
  if (depth() > 0 && shelfmarkFrom === pathFor(to)) leaveBy(() => window.history.back());
  else navigate(to);
}

/** Called once, before the app is drawn, so that the entry the tab opened on has a depth too. */
export function startRouter(): void {
  readEntry(0);
}

const subscribers = new Set<() => void>();

function subscribe(onChange: () => void): () => void {
  if (subscribers.size === 0) {
    window.addEventListener("popstate", onPopState);
    window.addEventListener(NAVIGATE_EVENT, showEntry);
  }
  subscribers.add(onChange);
  return () => {
    subscribers.delete(onChange);
    if (subscribers.size > 0) return;
    window.removeEventListener("popstate", onPopState);
    window.removeEventListener(NAVIGATE_EVENT, showEntry);
  };
}

/** The browser makes an entry by itself for the tab's first page and for a place on a page. They get their depth here. */
function readEntry(shelfmarkDepth: number): void {
  if (currentState().shelfmarkDepth === undefined) {
    window.history.replaceState({ ...currentState(), shelfmarkDepth } satisfies HistoryState, "");
  }
  here = { depth: depth(), path: window.location.pathname, href: window.location.href };
}

function showEntry(): void {
  readEntry(window.location.href === here.href ? here.depth : here.depth + 1);
  for (const onChange of subscribers) onChange();
}

function onPopState(): void {
  const steps = depth() - here.depth;
  if (steps !== 0 && (undoing !== null || (ask !== null && window.location.pathname !== here.path))) return undo(steps);
  const undone = undoing;
  undoing = null;
  clearTimeout(undone?.again);
  showEntry();
  if (undone === null) return;
  const target = here.depth + undone.steps;
  leaveBy(() => window.history.go(target - depth()));
}

/**
 * Goes back to the held page's entry; `usePathname` keeps its path meanwhile. A quick second press crosses the first
 * step back: Chrome drops that step then, Firefox makes both. So the next one waits until no press has come for a while.
 */
function undo(steps: number): void {
  if (undoing === null) {
    undoing = { steps };
    window.history.go(-steps);
    return;
  }
  clearTimeout(undoing.again);
  undoing.again = setTimeout(() => window.history.go(here.depth - depth()), QUIET_MS);
}

function currentPathname(): string {
  return undoing === null ? window.location.pathname : here.path;
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, currentPathname);
}

export function useMatchedRoute(): Route | null {
  const pathname = usePathname();
  return useMemo(() => matchRoute(pathname), [pathname]);
}

export function useRoute(): Route {
  return useMatchedRoute() ?? LIBRARY;
}
