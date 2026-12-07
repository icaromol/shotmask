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
  body: Buffer | null;
}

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

function carriesImage(seen: Seen, marks = original): boolean {
  const url = decodeURIComponent(seen.url);
  const body = seen.body;
  const text = body?.toString("latin1") ?? "";
  return marks.some(
    ({ raw, base64, hex }) =>
      url.includes(base64) ||
      url.includes(hex) ||
      (body !== null &&
        (body.includes(raw) || text.includes(base64) || text.includes(hex))),
  );
}

function record(context: BrowserContext, page: Page) {
  const seen: Seen[] = [];
  const onRequest = (request: Request) => {
    seen.push({
      method: request.method(),
      url: request.url(),
      body: request.postDataBuffer(),
    });
  };
  // The context sees every request: page, dedicated workers and service workers.
  context.on("request", onRequest);
  const sockets: string[] = [];
  page.on("websocket", (socket) => sockets.push(socket.url()));
  return { seen, sockets };
}

function expectNothingLeft(
  log: { seen: Seen[]; sockets: string[] },
  origin: string,
  extra: Buffer[] = [],
) {
  expect(log.seen.length).toBeGreaterThan(0);
  const marks = [...original, ...extra.flatMap((bytes) => fingerprints(bytes))];
  for (const request of log.seen) {
    const where = `${request.method} ${request.url}`;
    expect(request.url.startsWith(`${origin}/`), where).toBe(true);
    expect(["GET", "HEAD"], where).toContain(request.method);
    expect(request.body, where).toBeNull();
    expect(carriesImage(request, marks), where).toBe(false);
  }
  expect(log.sockets).toEqual([]);
}

async function exportMarked(page: Page, extra: Buffer[]) {
  await expect(page.getByLabel(canvasLabel.en)).toBeVisible();
  await drawRegion(page);
  await page.getByLabel("I reviewed every marked region").check();
  const started = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download image" }).click();
  const download = await started;
  const path = await download.path();
  if (!path) throw new Error("The download has no file path");
  extra.push(readFileSync(path));
}

const paths = {
  file: (page: Page) => loadViaPicker(page),
  drop: (page: Page) => dropPng(page),
  paste: (page: Page) => pastePng(page),
};

for (const [name, load] of Object.entries(paths)) {
  test(`${name}: nothing carrying the image leaves the browser, through export`, async ({
    page,
    context,
  }) => {
    const log = record(context, page);
    await page.goto("/");
    await load(page);

    const exported: Buffer[] = [];
    await exportMarked(page, exported);
    // Anything fired late (beacons, delayed fetches) shows up before the quiet window ends.
    await page.waitForLoadState("networkidle");

    expect(context.serviceWorkers()).toEqual([]);
    expectNothingLeft(log, new URL(page.url()).origin, exported);
  });
}

test("the detector flags a request that does carry the image", async ({
  page,
  context,
}) => {
  const log = record(context, page);
  await page.goto("/");
  await loadViaPicker(page);

  await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    await fetch("/upload", { method: "POST", body: bytes }).catch(() => {});
  }, png.toString("base64"));

  await expect
    .poll(() => log.seen.some((request) => request.method === "POST"))
    .toBe(true);
  const posted = log.seen.find((request) => request.method === "POST");
  expect(posted && carriesImage(posted)).toBe(true);
  expect(() => expectNothingLeft(log, new URL(page.url()).origin)).toThrow();
});
