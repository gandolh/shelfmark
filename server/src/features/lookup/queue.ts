export interface Clock {
  now(): number;
  sleep(ms: number, signal?: AbortSignal): Promise<void>;
}

export const realClock: Clock = {
  now: () => performance.now(),
  sleep: (ms, signal) =>
    new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(signal.reason as Error);
        return;
      }
      const onAbort = () => {
        clearTimeout(timer);
        reject(signal?.reason as Error);
      };
      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      signal?.addEventListener("abort", onAbort, { once: true });
    }),
};

export const OPEN_LIBRARY_SPACING_MS = 400;
export const GOOGLE_BOOKS_SPACING_MS = 200;

export interface Spacing {
  ms(): number;
  from: "start" | "end";
}

export const LIBRARY_SPACING: Spacing = { ms: () => 5000 + Math.random() * 5000, from: "end" };

export interface Queue {
  run<T>(task: () => Promise<T>): Promise<T>;
}

export function createQueue(spacing: number | Spacing, clock: Clock = realClock, signal?: AbortSignal): Queue {
  const { ms, from } = typeof spacing === "number" ? { ms: () => spacing, from: "start" } : spacing;
  let tail: Promise<unknown> = Promise.resolve();
  let last = Number.NEGATIVE_INFINITY;
  let gap = 0;

  return {
    run<T>(task: () => Promise<T>): Promise<T> {
      const turn = tail.then(async () => {
        signal?.throwIfAborted();
        for (let wait = last + gap - clock.now(); wait > 0; wait = last + gap - clock.now()) {
          await clock.sleep(wait, signal);
        }
        if (from === "start") last = clock.now();
        try {
          return await task();
        } finally {
          if (from === "end") last = clock.now();
          gap = ms();
        }
      });
      tail = turn.catch(() => undefined);
      return turn;
    },
  };
}
