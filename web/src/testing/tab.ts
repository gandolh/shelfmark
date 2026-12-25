import { act } from "react";
import { createPage } from "./dom";

interface Entry {
  path: string;
  state: unknown;
}

/**
 * A browser's tab: its pages, and a window for the page that is shown. As in a browser, a step through the history is
 * made later (`settle`) and the page hears of it after the address has changed. Two presses in a row differ by browser:
 * Firefox makes every step that was asked for, Chrome drops the page's own step while a press waits.
 */
export function createTab(start: string, browser: "Chrome" | "Firefox" = "Chrome") {
  const entries: Entry[] = [{ path: start, state: null }];
  const waiting: number[] = [];
  let index = 0;
  let reloads = 0;
  const page = createPage();
  const events = new EventTarget();
  const location = { protocol: "about:", pathname: "", search: "", hash: "", href: "" };

  const entry = () => {
    const shown = entries[index];
    if (shown === undefined) throw new Error("The tab shows no page.");
    return shown;
  };
  const show = () => {
    const { path } = entry();
    const [pathname = "", hash = ""] = path.split("#");
    Object.assign(location, { pathname, hash: hash && `#${hash}`, href: path });
  };
  const step = (steps: number) => {
    if (entries[index + steps] === undefined) return;
    index += steps;
    show();
    events.dispatchEvent(new Event("popstate"));
  };
  const go = (steps: number) => {
    if (steps === 0) reloads += 1;
    else if (browser === "Firefox" || waiting.length === 0) waiting.push(steps);
  };
  show();

  const window = Object.assign(events, {
    document: page.document,
    location,
    HTMLIFrameElement: class {},
    matchMedia: () => Object.assign(new EventTarget(), { matches: true }),
    scrollTo: () => undefined,
    history: {
      get state() {
        return entry().state;
      },
      get length() {
        return entries.length;
      },
      pushState(state: unknown, _title: string, path: string) {
        entries.splice(index + 1, entries.length, { path, state });
        index += 1;
        show();
      },
      replaceState(state: unknown, _title: string, path = entry().path) {
        entries[index] = { path, state };
        show();
      },
      go,
      back: () => go(-1),
    },
  });

  return {
    window,
    page,
    at: () => index,
    path: () => location.pathname + location.hash,
    depth: () => (entry().state as { shelfmarkDepth?: number } | null)?.shelfmarkDepth,
    paths: () => entries.map((entry) => entry.path),
    reloads: () => reloads,
    /** The browser's own Back (-1) and Forward (1), or a page picked from the list behind them. */
    press: (...steps: number[]) => void waiting.push(...steps),
    /** A link to a place on the same page, which the browser follows by itself. */
    pressHash(hash: string) {
      const path = `${location.pathname}#${hash}`;
      if (path !== location.href) window.history.pushState(null, "", path);
      else window.history.replaceState(null, "", path);
      events.dispatchEvent(new Event("popstate"));
    },
    /** Every step that waits, and those they bring. */
    settle: () =>
      act(async () => {
        let made = 0;
        for (let steps = waiting.shift(); steps !== undefined; steps = waiting.shift()) {
          if ((made += 1) > 50) throw new Error("The tab goes to and fro and never comes to rest.");
          step(steps);
          await Promise.resolve();
        }
      }),
  };
}
