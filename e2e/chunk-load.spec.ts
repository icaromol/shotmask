import { expect, test } from "@playwright/test";
import { dropPng, loadViaPicker } from "./support";

const EDITOR_CHUNK = "**/assets/editor/*.js";

test("a failed editor download keeps the landing usable and a new drop retries", async ({
  page,
}) => {
  await page.route(EDITOR_CHUNK, (route) => route.abort());
  await page.goto("/");
  await loadViaPicker(page, "first.png");

  await expect(page.getByRole("alert")).toContainText(
    "Could not load the editor",
  );
  await expect(page.locator('input[type="file"]')).toBeAttached();
  await expect(page.locator("canvas.preview")).toHaveCount(0);

  await page.unroute(EDITOR_CHUNK);
  await dropPng(page, "second.png");
  await expect(page.locator("canvas.preview")).toBeVisible();
  await expect(page.locator("figcaption")).toHaveText("second.png");
});

test("a file dropped while the editor downloads is not lost", async ({
  page,
}) => {
  await page.route(EDITOR_CHUNK, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto("/");
  await dropPng(page, "first.png");
  await expect(
    page.getByRole("status").filter({ hasText: "Loading the editor" }),
  ).toBeVisible();

  await dropPng(page, "second.png");
  await expect(page.locator("canvas.preview")).toBeVisible();
  await expect(page.locator("figcaption")).toHaveText("second.png");
});
