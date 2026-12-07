import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://localhost:4173" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // The e2e build is the production build plus the OCR harness page (see vite.config.ts).
    command: "pnpm build:e2e && pnpm preview:e2e",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
  },
});
