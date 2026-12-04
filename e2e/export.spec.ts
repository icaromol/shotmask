import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { hasMetadata } from "../src/testing/metadata-inspector";

const png = readFileSync(
  fileURLToPath(new URL("./fixtures/sample.png", import.meta.url)),
);

async function loadImage(page: Page) {
  await page.goto("/");
  await page.setInputFiles('input[type="file"]', {
    name: "sample.png",
    mimeType: "image/png",
    buffer: png,
  });
  const canvas = page.locator("canvas.preview");
  await expect(canvas).toBeVisible();
  return canvas;
}

async function drawRegion(page: Page, canvas: ReturnType<Page["locator"]>) {
  const box = await canvas.boundingBox();
  if (!box) throw new Error("The image canvas has no box");
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y + 40, { steps: 5 });
  await page.mouse.up();
}

async function downloadBytes(page: Page, click: () => Promise<void>) {
  const started = page.waitForEvent("download");
  await click();
  const download = await started;
  const path = await download.path();
  if (!path) throw new Error("The download has no file path");
  return {
    name: download.suggestedFilename(),
    bytes: new Uint8Array(readFileSync(path)),
  };
}

test("confirms the marks and downloads a redacted PNG without metadata", async ({
  page,
}) => {
  const canvas = await loadImage(page);
  await drawRegion(page, canvas);

  const download = page.getByRole("button", { name: "Download image" });
  await expect(download).toBeDisabled();

  await page.getByLabel("I reviewed every marked region").check();
  await expect(download).toBeEnabled();

  const result = await downloadBytes(page, () => download.click());
  expect(result.name).toBe("sample-redacted.png");
  expect(Array.from(result.bytes.slice(0, 8))).toEqual([
    137, 80, 78, 71, 13, 10, 26, 10,
  ]);
  expect(hasMetadata(result.bytes)).toBe(false);
});

test("exports without confirmation when nothing is marked", async ({
  page,
}) => {
  await loadImage(page);

  await expect(
    page.getByText("No regions are marked, so nothing was covered"),
  ).toBeVisible();
  await expect(page.getByLabel("I reviewed every marked region")).toHaveCount(
    0,
  );

  await page.getByLabel("Format").selectOption("webp");
  const download = page.getByRole("button", { name: "Download image" });
  await expect(download).toBeEnabled();

  const result = await downloadBytes(page, () => download.click());
  expect(result.name).toBe("sample-redacted.webp");
  expect(String.fromCharCode(...result.bytes.slice(0, 4))).toBe("RIFF");
  expect(String.fromCharCode(...result.bytes.slice(8, 12))).toBe("WEBP");
  expect(hasMetadata(result.bytes)).toBe(false);
});

test("downloads a redacted JPEG without metadata", async ({ page }) => {
  await loadImage(page);

  await page.getByLabel("Format").selectOption("jpeg");
  const download = page.getByRole("button", { name: "Download image" });
  await expect(download).toBeEnabled();

  const result = await downloadBytes(page, () => download.click());
  expect(result.name).toBe("sample-redacted.jpg");
  expect(Array.from(result.bytes.slice(0, 3))).toEqual([0xff, 0xd8, 0xff]);
  expect(hasMetadata(result.bytes)).toBe(false);
});
