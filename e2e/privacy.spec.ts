import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

const png = readFileSync(
  fileURLToPath(new URL("./fixtures/sample.png", import.meta.url)),
);

interface TrackedRequest {
  url: string;
  body: Buffer | null;
}

function trackRequests(page: Page): TrackedRequest[] {
  const requests: TrackedRequest[] = [];
  page.on("request", (request) => {
    requests.push({ url: request.url(), body: request.postDataBuffer() });
  });
  return requests;
}

function expectNothingLeftTheBrowser(
  requests: TrackedRequest[],
  origin = "http://localhost:4173",
) {
  const signature = png.subarray(0, 8);
  const base64 = png.toString("base64");
  for (const request of requests) {
    const internal =
      request.url.startsWith(origin) ||
      request.url.startsWith("blob:") ||
      request.url.startsWith("data:");
    expect(internal, `Unexpected network request: ${request.url}`).toBe(true);
    expect(request.url).not.toContain("sample.png");
    if (!request.body) continue;
    expect(request.body.includes(signature)).toBe(false);
    expect(request.body.includes(base64)).toBe(false);
  }
}

async function loadViaPicker(page: Page) {
  await page.setInputFiles('input[type="file"]', {
    name: "sample.png",
    mimeType: "image/png",
    buffer: png,
  });
  await expect(page.getByLabel("Image to mark regions on")).toBeVisible();
}

async function dropPng(page: Page, name: string) {
  const dataTransfer = await page.evaluateHandle(
    ({ base64, fileName }) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const file = new File([bytes], fileName, { type: "image/png" });
      const transfer = new DataTransfer();
      transfer.items.add(file);
      return transfer;
    },
    { base64: png.toString("base64"), fileName: name },
  );
  await page.dispatchEvent("body", "drop", { dataTransfer });
}

async function pastePng(page: Page, name: string) {
  await page.evaluate(
    ({ base64, fileName }) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const file = new File([bytes], fileName, { type: "image/png" });
      const transfer = new DataTransfer();
      transfer.items.add(file);
      const event = new ClipboardEvent("paste");
      Object.defineProperty(event, "clipboardData", { value: transfer });
      window.dispatchEvent(event);
    },
    { base64: png.toString("base64"), fileName: name },
  );
}

async function drawRegion(page: Page) {
  const box = await page.getByLabel("Image to mark regions on").boundingBox();
  if (!box) throw new Error("The image canvas has no box");
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y + 40, { steps: 5 });
  await page.mouse.up();
}

test("loading a file never sends the image over the network", async ({
  page,
}) => {
  const requests = trackRequests(page);
  await page.goto("/");
  await loadViaPicker(page);
  expectNothingLeftTheBrowser(requests, new URL(page.url()).origin);
});

test("dropping a file never sends the image over the network", async ({
  page,
}) => {
  const requests = trackRequests(page);
  await page.goto("/");
  await dropPng(page, "sample.png");
  await expect(page.getByLabel("Image to mark regions on")).toBeVisible();
  expectNothingLeftTheBrowser(requests, new URL(page.url()).origin);
});

test("pasting a file never sends the image over the network", async ({
  page,
}) => {
  const requests = trackRequests(page);
  await page.goto("/");
  await pastePng(page, "sample.png");
  await expect(page.getByLabel("Image to mark regions on")).toBeVisible();
  expectNothingLeftTheBrowser(requests, new URL(page.url()).origin);
});

test("marking and exporting never sends the image over the network", async ({
  page,
}) => {
  const requests = trackRequests(page);
  await page.goto("/");
  await loadViaPicker(page);

  await drawRegion(page);
  await page.getByLabel("I reviewed every marked region").check();

  const started = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download image" }).click();
  const download = await started;
  expect(download.suggestedFilename()).toBe("sample-redacted.png");

  expectNothingLeftTheBrowser(requests, new URL(page.url()).origin);
});
