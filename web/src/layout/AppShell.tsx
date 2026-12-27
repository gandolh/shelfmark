import { lazy, Suspense, useEffect, useRef, type ComponentType, type MouseEvent } from "react";
import { LibraryPage } from "../library/LibraryPage";
import {
  LIBRARY,
  WISHLIST,
  navigate,
  pathFor,
  placeOf,
  replaceWithCanonical,
  usePathname,
  useRoute,
  type RouteName,
  type RouteParams,
} from "../router";
import { TabBar } from "./TabBar";
import { TopBar } from "./TopBar";
import { useIsDesktop } from "./viewport";

type PageComponent<N extends RouteName> = ComponentType<{ params: RouteParams<N> }>;

const lazyPage = <P,>(load: () => Promise<ComponentType<P>>) => lazy(async () => ({ default: await load() }));

const AddBookPage = lazyPage(() => import("../add/AddBookPage").then((m) => m.AddBookPage));
const AddPage = () => <AddBookPage />;
const AddWishlistPage = () => <AddBookPage target="wishlist" />;

const PAGES: { [N in RouteName]: PageComponent<N> | null } = {
  library: LibraryPage,
  add: AddPage,
  wishlist: lazyPage(() => import("../wishlist/WishlistPage").then((m) => m.WishlistPage)),
  addWishlist: AddWishlistPage,
  book: lazyPage(() => import("../book/BookPage").then((m) => m.BookPage)),
  import: lazyPage(() => import("../import/ImportPage").then((m) => m.ImportPage)),
  stats: lazyPage(() => import("../stats/StatsPage").then((m) => m.StatsPage)),
  login: null,
  devScanner: import.meta.env.DEV ? lazy(() => import("../scanner/ScannerDemo")) : null,
};

export function AppShell() {
  const route = useRoute();
  const pathname = usePathname();
  const desktop = useIsDesktop();
  const main = useRef<HTMLElement>(null);

  // The browser's own jump would add an entry to the history, and the next Back would only take that one away.
  const skipToContent = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    main.current?.focus();
    main.current?.scrollIntoView();
  };

  useEffect(() => {
    if (route.name === "login") navigate(LIBRARY, { replace: true });
    else if (route.name === "library" && new URLSearchParams(window.location.search).get("collection") === "wishlist") {
      navigate(WISHLIST, { replace: true });
    } else if (pathname !== pathFor(route)) replaceWithCanonical(route);
  }, [pathname, route]);

  const place = placeOf(route);
  const exact = route.name === place;
  const Page = PAGES[route.name] as PageComponent<RouteName> | null;

  return (
    <div className="flex flex-[1_0_auto] flex-col max-md:pt-[env(safe-area-inset-top)] max-md:leading-phone max-md:[[data-offline-notice]~&]:pt-0">
      <a
        className="fixed top-3 left-3 z-[calc(var(--z-index-float)+1)] -translate-y-[calc(100%+24px)] rounded-control bg-surface px-3.5 py-2.5 font-semibold no-underline focus-visible:translate-y-0 focus-visible:shadow-float"
        href="#main"
        onClick={skipToContent}
      >
        Skip to content
      </a>
      {desktop && <TopBar current={place} exact={exact} />}
      <main ref={main} id="main" className="flex flex-[1_0_auto] flex-col focus:outline-none" tabIndex={-1}>
        <Suspense fallback={null}>{Page && <Page key={pathFor(route)} params={route.params} />}</Suspense>
      </main>
      {!desktop && <TabBar current={place} exact={exact} />}
    </div>
  );
}
