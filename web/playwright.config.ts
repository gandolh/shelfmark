import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  workers: 2,
  reporter: "list",
  use: {
    baseURL: process.env.E2E_URL ?? "http://localhost:5176/shelfmark/",
    browserName: "chromium",
    serviceWorkers: "block",
  },
});
