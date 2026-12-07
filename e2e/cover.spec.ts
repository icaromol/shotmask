import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { canvasLabel, loadViaPicker } from "./support";

// "Add region" on the 96x64 fixture marks a 19x13 box at (39, 26).
const region = { x: 39, y: 26, width: 19, height: 13 };
const custom = "#12ab9f";
const customRgba = [18, 171, 159, 255];
const white = [255, 255, 255, 255];

async function addRegion(page: Page) {
  await page.getByRole("button", { name: "Add region" }).click();
  await expect(page.getByLabel(canvasLabel.en)).toBeFocused();
}

async function chooseCustom(page: Page, color: string) {
  await page.getByLabel("Custom colour").fill(color);
  await expect(page.getByRole("radio", { name: "Custom" })).toBeChecked();
}

async function exportedPixels(
  page: Page,
  points: [number, number][],
): Promise<number[][]> {
  await page.getByLabel("I reviewed every marked region").check();
  const started = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download image" }).click();
  const path = await (await started).path();
  if (!path) throw new Error("The download has no file path");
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
    { base64: readFileSync(path).toString("base64"), points },
  );
}

function pointsIn(box: typeof region, dx = 0): [number, number][] {
  const points: [number, number][] = [];
  for (let y = box.y; y < box.y + box.height; y += 1) {
    for (let x = box.x + dx; x < box.x + dx + box.width; x += 1) {
      points.push([x, y]);
    }
  }
  return points;
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await loadViaPicker(page);
  await expect(page.getByLabel(canvasLabel.en)).toBeVisible();
});

test("every pixel of a region covered with a custom colour equals that colour", async ({
  page,
}) => {
  await addRegion(page);
  await chooseCustom(page, custom);

  const inside = pointsIn(region);
  const pixels = await exportedPixels(page, [
    ...inside,
    [region.x - 1, region.y],
    [region.x + region.width, region.y],
    [region.x, region.y + region.height],
  ]);
  expect(pixels.slice(0, inside.length)).toEqual(inside.map(() => customRgba));
  for (const pixel of pixels.slice(inside.length)) {
    expect(pixel).not.toEqual(customRgba);
  }
});

test("two regions keep their own colours in the export, chosen by keyboard", async ({
  page,
}) => {
  await addRegion(page);
  const whiteRadio = page.getByRole("radio", { name: "White" });
  await whiteRadio.focus();
  await page.keyboard.press("Space");
  await expect(whiteRadio).toBeChecked();

  await addRegion(page);
  await chooseCustom(page, custom);
  await page.getByLabel(canvasLabel.en).focus();
  for (let press = 0; press < 30; press += 1) {
    await page.keyboard.press("ArrowLeft");
  }

  const first = pointsIn(region);
  const second = pointsIn(region, -30);
  const pixels = await exportedPixels(page, [...first, ...second]);
  expect(pixels.slice(0, first.length)).toEqual(first.map(() => white));
  expect(pixels.slice(first.length)).toEqual(second.map(() => customRgba));
});

test("a new region takes the colour in use, and the panel follows the selected region", async ({
  page,
}) => {
  await addRegion(page);
  await page.getByRole("radio", { name: "White" }).check();
  await addRegion(page);
  await expect(page.getByRole("radio", { name: "White" })).toBeChecked();

  await page.keyboard.press("[");
  await expect(page.getByTestId("selection")).toHaveText(
    "Region 1 of 2 selected",
  );
  await page.getByRole("radio", { name: "Black" }).check();
  await page.getByLabel(canvasLabel.en).focus();
  await page.keyboard.press("]");
  await expect(page.getByTestId("selection")).toHaveText(
    "Region 2 of 2 selected",
  );
  await expect(page.getByRole("radio", { name: "White" })).toBeChecked();
});

test("Delete and Backspace on a focused radio do not delete the region", async ({
  page,
}) => {
  await addRegion(page);
  const white = page.getByRole("radio", { name: "White" });
  await white.check();
  await white.focus();
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Delete");
  await expect(page.locator(".count")).toHaveText("Regions: 1");
});

test("Custom stays selected when the custom colour equals black or white", async ({
  page,
}) => {
  await addRegion(page);
  const customRadio = page.getByRole("radio", { name: "Custom" });
  const black = page.getByRole("radio", { name: "Black" });
  const whiteRadio = page.getByRole("radio", { name: "White" });

  await page.getByLabel("Custom colour").fill("#000000");
  await expect(customRadio).toBeChecked();
  await expect(black).not.toBeChecked();

  await whiteRadio.check();
  await expect(customRadio).not.toBeChecked();
  await customRadio.check();
  await expect(customRadio).toBeChecked();
  await expect(black).not.toBeChecked();
  await expect(whiteRadio).not.toBeChecked();
});

test("applies the colour to all regions as one undo step", async ({ page }) => {
  await addRegion(page);
  await page.getByRole("radio", { name: "White" }).check();
  await addRegion(page);
  await page.getByLabel(canvasLabel.en).focus();
  for (let press = 0; press < 30; press += 1) {
    await page.keyboard.press("ArrowLeft");
  }
  await chooseCustom(page, custom);

  const preview = page.locator("canvas.preview");
  const centers = [
    [region.x + 9, region.y + 6],
    [region.x - 30 + 9, region.y + 6],
  ];
  const read = () =>
    preview.evaluate((element, points) => {
      const context = (element as HTMLCanvasElement).getContext("2d");
      if (!context) throw new Error("The 2D canvas is not available");
      return points.map(([x, y]) =>
        Array.from(context.getImageData(x ?? 0, y ?? 0, 1, 1).data),
      );
    }, centers);

  expect(await read()).toEqual([white, customRgba]);

  const applyAll = page.getByRole("button", {
    name: "Apply cover to all regions",
  });
  await applyAll.click();
  expect(await read()).toEqual([customRgba, customRgba]);

  await page.keyboard.press("Control+z");
  expect(await read()).toEqual([white, customRgba]);
  await page.keyboard.press("Control+Shift+z");
  expect(await read()).toEqual([customRgba, customRgba]);

  await page.getByRole("button", { name: "Undo" }).click();
  expect(await read()).toEqual([white, customRgba]);
});

test("the cover controls are named in Portuguese", async ({ page }) => {
  await page.getByLabel("Language").selectOption("pt-BR");
  await expect(
    page.getByRole("radiogroup", { name: "Cor da cobertura" }),
  ).toBeVisible();
  await expect(page.getByRole("radio", { name: "Preto" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Branco" })).toBeVisible();
  await expect(page.getByLabel("Cor personalizada")).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Aplicar a cobertura a todas as regiões",
    }),
  ).toBeVisible();
});
