import { describe, expect, it } from "vitest";
import {
  firstFile,
  firstImageFile,
  ImageLoadError,
  loadImage,
} from "./load-image";

function bitmap(width: number, height: number): ImageBitmap {
  return { width, height } as ImageBitmap;
}

function file(name: string, type: string): File {
  return new File(["x"], name, { type });
}

function dataTransfer(
  files: File[],
  items: Array<{
    kind: string;
    type: string;
    getAsFile: () => File | null;
  }> = [],
): DataTransfer {
  return { files, items } as unknown as DataTransfer;
}

describe("loadImage", () => {
  it("decodes the blob into one bitmap and keeps the file name", async () => {
    const image = await loadImage(file("cat.png", "image/png"), "cat.png", {
      decode: async () => bitmap(100, 50),
      max: 4096,
    });
    expect(image.bitmap.width).toBe(100);
    expect(image.name).toBe("cat.png");
    expect(image.tooLarge).toBe(false);
  });

  it("falls back to a generic name when the file has none", async () => {
    const image = await loadImage(file("", "image/png"), "  ", {
      decode: async () => bitmap(1, 1),
      max: 4096,
    });
    expect(image.name).toBe("image");
  });

  it("throws ImageLoadError when the browser cannot decode the file", async () => {
    const attempt = loadImage(file("notes.txt", "text/plain"), "notes.txt", {
      decode: async () => {
        throw new Error("not an image");
      },
      max: 4096,
    });
    await expect(attempt).rejects.toBeInstanceOf(ImageLoadError);
  });

  it("flags an image wider or taller than the texture limit", async () => {
    const wide = await loadImage(file("a.png", "image/png"), "a.png", {
      decode: async () => bitmap(5000, 100),
      max: 4096,
    });
    const tall = await loadImage(file("b.png", "image/png"), "b.png", {
      decode: async () => bitmap(100, 5000),
      max: 4096,
    });
    expect(wide.tooLarge).toBe(true);
    expect(tall.tooLarge).toBe(true);
  });

  it("does not flag when the limit is unknown", async () => {
    const image = await loadImage(file("a.png", "image/png"), "a.png", {
      decode: async () => bitmap(10000, 10000),
      max: 0,
    });
    expect(image.tooLarge).toBe(false);
  });
});

describe("firstFile", () => {
  it("returns the first file whatever its type", () => {
    const chosen = file("notes.txt", "text/plain");
    expect(firstFile(dataTransfer([chosen]))).toBe(chosen);
  });

  it("returns null when there is no transfer or no file", () => {
    expect(firstFile(null)).toBeNull();
    expect(firstFile(dataTransfer([]))).toBeNull();
  });
});

describe("firstImageFile", () => {
  it("skips files that are not images", () => {
    const text = file("notes.txt", "text/plain");
    const image = file("cat.png", "image/png");
    expect(firstImageFile(dataTransfer([text, image]))).toBe(image);
  });

  it("falls back to clipboard items", () => {
    const image = file("paste.png", "image/png");
    const items = [{ kind: "file", type: "image/png", getAsFile: () => image }];
    expect(firstImageFile(dataTransfer([], items))).toBe(image);
  });

  it("returns null when nothing is an image", () => {
    expect(
      firstImageFile(dataTransfer([file("a.txt", "text/plain")])),
    ).toBeNull();
    expect(firstImageFile(null)).toBeNull();
  });
});
