import { defineConfig, devices } from "@playwright/test";

// `pnpm measure:ocr`: runs the real OCR over the generated corpus. Slow, so it has its own
// config and is not part of `pnpm test:e2e`.
export default defineConfig({
  testDir: "./corpus",
  testMatch: "measure.spec.ts",
  reporter: "list",
  timeout: 0,
  use: { baseURL: "http://localhost:4173" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm build:e2e && pnpm preview:e2e",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
  },
});
