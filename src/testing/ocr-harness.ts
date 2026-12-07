import type { OcrResult } from "../ocr/types";

// Test-only page, built by `vite build --mode e2e` and absent from the production build.
// It lets Playwright run the real OCR worker under the real CSP without any UI for it.
declare global {
  interface Window {
    runOcr: (pngBase64: string) => Promise<OcrResult>;
    // Aborts after `afterMs` and returns the name of the error the call rejected with.
    runOcrAborted: (pngBase64: string, afterMs: number) => Promise<string>;
  }
}

async function decode(pngBase64: string): Promise<ImageBitmap> {
  const bytes = Uint8Array.from(atob(pngBase64), (c) => c.charCodeAt(0));
  return createImageBitmap(new Blob([bytes], { type: "image/png" }));
}

window.runOcr = async (pngBase64) => {
  const { recognize } = await import("../ocr/recognize");
  return recognize(await decode(pngBase64));
};

window.runOcrAborted = async (pngBase64, afterMs) => {
  const { recognize } = await import("../ocr/recognize");
  const controller = new AbortController();
  setTimeout(() => controller.abort(), afterMs);
  try {
    await recognize(await decode(pngBase64), { signal: controller.signal });
    return "resolved";
  } catch (error) {
    return error instanceof Error ? error.name : String(error);
  }
};
