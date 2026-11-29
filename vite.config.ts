import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vitest/config";
import { pageHeaders } from "./security-headers.ts";

export default defineConfig({
  plugins: [vue()],
  // Playwright runs against `vite preview`, so e2e tests run under the real CSP.
  preview: { headers: { ...pageHeaders } },
  test: {
    include: ["src/**/*.test.ts", "*.test.ts"],
  },
});
