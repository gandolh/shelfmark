import { useSyncExternalStore } from "react";

export interface DialogSwitch {
  show(): void;
  set(next: boolean): void;
  useOpen(): boolean;
  takeReturnFocus(): HTMLElement | null;
}

export function dialogSwitch(): DialogSwitch {
  let open = false;
  let returnFocus: HTMLElement | null = null;
  const listeners = new Set<() => void>();

  function set(next: boolean): void {
    if (next === open) return;
    open = next;
    for (const listener of listeners) listener();
  }

  function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  return {
    show() {
      if (open) return;
      returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      set(true);
    },
    set,
    useOpen: () =>
      useSyncExternalStore(
        subscribe,
        () => open,
        () => false,
      ),
    takeReturnFocus() {
      const target = returnFocus;
      returnFocus = null;
      return target;
    },
  };
}
