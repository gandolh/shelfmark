import { useEffect, useLayoutEffect, useRef } from "react";

const KEY = "shelfmarkLibraryScroll";

function savedScroll(): number | null {
  try {
    const state = window.history.state as Record<string, unknown> | null;
    const y = state?.[KEY];
    return typeof y === "number" && y > 0 ? y : null;
  } catch {
    return null;
  }
}

export function rememberScroll(): void {
  try {
    const state = (window.history.state as Record<string, unknown> | null) ?? {};
    const y = Math.round(window.scrollY);
    if (state[KEY] === y) return;
    window.history.replaceState({ ...state, [KEY]: y }, "");
  } catch {
    // Safari caps replaceState calls; losing a scroll position costs nothing.
  }
}

export function useScrollMemory(ready: boolean): void {
  const restored = useRef(false);

  useLayoutEffect(() => {
    if (!ready || restored.current) return;
    restored.current = true;
    const y = savedScroll();
    if (y !== null) window.scrollTo(0, y);
  }, [ready]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(rememberScroll, 200);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
}
