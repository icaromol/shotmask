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

  await drawRegion(
    page,
    { x: box.x + 70, y: box.y + 5 },
    { x: box.x + 90, y: box.y + 25 },
  );
  await expect(count).toHaveText("Regions: 2");

  await page.keyboard.press("Delete");
  await expect(count).toHaveText("Regions: 1");
});
