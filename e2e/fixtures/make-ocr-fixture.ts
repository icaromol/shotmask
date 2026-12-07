// Regenerates e2e/fixtures/ocr-sample.png: black monospace text on white, with a fake
// password line and a fake e-mail address. Run: node e2e/fixtures/make-ocr-fixture.ts
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const lines = [
  "Deploy settings",
  "password=hunter2",
  "contact: jane.doe@example.com",
];

const browser = await chromium.launch();
const page = await browser.newPage();
const dataUrl = await page.evaluate((text) => {
  const canvas = document.createElement("canvas");
  canvas.width = 820;
  canvas.height = 240;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D is not available");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000000";
  context.font = "36px monospace";
  context.textBaseline = "top";
  text.forEach((line, index) => {
    context.fillText(line, 30, 30 + index * 60);
  });
  return canvas.toDataURL("image/png");
}, lines);
await browser.close();

const target = fileURLToPath(new URL("./ocr-sample.png", import.meta.url));
writeFileSync(target, Buffer.from(dataUrl.split(",")[1] ?? "", "base64"));
console.log(`wrote ${target}`);
