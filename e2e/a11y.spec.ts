import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const png = readFileSync(
  fileURLToPath(new URL("./fixtures/sample.png", import.meta.url)),
);

async function expectNoSeriousViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (violation) =>
      violation.impact === "serious" || violation.impact === "critical",
  );
  expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
}

async function loadAndMark(page: Page, canvasLabel: string) {
  await page.setInputFiles('input[type="file"]', {
    name: "sample.png",
    mimeType: "image/png",
    buffer: png,
  });
  const canvas = page.getByLabel(canvasLabel);
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  if (!box) throw new Error("The image canvas has no box");
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y + 40, { steps: 5 });
  await page.mouse.up();
}

test("the main screen has no serious accessibility violations in English", async ({
  page,
}) => {
  await page.goto("/");
  await expectNoSeriousViolations(page);

  await loadAndMark(page, "Image to mark regions on");
  await expectNoSeriousViolations(page);
});

test.describe("pt-BR", () => {
  test.use({ locale: "pt-BR" });

  test("the main screen has no serious accessibility violations in Portuguese", async ({
    page,
  }) => {
    await page.goto("/");
    await expectNoSeriousViolations(page);

    await loadAndMark(page, "Imagem para marcar regiões");
    await expectNoSeriousViolations(page);
  });
});
