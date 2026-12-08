import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { canvasLabel, loadViaPicker, png } from "./support";

interface Pixels {
  width: number;
  height: number;
  data: number[];
}

// "Add region" on the 96x64 fixture marks a 19x13 box at (39, 26). Moving it 30 left and
// growing it by 40 x 10 gives this 59x23 box, big enough for readable text.
const region = { x: 9, y: 26, width: 59, height: 23 };

async function addRegion(page: Page) {
  await page.getByRole("button", { name: "Add region" }).click();
  await expect(page.getByLabel(canvasLabel.en)).toBeFocused();
}

async function growRegion(page: Page) {
  for (let press = 0; press < 30; press += 1) {
    await page.keyboard.press("ArrowLeft");
  }
  for (let press = 0; press < 40; press += 1) {
    await page.keyboard.press("Alt+ArrowRight");
  }
  for (let press = 0; press < 10; press += 1) {
    await page.keyboard.press("Alt+ArrowDown");
  }
}

async function chooseReplacement(page: Page) {
  await page.getByRole("radio", { name: "Replacement text" }).check();
  await expect(page.getByRole("radio", { name: "Bullets" })).toBeChecked();
}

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

// The preview also draws region outlines and handles on the edge, so compare the inside.
const inner = {
  x: region.x + 3,
  y: region.y + 3,
  width: region.width - 6,
  height: region.height - 6,
};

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

function inside(box: typeof region, x: number, y: number): boolean {
  return (
    x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height
  );
}

function regionPixels(image: Pixels, box = region): number[][] {
  const pixels: number[][] = [];
  for (let y = box.y; y < box.y + box.height; y += 1) {
    for (let x = box.x; x < box.x + box.width; x += 1) {
      pixels.push(pixel(image, x, y));
    }
  }
  return pixels;
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await loadViaPicker(page);
  await expect(page.getByLabel(canvasLabel.en)).toBeVisible();
});

test("the replacement leaves only the cover colour and grey text, none of the original", async ({
  page,
}) => {
  const original = await decode(page, png);
  expect(regionPixels(original).some(([r, g, b]) => r !== g || g !== b)).toBe(
    true,
  );

  await addRegion(page);
  await growRegion(page);
  await chooseReplacement(page);

  const result = await exported(page);
  const pixels = regionPixels(result);
  expect(pixels.every(([r, g, b, a]) => a === 255 && r === g && g === b)).toBe(
    true,
  );
  const background = pixels.filter((p) => p.join() === "0,0,0,255");
  expect(background.length).toBeGreaterThan(pixels.length / 2);
  expect(pixels.some(([r]) => (r ?? 0) > 200)).toBe(true);

  for (let y = 0; y < result.height; y += 1) {
    for (let x = 0; x < result.width; x += 1) {
      if (!inside(region, x, y)) {
        expect(pixel(result, x, y)).toEqual(pixel(original, x, y));
      }
    }
  }
});

test("the preview and the export are the same pixels", async ({ page }) => {
  await addRegion(page);
  await growRegion(page);
  await chooseReplacement(page);
  await page.getByRole("radio", { name: "hunter2" }).check();

  const shown = await preview(page);
  const result = await exported(page);
  expect(regionPixels(shown, inner)).toEqual(regionPixels(result, inner));
});

test("the presets and the free text write different text, in a colour that contrasts", async ({
  page,
}) => {
  await addRegion(page);
  await growRegion(page);
  await chooseReplacement(page);
  await expect(page.getByLabel("Text to write")).toHaveCount(0);
  const bullets = regionPixels(await preview(page), inner);

  await page.getByRole("radio", { name: "hunter2" }).check();
  const fake = regionPixels(await preview(page), inner);
  expect(fake).not.toEqual(bullets);

  await page.getByRole("radio", { name: "Free text" }).check();
  const free = page.getByLabel("Text to write");
  await expect(free).toHaveValue("hunter2");
  await free.fill("0000");
  expect(regionPixels(await preview(page), inner)).not.toEqual(fake);

  await page.getByRole("radio", { name: "White" }).check();
  const light = regionPixels(await preview(page), inner);
  expect(light.every(([r, g, b]) => r === g && g === b)).toBe(true);
  expect(light.some(([r]) => r === 255)).toBe(true);
  expect(light.some(([r]) => (r ?? 255) < 60)).toBe(true);
});

test("the text is chosen by keyboard, and undo and redo follow", async ({
  page,
}) => {
  await addRegion(page);
  await growRegion(page);
  await page.getByRole("radio", { name: "Hatch" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("radio", { name: "Replacement text" }),
  ).toBeChecked();

  await page.getByRole("radio", { name: "Bullets" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "hunter2" })).toBeChecked();
  await page.keyboard.press("ArrowRight");
  const free = page.getByLabel("Text to write");
  await expect(free).toBeVisible();
  await free.focus();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("n0pe");
  await expect(free).toHaveValue("n0pe");

  const undo = page.getByRole("button", { name: "Undo" });
  const redo = page.getByRole("button", { name: "Redo" });
  await undo.click();
  await expect(page.getByRole("radio", { name: "hunter2" })).toBeChecked();
  await undo.click();
  await expect(page.getByRole("radio", { name: "Bullets" })).toBeChecked();
  await redo.click();
  await redo.click();
  await expect(page.getByLabel("Text to write")).toHaveValue("n0pe");
});

test("new regions take the text in use, and apply to all reaches every region as one undo step", async ({
  page,
}) => {
  await addRegion(page);
  await chooseReplacement(page);
  await page.getByRole("radio", { name: "hunter2" }).check();

  await addRegion(page);
  await expect(
    page.getByRole("radio", { name: "Replacement text" }),
  ).toBeChecked();
  await expect(page.getByRole("radio", { name: "hunter2" })).toBeChecked();

  await page.getByRole("radio", { name: "Bullets" }).check();
  await page
    .getByRole("button", { name: "Apply cover to all regions" })
    .click();
  await page.getByLabel(canvasLabel.en).focus();
  await page.keyboard.press("[");
  await expect(page.getByRole("radio", { name: "Bullets" })).toBeChecked();

  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByLabel(canvasLabel.en).focus();
  await expect(page.getByRole("radio", { name: "hunter2" })).toBeChecked();
  await page.keyboard.press("]");
  await expect(page.getByRole("radio", { name: "Bullets" })).toBeChecked();
});

test("a box too small to read gets a fully opaque box without text, and the panel says so", async ({
  page,
}) => {
  await addRegion(page);
  await chooseReplacement(page);
  const note = page.getByText(/too long or the box too small/);
  await expect(note).toBeVisible();

  const small = { x: 39, y: 26, width: 19, height: 13 };
  const pixels = regionPixels(await exported(page), small);
  expect(pixels.every((p) => p.join() === "0,0,0,255")).toBe(true);

  await page.getByLabel(canvasLabel.en).focus();
  await growRegion(page);
  await expect(note).toHaveCount(0);
});

test("the replacement controls are in Portuguese", async ({ page }) => {
  await page.getByLabel("Language").selectOption("pt-BR");
  await page.getByRole("button", { name: "Adicionar região" }).click();
  await page.getByRole("radio", { name: "Texto de substituição" }).check();
  await expect(page.getByRole("radio", { name: "Bolinhas" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "hunter2" })).toBeVisible();
  await page.getByRole("radio", { name: "Texto livre" }).check();
  await expect(page.getByLabel("Texto a escrever")).toHaveValue("••••••••");
  await expect(
    page.getByText(/longo demais ou a caixa é pequena/),
  ).toBeVisible();
});
