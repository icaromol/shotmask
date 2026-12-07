import { readFileSync } from "node:fs";
import {
  type BrowserContext,
  expect,
  type Page,
  type Request,
  test,
} from "@playwright/test";
import {
  canvasLabel,
  drawRegion,
  dropPng,
  loadViaPicker,
  pastePng,
  png,
} from "./support";

interface Seen {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: Buffer | null;
}

// Distinctive, so a hit in a URL or header can only come from the file name.
const NAME = "secret-invoice";
const names = [`${NAME}.png`, `${NAME}-redacted.png`];

// Windows taken across the fixture's pixel data, so a partial or re-chunked
// upload still matches. Offsets are multiples of 3 so the base64 forms line up.
const WINDOW = 48;

function fingerprints(source: Buffer) {
  // Spread over the file, but never past its end, where a window would be empty.
  const offsets = [0.1, 0.35, 0.6, 0.85].map(
    (share) => Math.floor((source.length * share) / 3) * 3,
  );
  return offsets
    .map((offset) => source.subarray(offset, offset + WINDOW))
    .filter((raw) => raw.length === WINDOW)
    .map((raw) => ({
      raw,
      base64: raw.toString("base64"),
      hex: raw.toString("hex"),
    }));
}

const original = fingerprints(png);

function findLeak(seen: Seen, marks = original): string | null {
  const url = decodeURIComponent(seen.url);
  const headers = Object.entries(seen.headers)
    .map(([key, value]) => `${key}: ${value}`)
    .join("\n");
  const body = seen.body;
  const text = body?.toString("latin1") ?? "";
  for (const name of names) {
    if (url.includes(name) || headers.includes(name)) return "file name";
  }
  for (const { raw, base64, hex } of marks) {
    if (url.includes(base64)) return "base64 in the URL";
    if (url.includes(hex)) return "hex in the URL";
    if (headers.includes(base64) || headers.includes(hex)) return "headers";
    if (body?.includes(raw)) return "raw bytes in the body";
    if (text.includes(base64)) return "base64 in the body";
    if (text.includes(hex)) return "hex in the body";
  }
  return null;
}

function record(context: BrowserContext, page: Page) {
  const seen: Seen[] = [];
  const pending: Promise<void>[] = [];
  // The context sees every request: page, dedicated workers and service workers.
  context.on("request", (request: Request) => {
    pending.push(
      request.allHeaders().then((headers) => {
        seen.push({
          method: request.method(),
          url: request.url(),
          headers,
          body: request.postDataBuffer(),
        });
      }),
    );
  });
  const sockets: string[] = [];
  page.on("websocket", (socket) => sockets.push(socket.url()));
  return {
    sockets,
    async settled() {
      await Promise.all(pending);
      return seen;
    },
  };
}

type Log = ReturnType<typeof record>;

async function expectNothingLeft(
  log: Log,
  origin: string,
  extra: Buffer[] = [],
) {
  const seen = await log.settled();
  expect(seen.length).toBeGreaterThan(0);
  const marks = [...original, ...extra.flatMap((bytes) => fingerprints(bytes))];
  for (const request of seen) {
    const where = `${request.method} ${request.url}`;
    expect(request.url.startsWith(`${origin}/`), where).toBe(true);
    expect(["GET", "HEAD"], where).toContain(request.method);
    expect(request.body, where).toBeNull();
    expect(findLeak(request, marks), where).toBeNull();
  }
  expect(log.sockets).toEqual([]);
}

async function exportMarked(page: Page, extra: Buffer[], fileName: string) {
  await expect(page.getByLabel(canvasLabel.en)).toBeVisible();
  await drawRegion(page);
  await page.getByLabel("I reviewed every marked region").check();
  const started = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download image" }).click();
  const download = await started;
  expect(download.suggestedFilename()).toBe(fileName);
  const path = await download.path();
  if (!path) throw new Error("The download has no file path");
  extra.push(readFileSync(path));
}

const paths = {
  file: (page: Page) => loadViaPicker(page, `${NAME}.png`),
  drop: (page: Page) => dropPng(page, `${NAME}.png`),
  paste: (page: Page) => pastePng(page, `${NAME}.png`),
};

for (const [name, load] of Object.entries(paths)) {
  test(`${name}: nothing carrying the image leaves the browser, through export`, async ({
    page,
    context,
  }) => {
    const log = record(context, page);
    await page.goto("/");
    const origin = new URL(page.url()).origin;
    await load(page);

    const exported: Buffer[] = [];
    await exportMarked(page, exported, `${NAME}-redacted.png`);
    // Quiet period for late fetches and timers, then leave the page so pagehide beacons fire.
    await page.waitForTimeout(1000);
    await page.goto("about:blank");

    expect(context.serviceWorkers()).toEqual([]);
    await expectNothingLeft(log, origin, exported);
  });
}

const sample = original[0];
if (!sample) throw new Error("The fixture is too small to fingerprint");

// Each request leaks one way; the check has to name that way, or it proves nothing.
const controls: Record<
  string,
  { reason: string; send: (base: { base64: string; hex: string }) => string }
> = {
  "the input file name in the query": {
    reason: "file name",
    send: () => `fetch("/?name=${NAME}.png")`,
  },
  "the export file name in a header": {
    reason: "file name",
    send: () => `fetch("/", { headers: { "x-file": "${NAME}-redacted.png" } })`,
  },
  "base64 of the image in the query": {
    reason: "base64 in the URL",
    send: ({ base64 }) => `fetch("/?d=${encodeURIComponent(base64)}")`,
  },
  "hex of the image in the query": {
    reason: "hex in the URL",
    send: ({ hex }) => `fetch("/?d=${hex}")`,
  },
  "raw image bytes in a POST body": {
    reason: "raw bytes in the body",
    send: ({ base64 }) =>
      `fetch("/upload", { method: "POST", body: Uint8Array.from(atob("${base64}"), (c) => c.charCodeAt(0)) })`,
  },
  "base64 of the image in a POST body": {
    reason: "base64 in the body",
    send: ({ base64 }) =>
      `fetch("/upload", { method: "POST", body: "${base64}" })`,
  },
  "hex of the image in a POST body": {
    reason: "hex in the body",
    send: ({ hex }) => `fetch("/upload", { method: "POST", body: "${hex}" })`,
  },
};

for (const [label, control] of Object.entries(controls)) {
  test(`the check catches ${label}`, async ({ page, context }) => {
    const log = record(context, page);
    await page.goto("/");
    await loadViaPicker(page, `${NAME}.png`);
    const origin = new URL(page.url()).origin;

    const code = control.send({
      base64: sample.base64,
      hex: sample.hex,
    });
    await page.evaluate(`${code}.catch(() => {})`);

    await expect
      .poll(async () =>
        (await log.settled()).map((request) => findLeak(request)),
      )
      .toContain(control.reason);
    await expect(expectNothingLeft(log, origin)).rejects.toThrow();
  });
}
