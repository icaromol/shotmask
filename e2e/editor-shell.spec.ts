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
  await expect(page.getByLabel("Image to mark regions on")).toBeVisible();
}

async function boxes(page: Page) {
  const controls = await page.getByRole("complementary").boundingBox();
  const stage = await page.getByRole("main").boundingBox();
  if (!controls || !stage) throw new Error("The editor shell has no boxes");
  return { controls, stage };
}

async function columns(page: Page) {
  const template = await page
    .getByRole("main")
    .evaluate(
      (element) =>
        getComputedStyle(element.parentElement as HTMLElement)
          .gridTemplateColumns,
    );
  return template.split(" ").filter(Boolean);
}

test("desktop shows the controls and the stage in two columns", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await loadImage(page);

  const { controls, stage } = await boxes(page);
  expect(controls.x + controls.width).toBeLessThan(stage.x);
  expect(Math.abs(controls.y - stage.y)).toBeLessThanOrEqual(1);
  expect(await columns(page)).toHaveLength(2);

  await expect(page.getByRole("group", { name: "Image" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Regions" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Cover" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Export" })).toBeVisible();
});

test("mobile shows one column with the stage before the controls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await loadImage(page);

  const { controls, stage } = await boxes(page);
  expect(stage.y).toBeLessThan(controls.y);
  expect(Math.abs(stage.x - controls.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(stage.width - controls.width)).toBeLessThanOrEqual(1);
  expect(await columns(page)).toHaveLength(1);
});

test("the layout switches exactly at 900px", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await loadImage(page);
  expect(await columns(page)).toHaveLength(2);

  await page.setViewportSize({ width: 899, height: 900 });
  await expect.poll(() => columns(page).then((c) => c.length)).toBe(1);
  const { controls, stage } = await boxes(page);
  expect(stage.y).toBeLessThan(controls.y);
});

test("the editor only offers the tools that work today", async ({ page }) => {
  await loadImage(page);

  const groups = page.getByRole("group");
  await expect(groups).toHaveCount(7);
  await expect(page.getByRole("group", { name: "Detection" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Text to hide" })).toBeVisible();
  const covers = page.getByRole("radiogroup", { name: "Cover type" });
  await expect(covers.getByRole("radio")).toHaveCount(6);
  await expect(covers.getByRole("radio", { name: "Solid box" })).toBeChecked();
  await expect(covers.getByRole("radio", { name: "Label bar" })).toBeVisible();
  await expect(covers.getByRole("radio", { name: "Hatch" })).toBeVisible();
  await expect(
    covers.getByRole("radio", { name: "Replacement text" }),
  ).toBeVisible();

  await expect(covers.getByRole("radio", { name: "Pixelate" })).toBeVisible();
  await expect(covers.getByRole("radio", { name: "Blur" })).toBeVisible();
  await expect(
    covers.getByRole("radio", { name: "Pixelate" }),
  ).not.toBeChecked();
  await expect(covers.getByRole("radio", { name: "Blur" })).not.toBeChecked();

  await expect(
    page.getByRole("button", { name: "Download image" }),
  ).toBeVisible();
  await expect(page.getByLabel("Format")).toBeVisible();
});

test("dragging a file shows the full-viewport drop overlay", async ({
  page,
}) => {
  const viewport = page.viewportSize() ?? { width: 1280, height: 720 };
  await loadImage(page);

  await page.dispatchEvent("body", "dragenter", {
    dataTransfer: await page.evaluateHandle(() => new DataTransfer()),
  });

  const overlay = page.getByText("Drop the image to load it");
  await expect(overlay).toBeVisible();
  const box = await overlay.boundingBox();
  if (!box) throw new Error("The drop overlay has no box");
  expect(box.x).toBeLessThanOrEqual(1);
  expect(box.y).toBeLessThanOrEqual(1);
  expect(box.width).toBeGreaterThanOrEqual(viewport.width - 1);
  expect(box.height).toBeGreaterThanOrEqual(viewport.height - 1);
});
