import { readFileSync } from "node:fs";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { canvasLabel, png } from "./support";

async function tabTo(page: Page, target: Locator) {
  for (let presses = 0; presses < 40; presses += 1) {
    const focused = await target
      .evaluate((element) => element === document.activeElement)
      .catch(() => false);
    if (focused) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Could not reach the target with the Tab key");
}

async function pixelsOf(page: Page, bytes: Buffer, points: [number, number][]) {
  return page.evaluate(
    async ({ base64, points }) => {
      const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([data]));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("The 2D canvas is not available");
      context.drawImage(bitmap, 0, 0);
      return points.map(([x, y]) =>
        Array.from(context.getImageData(x, y, 1, 1).data),
      );
    },
    { base64: bytes.toString("base64"), points },
  );
}

test("loads, marks, moves, resizes and exports using only the keyboard", async ({
  page,
}) => {
  await page.goto("/");

  const chooserStarted = page.waitForEvent("filechooser");
  await tabTo(
    page,
    page.getByRole("button", { name: "Drop an image or choose a file" }),
  );
  await page.keyboard.press("Enter");
  const chooser = await chooserStarted;
  await chooser.setFiles({
    name: "sample.png",
    mimeType: "image/png",
    buffer: png,
  });

  const canvas = page.getByLabel(canvasLabel.en);
  await expect(canvas).toBeVisible();

  // The 96x64 fixture gets a 19x13 region at (39, 26); the arrow step is 1 pixel.
  await tabTo(page, page.getByRole("button", { name: "Add region" }));
  await page.keyboard.press("Enter");
  await expect(page.locator(".count")).toHaveText("Regions: 1");
  await expect(canvas).toBeFocused();

  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();

  await tabTo(page, page.getByLabel("I reviewed every marked region"));
  await page.keyboard.press("Space");

  const downloadStarted = page.waitForEvent("download");
  await tabTo(page, page.getByRole("button", { name: "Download image" }));
  await page.keyboard.press("Enter");
  const download = await downloadStarted;
  expect(download.suggestedFilename()).toBe("sample-redacted.png");

  const path = await download.path();
  if (!path) throw new Error("The download has no file path");
  const black = [0, 0, 0, 255];
  const [inside, movedEdge, leftOfRegion, grownRow, belowRegion] =
    await pixelsOf(
      page,
      readFileSync(path),
      // Region after the keys: x 40..58, y 26..39.
      [
        [50, 32],
        [40, 32],
        [39, 32],
        [50, 39],
        [50, 40],
      ],
    );
  expect(inside).toEqual(black);
  expect(movedEdge).toEqual(black);
  expect(leftOfRegion).not.toEqual(black);
  expect(grownRow).toEqual(black);
  expect(belowRegion).not.toEqual(black);
});

test("a region marked by keyboard is deleted and undone by keyboard", async ({
  page,
}) => {
  await page.goto("/");
  await page.setInputFiles('input[type="file"]', {
    name: "sample.png",
    mimeType: "image/png",
    buffer: png,
  });
  await expect(page.getByLabel(canvasLabel.en)).toBeVisible();

  await tabTo(page, page.getByRole("button", { name: "Add region" }));
  await page.keyboard.press("Space");
  await expect(page.locator(".count")).toHaveText("Regions: 1");

  await page.keyboard.press("Delete");
  await expect(page.locator(".count")).toHaveText("Regions: 0");
  await page.keyboard.press("Control+z");
  await expect(page.locator(".count")).toHaveText("Regions: 1");
});
