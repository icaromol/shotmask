import { fileURLToPath } from "node:url";
import VueI18nPlugin from "@intlify/unplugin-vue-i18n/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vitest/config";
import { pageHeaders } from "./security-headers.ts";

export default defineConfig({
  plugins: [
    vue(),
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
  // Playwright runs against `vite preview`, so e2e tests run under the real CSP.
  preview: { headers: { ...pageHeaders } },
  test: {
    include: ["src/**/*.test.ts", "*.test.ts"],
  },
});
