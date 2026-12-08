import { type LoadedImage, type LoadOptions, loadImage } from "./load-image";

export const URL_TIMEOUT_MS = 20_000;
export const URL_MAX_MB = 50;
export const URL_MAX_BYTES = URL_MAX_MB * 1024 * 1024;

export type UrlErrorCode =
  | "invalid"
  | "scheme"
  | "http"
  | "tooLarge"
  | "timeout"
  | "cancelled"
  | "network";

export class UrlLoadError extends Error {
  constructor(
    readonly code: UrlErrorCode,
    readonly status?: number,
  ) {
    super(`The image address could not be loaded: ${code}`);
    this.name = "UrlLoadError";
  }
}

export interface FetchOptions {
  fetch?: typeof fetch;
  signal?: AbortSignal;
  timeoutMs?: number;
  maxBytes?: number;
}

// Only https: a plain http address would go out in the clear and the CSP blocks it anyway.
export function parseImageUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new UrlLoadError("invalid");
  }
  if (url.protocol !== "https:") throw new UrlLoadError("scheme");
  if (url.username || url.password) throw new UrlLoadError("invalid");
  return url;
}

export function fileNameFromUrl(url: URL): string {
  const last = url.pathname.split("/").filter(Boolean).at(-1) ?? "";
  try {
    return decodeURIComponent(last).trim() || "image";
  } catch {
    return last.trim() || "image";
  }
}

async function readCapped(response: Response, maxBytes: number): Promise<Blob> {
  const declared = Number(response.headers.get("content-length"));
  if (declared > maxBytes) throw new UrlLoadError("tooLarge");
  if (!response.body) throw new UrlLoadError("network");
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new UrlLoadError("tooLarge");
    }
    chunks.push(value as Uint8Array<ArrayBuffer>);
  }
  return new Blob(chunks, {
    type: response.headers.get("content-type") ?? "",
  });
}

// A direct request from the browser: no cookies, no referrer, and only to servers that allow it
// with CORS. A CORS refusal and a network failure look the same to the page, so both are "network".
export async function fetchImageBlob(
  url: URL,
  {
    fetch: request = fetch,
    signal,
    timeoutMs = URL_TIMEOUT_MS,
    maxBytes = URL_MAX_BYTES,
  }: FetchOptions = {},
): Promise<{ blob: Blob; name: string }> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener("abort", cancel);
  try {
    const response = await request(url, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "follow",
      signal: controller.signal,
    });
    // A redirect is followed by the browser; refuse one that ends anywhere but https.
    if (response.url && new URL(response.url).protocol !== "https:") {
      throw new UrlLoadError("scheme");
    }
    if (!response.ok) throw new UrlLoadError("http", response.status);
    const blob = await readCapped(response, maxBytes);
    return { blob, name: fileNameFromUrl(url) };
  } catch (cause) {
    if (cause instanceof UrlLoadError) throw cause;
    if (timedOut) throw new UrlLoadError("timeout");
    if (controller.signal.aborted) throw new UrlLoadError("cancelled");
    throw new UrlLoadError("network");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}

// Fetch and decode. The decode cannot be interrupted, so when the signal fires meanwhile
// (cancelled, replaced by another load, form gone) the bitmap is closed and null is returned.
export async function loadFromUrl(
  input: string,
  signal: AbortSignal,
  options: FetchOptions & LoadOptions = {},
): Promise<LoadedImage | null> {
  const { blob, name } = await fetchImageBlob(parseImageUrl(input), {
    ...options,
    signal,
  });
  const image = await loadImage(blob, name, options);
  if (signal.aborted) {
    image.bitmap.close();
    return null;
  }
  return image;
}
