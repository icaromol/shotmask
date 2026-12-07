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
    page.getByText(
      "In development: finding secrets, credentials and common personal data with OCR works",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: "What people hide" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 3, name: "An API key in a bug report" }),
  ).toBeVisible();

  await page.getByLabel("Language").selectOption("pt-BR");

  await expect(
    page.getByRole("heading", {
      level: 2,
      name: "Esconda segredos em capturas de tela, no seu dispositivo",
    }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Em desenvolvimento: encontrar segredos, credenciais e dados pessoais comuns com OCR funciona",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: "O que as pessoas escondem" }),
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
