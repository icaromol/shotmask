import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { type BrowserContext, expect, type Page } from "@playwright/test";

export const png = readFileSync(
  fileURLToPath(new URL("./fixtures/sample.png", import.meta.url)),
);

export const canvasLabel = {
  en: "Image to mark regions on",
  "pt-BR": "Imagem para marcar regiões",
};

// Text on white with a fake password line and a fake e-mail address (make-ocr-fixture.ts).
export const ocrPng = readFileSync(
  fileURLToPath(new URL("./fixtures/ocr-sample.png", import.meta.url)),
);

// Fake personal data, one kind per line (make-personal-fixture.ts).
export const personalPng = readFileSync(
  fileURLToPath(new URL("./fixtures/personal-sample.png", import.meta.url)),
);

// Reads pixels of an encoded image: single points, or the number of dark channel values in a band.
export async function inspect(
  page: Page,
  bytes: Buffer,
  points: [number, number][],
  band: [number, number],
) {
  return page.evaluate(
    async ({ base64, points, band }) => {
      const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([data]));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("The 2D canvas is not available");
      context.drawImage(bitmap, 0, 0);
      const [top = 0, bottom = 0] = band;
      const rows = context.getImageData(
        0,
        top,
        bitmap.width,
        bottom - top,
      ).data;
      return {
        points: points.map(([x, y]) =>
          Array.from(context.getImageData(x, y, 1, 1).data),
        ),
        dark: Array.from(rows).filter((value) => value < 128).length,
      };
    },
    { base64: bytes.toString("base64"), points, band },
  );
}

export async function loadViaPicker(
  page: Page,
  name = "sample.png",
  buffer = png,
) {
  await page.setInputFiles('input[type="file"]', {
    name,
    mimeType: "image/png",
    buffer,
  });
}

// The first run loads the OCR model, so it gets a long timeout.
export async function findSecrets(page: Page) {
  await page
    .getByRole("button", {
      name: /Find sensitive text|Encontrar texto sensível/,
    })
    .click();
  await expect(page.getByTestId("proposal-count")).toBeVisible({
    timeout: 90_000,
  });
}

// Types a term into the Detection panel and adds it with Enter, in the English interface.
export async function addTerm(
  page: Page,
  value: string,
  mode: "Words or phrase" | "Pattern (regex)" = "Words or phrase",
) {
  await page.getByLabel("Match as").selectOption({ label: mode });
  const input = page.getByLabel("Word, phrase or pattern");
  await input.fill(value);
  await input.press("Enter");
}

export async function dropPng(page: Page, name = "sample.png") {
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

export async function pastePng(page: Page, name = "sample.png") {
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

export async function drawRegion(page: Page, label = canvasLabel.en) {
  const canvas = page.getByLabel(label);
  await expect(canvas).toBeVisible();
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) throw new Error("The image canvas has no box");
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y + 40, { steps: 5 });
  await page.mouse.up();
}

export const imageHost = "https://images.example.test";

export const urlLabel = {
  en: "Image address (URL)",
  "pt-BR": "Endereço da imagem (URL)",
};

// Answers every https request from the fixture, so no test touches the real network.
// Playwright adds a permissive Access-Control-Allow-Origin when a fulfilled response has none,
// so a server that does not allow this site answers with another site's origin instead.
export async function serveImages(
  context: BrowserContext,
  { cors = true, body = png, type = "image/png" } = {},
) {
  await context.route(/^https:\/\//, (route) => {
    const headers: Record<string, string> = { "content-type": type };
    headers["access-control-allow-origin"] = cors
      ? "*"
      : "https://allowed.example";
    return route.fulfill({ status: 200, headers, body });
  });
}

export async function loadViaUrl(page: Page, address: string, locale = "en") {
  const field = page.getByLabel(urlLabel[locale as keyof typeof urlLabel]);
  await field.fill(address);
  await field.press("Enter");
}
