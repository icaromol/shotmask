// Renders the corpus: one image and one ground-truth JSON per case.
//   node corpus/generate.ts            all cases into corpus/generated/ (git-ignored)
//   node corpus/generate.ts --subset   only the small committed set into corpus/subset/
// Text is rendered by Chromium with the system fonts named in cases.ts, so a machine with
// other fonts draws other pixels; the committed set is what CI measures.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { buildCases, renderCase } from "./cases.ts";
import type { Truth } from "./score.ts";

// The ground truth is committed: split each secret so scanners do not flag it (see TruthSecret).
const HEAD = 6;
const subset = process.argv.includes("--subset");
const out = fileURLToPath(
  new URL(subset ? "./subset/" : "./generated/", import.meta.url),
);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const shotPage = await browser.newPage({
  viewport: { width: 2400, height: 1600 },
});
const degradePage = await browser.newPage();

// Resamples with the canvas, then encodes as JPEG when asked: the artefacts of a real export.
async function degrade(png: Buffer, scale: number, jpeg: number | undefined) {
  const dataUrl = await degradePage.evaluate(
    async ({ base64, scale, jpeg }) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes]));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas 2D is not available");
      context.imageSmoothingQuality = "high";
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return jpeg === undefined
        ? canvas.toDataURL("image/png")
        : canvas.toDataURL("image/jpeg", jpeg / 100);
    },
    { base64: png.toString("base64"), scale, jpeg },
  );
  return Buffer.from(dataUrl.split(",")[1] ?? "", "base64");
}

const round = (n: number) => Math.round(n * 10) / 10;

let count = 0;
for (const c of buildCases()) {
  if (subset && !c.subset) continue;
  const { html, secrets } = renderCase(c);
  await shotPage.setContent(html);
  await shotPage.evaluate(() => document.fonts.ready);
  const measured = await shotPage.evaluate(() => {
    const shot = document.getElementById("shot");
    if (!shot) throw new Error("No #shot element");
    const origin = shot.getBoundingClientRect();
    const boxes = [...document.querySelectorAll("[data-secret]")].map((el) =>
      [...el.getClientRects()].map((r) => ({
        x: r.left - origin.left,
        y: r.top - origin.top,
        width: r.width,
        height: r.height,
      })),
    );
    return {
      width: Math.ceil(origin.width),
      height: Math.ceil(origin.height),
      boxes,
    };
  });
  const png = await shotPage.screenshot({
    type: "png",
    clip: { x: 0, y: 0, width: measured.width, height: measured.height },
  });
  const { jpeg, scale = 1 } = c.variant;
  const degraded =
    jpeg === undefined && scale === 1 ? png : await degrade(png, scale, jpeg);
  const extension = jpeg === undefined ? "png" : "jpg";
  const factor = Math.round(measured.width * scale) / measured.width;
  const truth: Truth = {
    id: c.id,
    scene: c.scene,
    language: c.lang,
    theme: c.variant.theme,
    fonts: `${c.variant.mono} / ${c.variant.text}`,
    fontSize: c.variant.size,
    degradation: { jpeg, scale },
    image: `${c.id}.${extension}`,
    width: Math.round(measured.width * scale),
    height: Math.round(measured.height * scale),
    secrets: secrets.map((secret, i) => ({
      category: secret.category,
      text: [secret.text.slice(0, HEAD), secret.text.slice(HEAD)],
      boxes: (measured.boxes[i] ?? []).map((b) => ({
        x: round(b.x * factor),
        y: round(b.y * factor),
        width: round(b.width * factor),
        height: round(b.height * factor),
      })),
    })),
  };
  writeFileSync(`${out}${c.id}.${extension}`, degraded);
  writeFileSync(`${out}${c.id}.json`, `${JSON.stringify(truth, null, 2)}\n`);
  count += 1;
}
await browser.close();
console.log(`wrote ${count} cases to ${out}`);
