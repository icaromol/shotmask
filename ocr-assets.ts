import { createHash } from "node:crypto";
import { createReadStream, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

// Serves the OCR worker, the wasm core and the language data from the app's own origin.
// Build: copied into dist/assets/ocr/<content hash>/, so the URL changes with the content and
// the files can be cached as immutable. Dev: served from /ocr/.
const require = createRequire(import.meta.url);
const tesseract = dirname(require.resolve("tesseract.js/package.json"));
const core = dirname(require.resolve("tesseract.js-core/package.json"));
const models = fileURLToPath(new URL("./src/ocr/models", import.meta.url));

// The core variants are the LSTM-only builds; Tesseract.js picks one by CPU features.
const files: Record<string, string> = {
  "worker.min.js": join(tesseract, "dist/worker.min.js"),
  "tesseract-core-lstm.wasm.js": join(core, "tesseract-core-lstm.wasm.js"),
  "tesseract-core-simd-lstm.wasm.js": join(
    core,
    "tesseract-core-simd-lstm.wasm.js",
  ),
  "tesseract-core-relaxedsimd-lstm.wasm.js": join(
    core,
    "tesseract-core-relaxedsimd-lstm.wasm.js",
  ),
  "eng.traineddata.gz": join(models, "eng.traineddata.gz"),
  "por.traineddata.gz": join(models, "por.traineddata.gz"),
  "LICENSE.tesseract.js.txt": join(tesseract, "LICENSE.md"),
  "LICENSE.tesseract.js-core.txt": join(core, "LICENSE"),
  "NOTICE.models.txt": join(models, "NOTICE.txt"),
};

const MODULE_ID = "virtual:ocr-assets";
const RESOLVED_ID = `\0${MODULE_ID}`;
const DEV_BASE = "/ocr";

function contentHash(): string {
  const hash = createHash("sha256");
  for (const [name, path] of Object.entries(files)) {
    hash.update(name).update(readFileSync(path));
  }
  return hash.digest("hex").slice(0, 10);
}

export function ocrAssets(): Plugin {
  let base = DEV_BASE;
  let hash = "";
  return {
    name: "shotmask-ocr-assets",
    configResolved(config) {
      if (config.command !== "build") return;
      hash = contentHash();
      base = `${config.base.replace(/\/$/, "")}/assets/ocr/${hash}`;
    },
    resolveId(id) {
      return id === MODULE_ID ? RESOLVED_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      return `export const ocrBase = ${JSON.stringify(base)};`;
    },
    generateBundle() {
      for (const [name, path] of Object.entries(files)) {
        this.emitFile({
          type: "asset",
          fileName: `assets/ocr/${hash}/${name}`,
          source: readFileSync(path),
        });
      }
    },
    configureServer(server) {
      server.middlewares.use(DEV_BASE, (request, response, next) => {
        // Names are plain ASCII, so the path is matched as is, without decoding.
        const name =
          (request.url ?? "").split("?")[0]?.replace(/^\//, "") ?? "";
        const path = Object.hasOwn(files, name) ? files[name] : undefined;
        if (!path) return next();
        response.setHeader(
          "Content-Type",
          name.endsWith(".gz") ? "application/gzip" : "text/javascript",
        );
        createReadStream(path).pipe(response);
      });
    },
  };
}
