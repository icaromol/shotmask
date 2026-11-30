import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

const png = readFileSync(
  fileURLToPath(new URL("./fixtures/sample.png", import.meta.url)),
);

async function expectImageVisible(page: Page, name: string) {
  const canvas = page.locator("canvas.preview");
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute("width", "96");
  await expect(canvas).toHaveAttribute("height", "64");
  await expect(page.locator("figcaption")).toHaveText(name);
}

async function dropPng(page: Page, name: string) {
  const dataTransfer = await page.evaluateHandle(
    ({ base64, fileName }) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const file = new File([bytes], fileName, { type: "image/png" });
      const transfer = new DataTransfer();
      transfer.items.add(file);
      return transfer;
    },
    { base64: png.toString("base64"), fileName: name },
  );
  await page.dispatchEvent("body", "drop", { dataTransfer });
}

async function pastePng(page: Page, name: string) {
  await page.evaluate(
    ({ base64, fileName }) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const file = new File([bytes], fileName, { type: "image/png" });
      const transfer = new DataTransfer();
      transfer.items.add(file);
      const event = new ClipboardEvent("paste");
      Object.defineProperty(event, "clipboardData", { value: transfer });
      window.dispatchEvent(event);
    },
    { base64: png.toString("base64"), fileName: name },
  );
}

test("the file picker loads an image and shows its name", async ({ page }) => {
  await page.goto("/");
  await page.setInputFiles('input[type="file"]', {
    name: "picked.png",
    mimeType: "image/png",
    buffer: png,
  });
  await expectImageVisible(page, "picked.png");
});

test("dropping an image on the page loads it", async ({ page }) => {
  await page.goto("/");
  await dropPng(page, "dropped.png");
  await expectImageVisible(page, "dropped.png");
});

test("pasting an image loads it", async ({ page }) => {
  await page.goto("/");
  await pastePng(page, "pasted.png");
  await expectImageVisible(page, "pasted.png");
});

test("a non-image file shows an error and the app stays usable", async ({
  page,
}) => {
  await page.goto("/");
  await page.setInputFiles('input[type="file"]', {
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("hello"),
  });
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.locator("canvas.preview")).toHaveCount(0);

  await page.setInputFiles('input[type="file"]', {
    name: "picked.png",
    mimeType: "image/png",
    buffer: png,
  });
  await expectImageVisible(page, "picked.png");
});

test.describe("pt-BR", () => {
  test.use({ locale: "pt-BR" });

  test("shows the error in Portuguese", async ({ page }) => {
    await page.goto("/");
    await page.setInputFiles('input[type="file"]', {
      name: "notas.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("ola"),
    });
    await expect(page.getByRole("alert")).toHaveText(
      /não é uma imagem que o seu navegador consegue abrir/,
    );
  });
});
