import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";

// The pinned hashes are the ones in models/NOTICE.txt (tessdata_fast).
const pinned = {
  eng: "7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2",
  por: "c4932b937207a9514b7514d518b931a99938c02a28a5a5a553f8599ed58b7deb",
};

describe("language data", () => {
  for (const [language, sha256] of Object.entries(pinned)) {
    it(`${language}.traineddata.gz holds the pinned tessdata_fast model`, () => {
      const gz = readFileSync(
        new URL(`./src/ocr/models/${language}.traineddata.gz`, import.meta.url),
      );
      const hash = createHash("sha256").update(gunzipSync(gz)).digest("hex");
      expect(hash).toBe(sha256);
    });
  }

  it("is credited in NOTICE.txt", () => {
    const notice = readFileSync(
      new URL("./src/ocr/models/NOTICE.txt", import.meta.url),
      "utf8",
    );
    for (const sha256 of Object.values(pinned)) {
      expect(notice).toContain(sha256);
    }
  });
});
