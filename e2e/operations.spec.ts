import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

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

async function drawRegion(
  page: Page,
  start: { x: number; y: number },
  end: { x: number; y: number },
) {
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 5 });
  await page.mouse.up();
}

test("draws a region, undoes and redoes it, then deletes it", async ({
  page,
}) => {
  const canvas = await loadImage(page);
  const box = await canvas.boundingBox();
  if (!box) throw new Error("The image canvas has no box");

  const count = page.locator(".count");
  const undo = page.getByRole("button", { name: "Undo" });
  const redo = page.getByRole("button", { name: "Redo" });

  await expect(count).toHaveText("Regions: 0");
  await expect(undo).toBeDisabled();
  await expect(redo).toBeDisabled();

  await drawRegion(
    page,
    { x: box.x + 10, y: box.y + 10 },
    { x: box.x + 60, y: box.y + 40 },
  );
  await expect(count).toHaveText("Regions: 1");
  await expect(undo).toBeEnabled();
  await expect(redo).toBeDisabled();

  await page.keyboard.press("Control+z");
  await expect(count).toHaveText("Regions: 0");
  await expect(redo).toBeEnabled();

  await page.keyboard.press("Control+Shift+z");
  await expect(count).toHaveText("Regions: 1");

  await undo.click();
  await expect(count).toHaveText("Regions: 0");
  await redo.click();
  await expect(count).toHaveText("Regions: 1");

  // Clicking the buttons above may have scrolled the page, so measure the canvas again.
  await canvas.scrollIntoViewIfNeeded();
  const now = await canvas.boundingBox();
  if (!now) throw new Error("The image canvas has no box");
  await drawRegion(
    page,
    { x: now.x + 70, y: now.y + 5 },
    { x: now.x + 90, y: now.y + 25 },
  );
  await expect(count).toHaveText("Regions: 2");

  await page.keyboard.press("Delete");
  await expect(count).toHaveText("Regions: 1");
});

test("writes the solid cover into the preview pixels", async ({ page }) => {
  const canvas = await loadImage(page);
  const box = await canvas.boundingBox();
  if (!box) throw new Error("The image canvas has no box");

  await drawRegion(
    page,
    { x: box.x + 20, y: box.y + 16 },
    { x: box.x + 70, y: box.y + 48 },
  );

  const pixel = await canvas.evaluate((element) => {
    const preview = element as HTMLCanvasElement;
    const context = preview.getContext("2d");
    if (!context) throw new Error("The 2D canvas is not available");
    const { data } = context.getImageData(
      Math.floor(preview.width / 2),
      Math.floor(preview.height / 2),
      1,
      1,
    );
    return Array.from(data);
  });

  expect(pixel).toEqual([0, 0, 0, 255]);
});
