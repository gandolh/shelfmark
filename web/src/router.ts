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

export function navigate(to: Route, options: { replace?: boolean } = {}): void {
  const path = pathFor(to);
  if (options.replace) {
    window.history.replaceState({ ...currentState() } satisfies HistoryState, "", path);
  } else {
    if (window.location.pathname === path) return;
    const entry: HistoryState = { shelfmarkDepth: depth() + 1, shelfmarkFrom: window.location.pathname };
    window.history.pushState(entry, "", path);
    window.scrollTo(0, 0);
  }
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}

export function replaceWithCanonical(to: Route): void {
  const { search, hash } = window.location;
  window.history.replaceState({ ...currentState() } satisfies HistoryState, "", `${pathFor(to)}${search}${hash}`);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}

export function goBack(to: Route = LIBRARY): void {
  const { shelfmarkFrom } = currentState();
  if (depth() > 0 && shelfmarkFrom === pathFor(to)) window.history.back();
  else navigate(to);
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  window.addEventListener(NAVIGATE_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(NAVIGATE_EVENT, onChange);
  };
}

function currentPathname(): string {
  return window.location.pathname;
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
