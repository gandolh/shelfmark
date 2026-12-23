import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { whenSlow } from "./slow";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("whenSlow", () => {
  it("tells what the copy says once 3.5 seconds have gone", async () => {
    const tell = vi.fn();
    whenSlow(() => Promise.resolve("the copy"), tell);
    await vi.advanceTimersByTimeAsync(3499);
    expect(tell).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(tell.mock.calls).toEqual([["the copy"]]);
  });

  it("says nothing of a lookup that ended first, nor reads the copy for it", async () => {
    const read = vi.fn(() => Promise.resolve("the copy"));
    const tell = vi.fn();
    const stop = whenSlow(read, tell);
    await vi.advanceTimersByTimeAsync(1000);
    stop();
    await vi.advanceTimersByTimeAsync(10_000);
    expect([read.mock.calls.length, tell.mock.calls.length]).toEqual([0, 0]);
  });

  it("drops a copy that is read only after the lookup ended", async () => {
    let arrives = (_copy: string): void => undefined;
    const tell = vi.fn();
    const stop = whenSlow(() => new Promise<string>((resolve) => (arrives = resolve)), tell);
    await vi.advanceTimersByTimeAsync(3500);
    stop();
    arrives("the copy");
    await vi.advanceTimersByTimeAsync(0);
    expect(tell).not.toHaveBeenCalled();
  });
});
