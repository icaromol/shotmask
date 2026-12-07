import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Locator, type Page, test } from "@playwright/test";

const png = readFileSync(
  fileURLToPath(new URL("./fixtures/sample.png", import.meta.url)),
);

async function tabTo(page: Page, target: Locator) {
  for (let presses = 0; presses < 40; presses += 1) {
    const focused = await target
      .evaluate((element) => element === document.activeElement)
      .catch(() => false);
    if (focused) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Could not reach the target with the Tab key");
}

test("loads and exports using only the keyboard", async ({ page }) => {
  await page.goto("/");

  const chooserStarted = page.waitForEvent("filechooser");
  await tabTo(
    page,
    page.getByRole("button", { name: "Drop an image or choose a file" }),
  );
  await page.keyboard.press("Enter");
  const chooser = await chooserStarted;
  await chooser.setFiles({
    name: "sample.png",
    mimeType: "image/png",
    buffer: png,
  });

  await expect(page.getByLabel("Image to mark regions on")).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Redo" })).toBeDisabled();

  const downloadStarted = page.waitForEvent("download");
  await tabTo(page, page.getByRole("button", { name: "Download image" }));
  await page.keyboard.press("Enter");
  const download = await downloadStarted;
  expect(download.suggestedFilename()).toBe("sample-redacted.png");
});
