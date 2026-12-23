/** When a lookup has taken long enough to say what else is known. */
export const SLOW_AFTER_MS = 3500;

/** Tells `tell` what `read` gives once the time has gone. The returned stop drops both: the lookup has ended. */
export function whenSlow<T>(read: () => Promise<T>, tell: (value: T) => void): () => void {
  let stopped = false;
  const timer = setTimeout(() => {
    void read().then((value) => {
      if (!stopped) tell(value);
    });
  }, SLOW_AFTER_MS);
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
