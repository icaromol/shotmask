import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OcrProgress } from "./types";

vi.mock("virtual:ocr-assets", () => ({ ocrBase: "/ocr" }));

interface Job {
  resolve: (value: unknown) => void;
}

const jobs: Job[] = [];
let logger: (message: { status: string; progress: number }) => void;
const terminate = vi.fn(async () => {});
const createWorker = vi.fn(async (_langs: string, _oem: number, options) => {
  logger = options.logger;
  return {
    reinitialize: vi.fn(async () => {}),
    terminate,
    // Like Tesseract.js, a recognize that never gets an answer just stays pending.
    recognize: () =>
      new Promise((resolve) => {
        jobs.push({ resolve });
      }),
  };
});

vi.mock("tesseract.js", () => ({ createWorker, OEM: { LSTM_ONLY: 1 } }));

const image = new Blob(["x"]);
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  jobs.length = 0;
  createWorker.mockClear();
  terminate.mockClear();
  vi.resetModules();
});

describe("recognizeImage", () => {
  it("keeps progress flowing to a queued call when the call ahead is aborted", async () => {
    const { recognizeImage } = await import("./engine");
    const controller = new AbortController();
    const a = recognizeImage(image, ["eng"], controller.signal, undefined);
    const aSettled = a.catch(() => {});
    await flush();
    expect(jobs).toHaveLength(1);

    const events: OcrProgress[] = [];
    const b = recognizeImage(image, ["eng"], undefined, (p) => events.push(p));
    void b.catch(() => {});

    controller.abort();
    await aSettled;
    await flush();
    logger({ status: "recognizing text", progress: 0.5 });

    expect(events).toEqual([{ phase: "recognizing", progress: 0.5 }]);
    expect(terminate).toHaveBeenCalledOnce();
  });

  it("does not start a load for a call aborted while it waited", async () => {
    const { recognizeImage } = await import("./engine");
    const first = new AbortController();
    const a = recognizeImage(image, ["eng"], first.signal, undefined);
    void a.catch(() => {});
    await flush();

    const second = new AbortController();
    const b = recognizeImage(image, ["eng"], second.signal, undefined);
    second.abort();
    await expect(b).rejects.toMatchObject({ name: "AbortError" });
    first.abort();
    await flush();
    expect(createWorker).toHaveBeenCalledTimes(1);
  });
});
