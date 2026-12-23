/**
 * The browser's CloseWatcher, as much of it as a page can see. A Back goes to the newest watcher. Chrome lets the page
 * refuse it only after a press since the last time: `insist()` is the Back that can't be refused.
 */
export function createCloseWatchers() {
  const open: FakeWatcher[] = [];
  let made = 0;

  class FakeWatcher extends EventTarget {
    constructor() {
      super();
      made += 1;
      open.push(this);
    }
    destroy(): void {
      const at = open.indexOf(this);
      if (at >= 0) open.splice(at, 1);
    }
  }

  function request(cancelable: boolean): "page left" | "taken" {
    const watcher = open.at(-1);
    if (watcher === undefined) return "page left";
    const cancel = new Event("cancel", { cancelable });
    watcher.dispatchEvent(cancel);
    if (!cancel.defaultPrevented) {
      watcher.destroy();
      watcher.dispatchEvent(new Event("close"));
    }
    return "taken";
  }

  return {
    CloseWatcher: FakeWatcher,
    made: () => made,
    back: () => request(true),
    insist: () => request(false),
  };
}

export const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/141.0 Mobile Safari/537.36";
export const COMPUTER = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/141.0 Safari/537.36";
