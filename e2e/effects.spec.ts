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

const warning = {
  en: "Pixelating or blurring is not redaction: the text can often be recovered. Use a solid box for secrets.",
  "pt-BR":
    "Pixelar ou desfocar não é redação: o texto muitas vezes pode ser recuperado. Use uma caixa sólida para segredos.",
};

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

function pixel(image: Pixels, x: number, y: number): string {
  const index = (y * image.width + x) * 4;
  return image.data.slice(index, index + 4).join();
}

// The preview also draws the outline and handles on the edge, so compare the inside.
function inner(image: Pixels): string[] {
  const pixels: string[] = [];
  for (let y = region.y + 3; y < region.y + region.height - 3; y += 1) {
    for (let x = region.x + 3; x < region.x + region.width - 3; x += 1) {
      pixels.push(pixel(image, x, y));
    }
  }
  return pixels;
}

function changedInside(a: Pixels, b: Pixels): number {
  let changed = 0;
  for (let y = region.y; y < region.y + region.height; y += 1) {
    for (let x = region.x; x < region.x + region.width; x += 1) {
      if (pixel(a, x, y) !== pixel(b, x, y)) changed += 1;
    }
  }
  return changed;
}

function expectOutsideUntouched(original: Pixels, result: Pixels) {
  for (let y = 0; y < result.height; y += 1) {
    for (let x = 0; x < result.width; x += 1) {
      const inside =
        x >= region.x &&
        x < region.x + region.width &&
        y >= region.y &&
        y < region.y + region.height;
      if (!inside) expect(pixel(result, x, y)).toBe(pixel(original, x, y));
    }
  }
}

const note = (scope: Pick<Page, "getByRole">, text: string) =>
  scope.getByRole("note").filter({ hasText: text });

async function addRegionWith(page: Page, name: "Pixelate" | "Blur") {
  await page.getByRole("button", { name: "Add region" }).click();
  await expect(page.getByLabel(canvasLabel.en)).toBeFocused();
  await page.getByRole("radio", { name }).check();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await loadViaPicker(page);
  await expect(page.getByLabel(canvasLabel.en)).toBeVisible();
});

test("the default is the solid box and no warning shows until pixelate or blur is chosen", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Add region" }).click();
  await expect(page.getByRole("radio", { name: "Solid box" })).toBeChecked();
  await expect(page.getByRole("note")).toHaveCount(0);
  await expect(page.getByRole("slider")).toHaveCount(0);

  await page.getByRole("radio", { name: "Blur" }).check();
  await expect(note(page, warning.en)).toHaveCount(2);
  await page.getByRole("radio", { name: "Solid box" }).check();
  await expect(page.getByRole("note")).toHaveCount(0);
});

for (const name of ["Pixelate", "Blur"] as const) {
  test(`${name}: the warning stays in the cover panel and by the export button`, async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Add region" }).click();
    await page.getByRole("radio", { name }).check();

    const cover = page.getByRole("group", { name: "Cover", exact: true });
    const exportGroup = page.getByRole("group", { name: "Export" });
    await expect(note(cover, warning.en)).toBeVisible();
    await expect(note(exportGroup, warning.en)).toBeVisible();

    // It stays while the strength changes.
    await page.getByRole("slider").fill("70");
    await expect(note(cover, warning.en)).toBeVisible();

    await page.getByLabel("Language").selectOption("pt-BR");
    await expect(
      note(
        page.getByRole("group", { name: "Cobertura", exact: true }),
        warning["pt-BR"],
      ),
    ).toBeVisible();
    await expect(
      note(page.getByRole("group", { name: "Exportar" }), warning["pt-BR"]),
    ).toBeVisible();
  });
}

test("a pixelated region is made of uniform blocks of its own pixels, and nothing else changes", async ({
  page,
}) => {
  const original = await decode(page, png);
  await addRegionWith(page, "Pixelate");
  const result = await exported(page);

  // 40% of the 13 px shorter side is a block of 5, anchored at the region's corner.
  for (let top = region.y; top < region.y + region.height; top += 5) {
    for (let left = region.x; left < region.x + region.width; left += 5) {
      const first = pixel(result, left, top);
      for (
        let y = top;
        y < Math.min(top + 5, region.y + region.height);
        y += 1
      ) {
        for (
          let x = left;
          x < Math.min(left + 5, region.x + region.width);
          x += 1
        ) {
          expect(pixel(result, x, y)).toBe(first);
        }
      }
    }
  }
  expect(pixel(result, 39, 26)).not.toBe(pixel(result, 44, 26));
  expect(changedInside(original, result)).toBeGreaterThan(100);
  expectOutsideUntouched(original, result);
});

test("a blurred region changes only inside the box", async ({ page }) => {
  const original = await decode(page, png);
  await addRegionWith(page, "Blur");
  const result = await exported(page);

  expect(changedInside(original, result)).toBeGreaterThan(20);
  expectOutsideUntouched(original, result);
});

for (const name of ["Pixelate", "Blur"] as const) {
  test(`${name}: the preview and the export are the same pixels`, async ({
    page,
  }) => {
    await addRegionWith(page, name);
    const shown = await preview(page);
    const result = await exported(page);
    expect(inner(shown)).toEqual(inner(result));
  });
}

test("the strength slider changes the block size, per region, as one undo step", async ({
  page,
}) => {
  await addRegionWith(page, "Pixelate");
  const slider = page.getByRole("slider");
  await expect(slider).toHaveValue("40");

  await slider.fill("90");
  // 90% of 13 px is a block of 12: the first 12 columns and rows are one block.
  const shown = await preview(page);
  expect(pixel(shown, 44, 31)).toBe(pixel(shown, 49, 36));

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(slider).toHaveValue("40");
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(slider).toHaveValue("90");
});

test("undo and redo by keyboard work while the strength slider has focus", async ({
  page,
}) => {
  await addRegionWith(page, "Pixelate");
  const slider = page.getByRole("slider");
  await slider.fill("90");
  await slider.focus();
  await page.keyboard.press("Control+z");
  await expect(slider).toHaveValue("40");
  await page.keyboard.press("Control+Shift+z");
  await expect(slider).toHaveValue("90");
});

test("new regions take the chosen effect, and apply to all reaches every region as one undo step", async ({
  page,
}) => {
  await addRegionWith(page, "Blur");
  await page.getByRole("button", { name: "Add region" }).click();
  await expect(page.getByRole("radio", { name: "Blur" })).toBeChecked();
  await expect(page.getByRole("slider")).toHaveValue("40");

  await page.getByRole("radio", { name: "Solid box" }).check();
  await page
    .getByRole("button", { name: "Apply cover to all regions" })
    .click();

  await page.getByRole("radio", { name: "Pixelate" }).check();
  await page.getByRole("slider").fill("60");
  await page
    .getByRole("button", { name: "Apply cover to all regions" })
    .click();
  await page.getByLabel(canvasLabel.en).focus();
  await page.keyboard.press("[");
  await expect(page.getByRole("radio", { name: "Pixelate" })).toBeChecked();
  await expect(page.getByRole("slider")).toHaveValue("60");

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("radio", { name: "Solid box" })).toBeChecked();
  // Region 2 is still pixelated, so only the export warning remains.
  await expect(page.getByRole("note")).toHaveCount(1);
});

test("the effects are chosen by keyboard and have Portuguese names", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Add region" }).click();
  await page.getByRole("radio", { name: "Replacement text" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Pixelate" })).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Blur" })).toBeChecked();

  await page.getByLabel("Language").selectOption("pt-BR");
  await expect(page.getByRole("radio", { name: "Desfoque" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Pixelate" })).toBeVisible();
  await expect(page.getByRole("slider", { name: /Intensidade/ })).toBeVisible();
});
