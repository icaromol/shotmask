import { fileURLToPath } from "node:url";
import VueI18nPlugin from "@intlify/unplugin-vue-i18n/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vitest/config";
import { ocrAssets } from "./ocr-assets.ts";
import { pageHeaders } from "./security-headers.ts";

export default defineConfig(({ mode }) => ({
  plugins: [
    vue(),
    ocrAssets(),
    // Compiles the message files at build time, so the bundle ships vue-i18n's runtime
    // without its message compiler. Also sets the __VUE_I18N_*__ feature flags.
    VueI18nPlugin({
      include: [
        fileURLToPath(new URL("./src/i18n/messages/**", import.meta.url)),
      ],
      runtimeOnly: true,
      dropMessageCompiler: true,
      compositionOnly: true,
      fullInstall: false,
    }),
  ],
  build: {
    rolldownOptions: {
      // `vite build --mode e2e` adds a page that drives the OCR module; production has none.
      input:
        mode === "e2e"
          ? { index: "index.html", ocrHarness: "src/testing/ocr-harness.html" }
          : undefined,
      output: {
        // The on-demand OCR code gets its own folder, so the `dist/assets/*.js` budget
        // (initial JS) never counts it.
        chunkFileNames: (chunk) =>
          chunk.moduleIds.some(
            (id) =>
              id.includes("tesseract.js") || id.includes("/src/ocr/engine"),
          )
            ? "assets/ocr/[name]-[hash].js"
            : "assets/[name]-[hash].js",
      },
    },
  },
  // Playwright runs against `vite preview`, so e2e tests run under the real CSP.
  preview: { headers: { ...pageHeaders } },
  test: {
    include: ["src/**/*.test.ts", "*.test.ts"],
  },
}));
