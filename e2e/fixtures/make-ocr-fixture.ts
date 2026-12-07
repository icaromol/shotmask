// Regenerates e2e/fixtures/ocr-sample.png: black monospace text on white, with a fake
// password line and a fake e-mail address. Run: node e2e/fixtures/make-ocr-fixture.ts
import { writeTextImage } from "./text-image.ts";

await writeTextImage(
  "./ocr-sample.png",
  ["Deploy settings", "password=hunter2", "contact: jane.doe@example.com"],
  { width: 820, height: 240, top: 30, step: 60 },
);
