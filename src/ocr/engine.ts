import { ocrBase } from "virtual:ocr-assets";
import { createWorker, OEM, type Worker } from "tesseract.js";
import { normalizeBlocks } from "./normalize";
import type { OcrLanguage, OcrProgress, OcrResult } from "./types";

// Loaded on demand by recognize(): this chunk holds the Tesseract.js client, and the worker,
// wasm core and language data are fetched only when a worker is first created.
interface Loaded {
  worker: Worker;
  languages: string;
}

const LOADING_STAGES = [
  "loading tesseract core",
  "initializing tesseract",
  "loading language traineddata",
  "initializing api",
];

let loaded: Promise<Loaded> | null = null;
let report: ((progress: OcrProgress) => void) | undefined;
let queue: Promise<unknown> = Promise.resolve();

function onLog({ status, progress }: { status: string; progress: number }) {
  const stage = LOADING_STAGES.indexOf(status);
  if (stage >= 0) {
    report?.({
      phase: "loading",
      progress: (stage + progress) / LOADING_STAGES.length,
    });
  } else if (status === "recognizing text") {
    report?.({ phase: "recognizing", progress });
  }
}

async function start(languages: string): Promise<Loaded> {
  // Tesseract.js never settles when the language data fails to load, but reports it here.
  let fail: (error: Error) => void = () => {};
  const failed = new Promise<never>((_, reject) => {
    fail = reject;
  });
  const options = {
    workerPath: `${ocrBase}/worker.min.js`,
    corePath: ocrBase,
    langPath: ocrBase,
    // A blob: worker would need blob: in worker-src, and its imports would not be same-origin.
    workerBlobURL: false,
    cacheMethod: "none",
    logger: onLog,
    errorHandler: (error: unknown) => fail(new Error(String(error))),
  };
  const worker = await Promise.race([
    createWorker(languages, OEM.LSTM_ONLY, options),
    failed,
  ]);
  return { worker, languages };
}

async function dispose(): Promise<void> {
  const current = loaded;
  loaded = null;
  await (await current?.catch(() => null))?.worker.terminate();
}

async function work(image: Blob, languages: string): Promise<OcrResult> {
  loaded ??= start(languages);
  const entry = await loaded.catch((error) => {
    loaded = null;
    throw error;
  });
  if (entry.languages !== languages) {
    await entry.worker.reinitialize(languages);
    entry.languages = languages;
  }
  const { data } = await entry.worker.recognize(image, {}, { blocks: true });
  return normalizeBlocks(data.blocks ?? []);
}

async function run(
  image: Blob,
  languages: OcrLanguage[],
  signal: AbortSignal | undefined,
  onProgress: ((progress: OcrProgress) => void) | undefined,
): Promise<OcrResult> {
  signal?.throwIfAborted();
  report = onProgress;
  let onAbort = () => {};
  // Terminating a Tesseract.js worker leaves its pending jobs unsettled, so abort has to
  // settle the call itself.
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => {
      void dispose();
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
  try {
    return await Promise.race([work(image, languages.join("+")), aborted]);
  } finally {
    signal?.removeEventListener("abort", onAbort);
    report = undefined;
  }
}

// One image at a time: the worker is shared and so is the progress callback.
export function recognizeImage(
  image: Blob,
  languages: OcrLanguage[],
  signal: AbortSignal | undefined,
  onProgress: ((progress: OcrProgress) => void) | undefined,
): Promise<OcrResult> {
  const result = queue.then(() => run(image, languages, signal, onProgress));
  queue = result.catch(() => {});
  return result;
}
