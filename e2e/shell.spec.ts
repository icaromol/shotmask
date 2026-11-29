import { expect, test } from "@playwright/test";

test("the shell renders in English by default", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "shotmask" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByLabel("Language")).toHaveValue("en");
});

test.describe("pt-BR browser", () => {
  test.use({ locale: "pt-BR" });

  test("follows the browser language and the manual choice persists", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page.getByLabel("Idioma")).toHaveValue("pt-BR");

    await page.getByLabel("Idioma").selectOption("en");
    await expect(page.getByLabel("Language")).toHaveValue("en");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});
