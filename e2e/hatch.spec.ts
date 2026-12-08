import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { canvasLabel, loadViaPicker, png } from "./support";

interface Pixels {
  width: number;
  height: number;
  data: number[];
}

// "Add region" on the 96x64 fixture marks a 19x13 box at (39, 26).
const region = { x: 39, y: 26, width: 19, height: 13 };

function decode(page: Page, bytes: Buffer): Promise<Pixels> {
  return page.evaluate(async (base64) => {
    const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([data]));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("The 2D canvas is not available");
    context.drawImage(bitmap, 0, 0);
    const image = context.getImageData(0, 0, bitmap.width, bitmap.height);
    return {
      width: image.width,
      height: image.height,
      data: Array.from(image.data),
    };
  }, bytes.toString("base64"));
}

async function exported(page: Page): Promise<Pixels> {
  await page.getByLabel("I reviewed every marked region").check();
  const started = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download image" }).click();
  const path = await (await started).path();
  if (!path) throw new Error("The download has no file path");
  return decode(page, readFileSync(path));
}

function preview(page: Page): Promise<Pixels> {
  return page.locator("canvas.preview").evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("The 2D canvas is not available");
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    return {
      width: image.width,
      height: image.height,
      data: Array.from(image.data),
    };
  });
}

function pixel(image: Pixels, x: number, y: number): number[] {
  const index = (y * image.width + x) * 4;
  return image.data.slice(index, index + 4);
}

// The preview also draws the outline and handles on the edge, so compare the inside.
function inner(image: Pixels): string[] {
  const pixels: string[] = [];
  for (let y = region.y + 3; y < region.y + region.height - 3; y += 1) {
    for (let x = region.x + 3; x < region.x + region.width - 3; x += 1) {
      pixels.push(pixel(image, x, y).join());
    }
  }
  return pixels;
}

async function addHatchRegion(page: Page) {
  await page.getByRole("button", { name: "Add region" }).click();
  await expect(page.getByLabel(canvasLabel.en)).toBeFocused();
  await page.getByRole("radio", { name: "Hatch" }).check();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await loadViaPicker(page);
  await expect(page.getByLabel(canvasLabel.en)).toBeVisible();
});

test("a hatch leaves only black and white pixels in the region, none of the original", async ({
  page,
}) => {
  const original = await decode(page, png);
  await addHatchRegion(page);
  const result = await exported(page);

  const seen = new Set<string>();
  for (let y = 0; y < result.height; y += 1) {
    for (let x = 0; x < result.width; x += 1) {
      const inside =
        x >= region.x &&
        x < region.x + region.width &&
        y >= region.y &&
        y < region.y + region.height;
      if (inside) seen.add(pixel(result, x, y).join());
      else expect(pixel(result, x, y)).toEqual(pixel(original, x, y));
    }
  }
  expect([...seen].sort()).toEqual(["0,0,0,255", "255,255,255,255"]);
});

test("the hatch takes the chosen colour and pairs it with black or white", async ({
  page,
}) => {
  await addHatchRegion(page);
  await page.getByLabel("Custom colour").fill("#2563eb");

  const seen = new Set<string>();
  const result = await exported(page);
  for (let y = region.y; y < region.y + region.height; y += 1) {
    for (let x = region.x; x < region.x + region.width; x += 1) {
      seen.add(pixel(result, x, y).join());
    }
  }
  expect([...seen].sort()).toEqual(["255,255,255,255", "37,99,235,255"]);
});

test("the preview and the export are the same pixels", async ({ page }) => {
  await addHatchRegion(page);
  const shown = await preview(page);
  const result = await exported(page);
  expect(inner(shown)).toEqual(inner(result));
  expect(new Set(inner(result)).size).toBe(2);
});

test("new regions take the hatch, and apply to all reaches every region as one undo step", async ({
  page,
}) => {
  await addHatchRegion(page);
  await page.getByRole("button", { name: "Add region" }).click();
  await expect(page.getByRole("radio", { name: "Hatch" })).toBeChecked();

  await page.getByRole("radio", { name: "Solid box" }).check();
  await page
    .getByRole("button", { name: "Apply cover to all regions" })
    .click();

  // Choosing Hatch covers the selected region (2) alone; apply to all then reaches region 1.
  await page.getByRole("radio", { name: "Hatch" }).check();
  await page.getByLabel(canvasLabel.en).focus();
  await page.keyboard.press("[");
  await expect(page.getByRole("radio", { name: "Solid box" })).toBeChecked();
  await page.keyboard.press("]");
  await expect(page.getByRole("radio", { name: "Hatch" })).toBeChecked();
  await page
    .getByRole("button", { name: "Apply cover to all regions" })
    .click();
  await page.getByLabel(canvasLabel.en).focus();
  await page.keyboard.press("[");
  await expect(page.getByRole("radio", { name: "Hatch" })).toBeChecked();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("radio", { name: "Solid box" })).toBeChecked();
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(page.getByRole("radio", { name: "Hatch" })).toBeChecked();
});

test("the hatch is chosen by keyboard and has a Portuguese name", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Add region" }).click();
  await page.getByRole("radio", { name: "Label bar" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Hatch" })).toBeChecked();
  await expect(page.getByLabel("Label text")).toHaveCount(0);

  await page.getByLabel("Language").selectOption("pt-BR");
  await expect(page.getByRole("radio", { name: "Hachura" })).toBeChecked();
});
