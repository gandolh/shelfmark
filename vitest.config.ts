import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["*/src/**/*.test.{ts,tsx}"],
    pool: "forks",
    // The tests that make pictures take longer than Vitest's 5 seconds on a busy machine.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
