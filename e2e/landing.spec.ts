import { expect, test } from "@playwright/test";

test("the landing shows the hero and translates to pt-BR", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      level: 2,
      name: "Hide secrets in screenshots, on your device",
    }),
  ).toBeVisible();
  await expect(
    page.getByText("In development: loading an image and marking regions work"),
  ).toBeVisible();

  await page.getByLabel("Language").selectOption("pt-BR");

  await expect(
    page.getByRole("heading", {
      level: 2,
      name: "Esconda segredos em capturas de tela, no seu dispositivo",
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Em desenvolvimento: carregar uma imagem e marcar regiões"),
  ).toBeVisible();
});

test("the theme switch marks the document dark and persists", async ({
  page,
}) => {
  await page.goto("/");

  await page.getByLabel("Theme").selectOption("dark");
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByLabel("Theme")).toHaveValue("dark");
});
