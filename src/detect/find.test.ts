import { describe, expect, it } from "vitest";
import type { OcrResult, OcrWord } from "../ocr/types";
import { foundInText } from "./find";

function line(words: [string, number, number][], y: number): OcrResult {
  let offset = 0;
  const made: OcrWord[] = words.map(([text, x, width]) => {
    const word = {
      text,
      confidence: 90,
      offset,
      bbox: { x, y, width, height: 20 },
    };
    offset += text.length + 1;
    return word;
  });
  const text = words.map(([word]) => word).join(" ");
  return {
    text,
    words: made,
    lines: [
      {
        text,
        offset: 0,
        bbox: made[0]?.bbox ?? { x: 0, y, width: 0, height: 0 },
        words: made,
      },
    ],
  };
}

describe("foundInText", () => {
  const bounds = { width: 400, height: 100 };

  it("maps a password line to a padded box with its category", () => {
    const result = line(
      [
        ["login", 10, 50],
        ["password=hunter2", 70, 200],
      ],
      30,
    );
    expect(foundInText(result, bounds)).toEqual([
      { category: "password", box: { x: 67, y: 27, width: 206, height: 26 } },
    ]);
  });

  it("keeps the padded box inside the image", () => {
    const result = line([["password=hunter2", 2, 396]], 1);
    const [found] = foundInText(result, bounds);
    expect(found?.box).toEqual({ x: 0, y: 0, width: 400, height: 24 });
  });

  it("finds nothing in ordinary text", () => {
    expect(
      foundInText(
        line(
          [
            ["hello", 0, 40],
            ["world", 50, 40],
          ],
          10,
        ),
        bounds,
      ),
    ).toEqual([]);
  });
});
