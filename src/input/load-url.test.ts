import { describe, expect, it, vi } from "vitest";
import { ImageLoadError, loadImage } from "./load-image";
import {
  fetchImageBlob,
  fileNameFromUrl,
  parseImageUrl,
  UrlLoadError,
} from "./load-url";

function codeOf(run: () => unknown): string | undefined {
  try {
    run();
  } catch (cause) {
    return cause instanceof UrlLoadError ? cause.code : "other";
  }
  return undefined;
}

async function rejection(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (cause) {
    return cause instanceof UrlLoadError
      ? cause
      : new Error("not a UrlLoadError");
  }
  throw new Error("It did not reject");
}

const url = new URL("https://img.example/a/cat.png");

function respond(body: BodyInit | null, init: ResponseInit = {}) {
  return vi.fn(async () => new Response(body, init)) as unknown as typeof fetch;
}

describe("parseImageUrl", () => {
  it("accepts https addresses and trims the input", () => {
    expect(parseImageUrl("  https://img.example/a.png?x=1 ").href).toBe(
      "https://img.example/a.png?x=1",
    );
  });

  it("rejects what is not an address", () => {
    expect(codeOf(() => parseImageUrl(""))).toBe("invalid");
    expect(codeOf(() => parseImageUrl("cat.png"))).toBe("invalid");
    expect(codeOf(() => parseImageUrl("https://"))).toBe("invalid");
  });

  it("rejects every scheme but https", () => {
    for (const input of [
      "http://img.example/a.png",
      "http://localhost/a.png",
      "data:image/png;base64,AAAA",
      "blob:https://img.example/1234",
      "file:///etc/passwd",
      "javascript:alert(1)",
      "ftp://img.example/a.png",
    ]) {
      expect(
        codeOf(() => parseImageUrl(input)),
        input,
      ).toBe("scheme");
    }
  });

  it("rejects an address that carries a user name or password", () => {
    expect(
      codeOf(() => parseImageUrl("https://user:pw@img.example/a.png")),
    ).toBe("invalid");
  });
});

describe("fileNameFromUrl", () => {
  it("takes the last path segment and ignores query and hash", () => {
    expect(fileNameFromUrl(new URL("https://x.test/a/cat.png?v=2#top"))).toBe(
      "cat.png",
    );
  });

  it("decodes percent escapes and tolerates malformed ones", () => {
    expect(fileNameFromUrl(new URL("https://x.test/my%20shot.png"))).toBe(
      "my shot.png",
    );
    expect(fileNameFromUrl(new URL("https://x.test/100%.png"))).toBe(
      "100%.png",
    );
  });

  it("falls back to image when the path has no name", () => {
    expect(fileNameFromUrl(new URL("https://x.test"))).toBe("image");
    expect(fileNameFromUrl(new URL("https://x.test/a/b/"))).toBe("b");
    expect(fileNameFromUrl(new URL("https://x.test/%20"))).toBe("image");
  });
});

describe("fetchImageBlob", () => {
  it("makes one credential-free, referrer-free CORS GET and returns the bytes and name", async () => {
    const request = respond(new Uint8Array([1, 2, 3]), {
      headers: { "content-type": "image/png" },
    });
    const { blob, name } = await fetchImageBlob(url, { fetch: request });
    expect(name).toBe("cat.png");
    expect(blob.type).toBe("image/png");
    expect(blob.size).toBe(3);
    expect(request).toHaveBeenCalledTimes(1);
    const [target, init] = vi.mocked(request).mock.calls[0] ?? [];
    expect(target).toBe(url);
    expect(init).toMatchObject({
      method: "GET",
      mode: "cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    expect(init?.body).toBeUndefined();
  });

  it("reports an HTTP error with its status", async () => {
    const error = await rejection(
      fetchImageBlob(url, { fetch: respond("nope", { status: 404 }) }),
    );
    expect(error).toMatchObject({ code: "http", status: 404 });
  });

  it("reports a network or CORS failure the same way", async () => {
    const blocked = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    expect(
      await rejection(fetchImageBlob(url, { fetch: blocked })),
    ).toMatchObject({ code: "network" });
  });

  it("refuses a body whose declared length is over the cap, without reading it", async () => {
    const response = new Response("x", {
      headers: { "content-length": "100" },
    });
    const read = vi.spyOn(response.body as ReadableStream, "getReader");
    const error = await rejection(
      fetchImageBlob(url, {
        fetch: vi.fn(async () => response) as unknown as typeof fetch,
        maxBytes: 10,
      }),
    );
    expect(error).toMatchObject({ code: "tooLarge" });
    expect(read).not.toHaveBeenCalled();
  });

  it("stops reading once the stream passes the cap, whatever the headers say", async () => {
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(new Uint8Array(4));
      },
    });
    const error = await rejection(
      fetchImageBlob(url, { fetch: respond(body), maxBytes: 10 }),
    );
    expect(error).toMatchObject({ code: "tooLarge" });
    expect(pulled).toBeLessThan(10);
  });

  it("accepts a body exactly at the cap", async () => {
    const { blob } = await fetchImageBlob(url, {
      fetch: respond(new Uint8Array(10)),
      maxBytes: 10,
    });
    expect(blob.size).toBe(10);
  });

  it("times out and aborts the request", async () => {
    vi.useFakeTimers();
    try {
      let seen: AbortSignal | undefined;
      const hanging = vi.fn(
        (_url: unknown, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            seen = init?.signal ?? undefined;
            seen?.addEventListener("abort", () =>
              reject(new DOMException("aborted", "AbortError")),
            );
          }),
      ) as unknown as typeof fetch;
      const result = rejection(
        fetchImageBlob(url, { fetch: hanging, timeoutMs: 1000 }),
      );
      await vi.advanceTimersByTimeAsync(1000);
      expect(await result).toMatchObject({ code: "timeout" });
      expect(seen?.aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("times out while the body is still streaming", async () => {
    vi.useFakeTimers();
    try {
      const stalled = vi.fn(async (_url: unknown, init?: RequestInit) => {
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            init?.signal?.addEventListener("abort", () =>
              controller.error(new DOMException("aborted", "AbortError")),
            );
          },
        });
        return new Response(body);
      }) as unknown as typeof fetch;
      const result = rejection(
        fetchImageBlob(url, { fetch: stalled, timeoutMs: 1000 }),
      );
      await vi.advanceTimersByTimeAsync(1000);
      expect(await result).toMatchObject({ code: "timeout" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("is cancelled by the caller's signal, and says so", async () => {
    const user = new AbortController();
    const hanging = vi.fn(
      (_url: unknown, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    ) as unknown as typeof fetch;
    const result = rejection(
      fetchImageBlob(url, { fetch: hanging, signal: user.signal }),
    );
    user.abort();
    expect(await result).toMatchObject({ code: "cancelled" });
  });

  it("does not start a request after the caller already cancelled", async () => {
    const user = new AbortController();
    user.abort();
    const request = vi.fn(async (_url: unknown, init?: RequestInit) => {
      if (init?.signal?.aborted)
        throw new DOMException("aborted", "AbortError");
      return new Response("x");
    }) as unknown as typeof fetch;
    expect(
      await rejection(
        fetchImageBlob(url, { fetch: request, signal: user.signal }),
      ),
    ).toMatchObject({ code: "cancelled" });
  });
});

describe("a response that is not an image", () => {
  it("is fetched, then refused by the same decode path as a file", async () => {
    const { blob, name } = await fetchImageBlob(url, {
      fetch: respond("<html></html>", {
        headers: { "content-type": "text/html" },
      }),
    });
    const decode = async () => {
      throw new Error("not an image");
    };
    await expect(
      loadImage(blob, name, { decode, max: 4096 }),
    ).rejects.toBeInstanceOf(ImageLoadError);
  });
});
