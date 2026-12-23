import { useEffect, useLayoutEffect, useRef } from "react";

type CloseWatcherCtor = new () => EventTarget & { destroy: () => void };

// Android's Back, for something that is open. The browser sends the request to the newest watcher, so the
// topmost popup gets it. As in Base UI's drawer: Android only, and no history entries. `onRequest` returns
// false to stay open.
export function useCloseRequest(open: boolean, onRequest: () => boolean | void): void {
  const latest = useRef(onRequest);
  useLayoutEffect(() => {
    latest.current = onRequest;
  });
  useEffect(() => {
    const { CloseWatcher } = window as Window & { CloseWatcher?: CloseWatcherCtor };
    if (!open || !CloseWatcher || !/android/i.test(navigator.userAgent)) return;
    let watcher: InstanceType<CloseWatcherCtor>;
    const arm = () => {
      let refused = false;
      watcher = new CloseWatcher();
      watcher.addEventListener("cancel", (event) => {
        refused = latest.current() === false;
        if (refused) event.preventDefault();
      });
      // A request the browser won't let be refused ends the watcher anyway.
      watcher.addEventListener("close", () => {
        if (refused) arm();
      });
    };
    arm();
    return () => watcher.destroy();
  }, [open]);
}
