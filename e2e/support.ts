import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Page } from "@playwright/test";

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
