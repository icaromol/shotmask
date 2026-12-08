import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import {
  canvasLabel,
  drawRegion,
  findSecrets,
  loadViaPicker,
  ocrPng,
} from "./support";

async function expectNoSeriousViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (violation) =>
      violation.impact === "serious" || violation.impact === "critical",
  );
  expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
}

const locales = ["en", "pt-BR"] as const;
const labelBarName = { en: "Label bar", "pt-BR": "Barra de rótulo" };
const hatchName = { en: "Hatch", "pt-BR": "Hachura" };
const schemes = ["light", "dark"] as const;

for (const locale of locales) {
  for (const colorScheme of schemes) {
    test.describe(`${locale}, ${colorScheme}`, () => {
      test.use({ locale, colorScheme });

      test("the landing screen has no serious or critical violations", async ({
        page,
      }) => {
        await page.goto("/");
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await expectNoSeriousViolations(page);
      });

      test("the editor with an image and a region has no serious or critical violations", async ({
        page,
      }) => {
        await page.goto("/");
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await loadViaPicker(page);
        await drawRegion(page, canvasLabel[locale]);
        await expect(page.locator(".count")).not.toHaveText(/\b0$/);
        await expectNoSeriousViolations(page);
      });

      test("the editor with proposed boxes has no serious or critical violations", async ({
        page,
      }) => {
        test.setTimeout(150_000);
        await page.goto("/");
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await loadViaPicker(page, "ocr-sample.png", ocrPng);
        await expectNoSeriousViolations(page);
        // The Portuguese model misreads the @ of the sample's e-mail address.
        await page.locator("#detect-language").selectOption("eng");
        await findSecrets(page);
        await expect(page.locator(".proposals li")).toHaveCount(2);
        await expectNoSeriousViolations(page);

        // One kind off drops its boxes; with none checked, Find is disabled and a notice shows.
        const kinds = page
          .getByRole("group", { name: /^(Look for|Procurar)$/ })
          .getByRole("checkbox");
        await kinds.first().uncheck();
        await expect(page.locator(".proposals li")).toHaveCount(1);
        await expectNoSeriousViolations(page);
        for (const box of await kinds.all()) await box.uncheck();
        await expect(page.locator(".proposals li")).toHaveCount(0);
        await expectNoSeriousViolations(page);
      });

      test("the editor with a label bar selected has no serious or critical violations", async ({
        page,
      }) => {
        await page.goto("/");
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await loadViaPicker(page);
        await drawRegion(page, canvasLabel[locale]);
        await page.getByRole("radio", { name: labelBarName[locale] }).check();
        await expect(page.locator('input[type="text"]')).toBeVisible();
        await expectNoSeriousViolations(page);
      });

      test("the editor with a hatch selected has no serious or critical violations", async ({
        page,
      }) => {
        await page.goto("/");
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await loadViaPicker(page);
        await drawRegion(page, canvasLabel[locale]);
        await page.getByRole("radio", { name: hatchName[locale] }).check();
        await expect(
          page.getByRole("radio", { name: hatchName[locale] }),
        ).toBeChecked();
        await expectNoSeriousViolations(page);
      });
    });
  }
}
