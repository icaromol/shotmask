import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { type Results, writeReport } from "./report.ts";
import { HARNESS, type Mode, runCorpus } from "./run.ts";
import { failures, type Thresholds, type Truth } from "./score.ts";

const dir = new URL("./generated/", import.meta.url).pathname;
// Kept apart from the corpus, which the generator wipes, so the models compared survive a rerun.
const resultsDir = new URL("./results/", import.meta.url).pathname;
const models = new URL("../src/ocr/models/", import.meta.url).pathname;

// OCR_MODEL_DIR=<dir with eng.traineddata and por.traineddata> OCR_MODEL_LABEL=tessdata
// measures another model with the same app, by answering the model requests from that
// directory. Without them the files the app ships are measured.
const label = process.env.OCR_MODEL_LABEL ?? "tessdata_fast";
const override = process.env.OCR_MODEL_DIR;

test("measure the OCR over the generated corpus", async ({ page }) => {
  const truths = readdirSync(dir)
    .filter((name) => name.endsWith(".json") && !name.startsWith("results-"))
    .sort()
    .map((name) => JSON.parse(readFileSync(`${dir}${name}`, "utf8")) as Truth);
  expect(truths.length, "run `node corpus/generate.ts` first").toBeGreaterThan(
    0,
  );

  const served = { eng: Buffer.alloc(0), por: Buffer.alloc(0) };
  for (const language of ["eng", "por"] as const) {
    served[language] = override
      ? gzipSync(readFileSync(`${override}/${language}.traineddata`), {
          level: 9,
        })
      : readFileSync(`${models}${language}.traineddata.gz`);
  }
  if (override) {
    await page.route("**/*.traineddata.gz", (route) => {
      const language = route.request().url().includes("/por.") ? "por" : "eng";
      return route.fulfill({
        body: served[language],
        contentType: "application/gzip",
      });
    });
  }
  await page.goto(HARNESS);

  const modes = {} as Results["modes"];
  for (const mode of ["matched", "both"] as Mode[]) {
    modes[mode] = await runCorpus(page, dir, truths, mode);
  }
  const results: Results = {
    label,
    modelBytes: { eng: served.eng.length, por: served.por.length },
    modes,
  };
  mkdirSync(resultsDir, { recursive: true });
  writeFileSync(`${resultsDir}results-${label}.json`, JSON.stringify(results));
  writeReport(
    dir,
    resultsDir,
    new URL("../docs/ocr-accuracy.md", import.meta.url).pathname,
  );

  if (!override) {
    const thresholds = JSON.parse(
      readFileSync(new URL("./thresholds.json", import.meta.url), "utf8"),
    ) as { full: Thresholds };
    const { summarize } = await import("./score.ts");
    expect(failures(summarize(modes.matched.images), thresholds.full)).toEqual(
      [],
    );
  }
});
