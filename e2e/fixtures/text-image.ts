import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

// Draws black 36px monospace text on white, one line every `step` pixels from y=`top`,
// and writes the PNG next to this file.
export async function writeTextImage(
  file: string,
  lines: string[],
  size: { width: number; height: number; top: number; step: number },
) {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const dataUrl = await page.evaluate(
    ({ text, width, height, top, step }) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas 2D is not available");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
      context.fillStyle = "#000000";
      context.font = "36px monospace";
      context.textBaseline = "top";
      text.forEach((line, index) => {
        context.fillText(line, 30, top + index * step);
      });
      return canvas.toDataURL("image/png");
    },
    { text: lines, ...size },
  );
  await browser.close();

  const target = fileURLToPath(new URL(file, import.meta.url));
  writeFileSync(target, Buffer.from(dataUrl.split(",")[1] ?? "", "base64"));
  console.log(`wrote ${target}`);
}
