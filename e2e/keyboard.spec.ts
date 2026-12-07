import { readFileSync } from "node:fs";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { canvasLabel, png } from "./support";

async function tabTo(
  page: Page,
  target: Locator,
  key: "Tab" | "Shift+Tab" = "Tab",
) {
  for (let presses = 0; presses < 40; presses += 1) {
    const focused = await target
      .evaluate((element) => element === document.activeElement)
      .catch(() => false);
    if (focused) return;
    await page.keyboard.press(key);
  }
  throw new Error(`Could not reach the target with ${key}`);
}

async function press(page: Page, key: string, times: number) {
  for (let count = 0; count < times; count += 1) {
    await page.keyboard.press(key);
  }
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

async function loadImage(page: Page) {
  await page.goto("/");
  await page.setInputFiles('input[type="file"]', {
    name: "sample.png",
    mimeType: "image/png",
    buffer: png,
  });
  await expect(page.getByLabel(canvasLabel.en)).toBeVisible();
}

test("loads, marks two regions, edits each and exports using only the keyboard", async ({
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
  const status = page.getByTestId("selection");
  const add = page.getByRole("button", { name: "Add region" });
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAccessibleDescription(/Arrows move it/);

  // The 96x64 fixture gets 19x13 regions at (39, 26), one pixel per arrow press.
  // R1 ends at x 14..32, y 16..30 (moved, resized, deleted, restored, moved).
  // R2 ends at x 39..57, y 46..58.
  await tabTo(page, add);
  await page.keyboard.press("Enter");
  await expect(page.locator(".count")).toHaveText("Regions: 1");
  await expect(canvas).toBeFocused();
  await expect(status).toHaveText("Region 1 of 1 selected");
  await press(page, "ArrowLeft", 20);
  await press(page, "Alt+ArrowDown", 2);

  await tabTo(page, add, "Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(page.locator(".count")).toHaveText("Regions: 2");
  await expect(status).toHaveText("Region 2 of 2 selected");
  await press(page, "ArrowDown", 20);

  // [ reaches the first region again.
  await page.keyboard.press("[");
  await expect(status).toHaveText("Region 1 of 2 selected");
  await press(page, "ArrowUp", 10);

  await page.keyboard.press("Delete");
  await expect(page.locator(".count")).toHaveText("Regions: 1");
  await page.keyboard.press("Control+z");
  await expect(page.locator(".count")).toHaveText("Regions: 2");
  await expect(status).toHaveText("Region 1 of 2 selected");
  await press(page, "ArrowLeft", 5);

  await tabTo(page, page.getByLabel("I reviewed every marked region"));
  await page.keyboard.press("Space");

  const downloadStarted = page.waitForEvent("download");
  await tabTo(page, page.getByRole("button", { name: "Download image" }));
  await page.keyboard.press("Enter");
  const download = await downloadStarted;
  expect(download.suggestedFilename()).toBe("sample-redacted.png");

  const path = await download.path();
  if (!path) throw new Error("The download has no file path");
  const covered: [number, number][] = [
    [20, 20], // inside R1
    [14, 20], // R1 left edge after the last moves
    [20, 30], // R1 bottom row, after resizing and moving up
    [45, 50], // inside R2
  ];
  const clear: [number, number][] = [
    [13, 20], // left of R1
    [20, 31], // below R1
    [45, 32], // where both regions started
    [45, 45], // above R2
    [45, 59], // below R2
  ];
  const black = [0, 0, 0, 255];
  // Not black in the source image, so black in the export means covered.
  for (const pixel of await pixelsOf(page, png, [...covered, ...clear])) {
    expect(pixel).not.toEqual(black);
  }
  const exported = await pixelsOf(page, readFileSync(path), [
    ...covered,
    ...clear,
  ]);
  expect(exported.slice(0, covered.length)).toEqual(covered.map(() => black));
  for (const pixel of exported.slice(covered.length)) {
    expect(pixel).not.toEqual(black);
  }
});

test("arrow keys on the image do not scroll the page when nothing is selected", async ({
  page,
}) => {
  await loadImage(page);
  await page.getByLabel(canvasLabel.en).focus();
  const prevented = await page.evaluate(() => {
    const event = new KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      cancelable: true,
    });
    document.activeElement?.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented).toBe(true);
  await expect(page.locator(".count")).toHaveText("Regions: 0");
});

test("a region marked by keyboard is deleted and undone by keyboard", async ({
  page,
}) => {
  await loadImage(page);

  await tabTo(page, page.getByRole("button", { name: "Add region" }));
  await page.keyboard.press("Space");
  await expect(page.locator(".count")).toHaveText("Regions: 1");

  await page.keyboard.press("Delete");
  await expect(page.locator(".count")).toHaveText("Regions: 0");
  await page.keyboard.press("Control+z");
  await expect(page.locator(".count")).toHaveText("Regions: 1");
  await expect(page.getByTestId("selection")).toHaveText(
    "Region 1 of 1 selected",
  );
});
