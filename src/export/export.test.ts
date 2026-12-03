import { describe, expect, it } from "vitest";
import {
  type Encode,
  EXPORT_FORMATS,
  encodeCanvas,
  exportFileName,
  hasMetadata,
} from "./export";

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function pngChunk(type: string, data: number[] = []): number[] {
  const length = data.length;
  return [
    (length >>> 24) & 0xff,
    (length >>> 16) & 0xff,
    (length >>> 8) & 0xff,
    length & 0xff,
    ...Array.from(type, (character) => character.charCodeAt(0)),
    ...data,
    0,
    0,
    0,
    0,
  ];
}

function png(...chunks: number[][]): Uint8Array {
  return new Uint8Array([...PNG_SIGNATURE, ...chunks.flat()]);
}

function jpegSegment(marker: number, data: number[] = []): number[] {
  const length = data.length + 2;
  return [0xff, marker, (length >>> 8) & 0xff, length & 0xff, ...data];
}

function jpeg(...segments: number[][]): Uint8Array {
  return new Uint8Array([
    0xff,
    0xd8,
    ...segments.flat(),
    ...jpegSegment(0xda),
    0xff,
    0xd9,
  ]);
}

function webpChunk(type: string, data: number[] = []): number[] {
  const length = data.length;
  return [
    ...Array.from(type, (character) => character.charCodeAt(0)),
    length & 0xff,
    (length >>> 8) & 0xff,
    (length >>> 16) & 0xff,
    (length >>> 24) & 0xff,
    ...data,
    ...(length % 2 === 1 ? [0] : []),
  ];
}

function webp(...chunks: number[][]): Uint8Array {
  const body = chunks.flat();
  const size = 4 + body.length;
  return new Uint8Array([
    0x52,
    0x49,
    0x46,
    0x46,
    size & 0xff,
    (size >>> 8) & 0xff,
    (size >>> 16) & 0xff,
    (size >>> 24) & 0xff,
    0x57,
    0x45,
    0x42,
    0x50,
    ...body,
  ]);
}

describe("EXPORT_FORMATS", () => {
  it("uses 0.92 for JPEG and WebP and keeps PNG lossless", () => {
    expect(EXPORT_FORMATS.jpeg.quality).toBe(0.92);
    expect(EXPORT_FORMATS.webp.quality).toBe(0.92);
    expect(EXPORT_FORMATS.png.quality).toBeUndefined();
    expect(EXPORT_FORMATS.png.mime).toBe("image/png");
    expect(EXPORT_FORMATS.jpeg.extension).toBe("jpg");
    expect(EXPORT_FORMATS.webp.extension).toBe("webp");
  });
});

describe("exportFileName", () => {
  it("adds the redacted suffix and the format extension", () => {
    expect(exportFileName("screenshot.png", "png")).toBe(
      "screenshot-redacted.png",
    );
    expect(exportFileName("photo.jpeg", "jpeg")).toBe("photo-redacted.jpg");
    expect(exportFileName("capture.webp", "webp")).toBe(
      "capture-redacted.webp",
    );
  });

  it("falls back to image when the name is empty", () => {
    expect(exportFileName("   ", "png")).toBe("image-redacted.png");
    expect(exportFileName("", "jpeg")).toBe("image-redacted.jpg");
  });
});

describe("encodeCanvas", () => {
  it("passes the MIME type and the default quality to the encoder", async () => {
    const calls: Array<[string, number | undefined]> = [];
    const encode: Encode = async (type, quality) => {
      calls.push([type, quality]);
      return new Blob();
    };

    await encodeCanvas({} as HTMLCanvasElement, "png", encode);
    await encodeCanvas({} as HTMLCanvasElement, "jpeg", encode);
    await encodeCanvas({} as HTMLCanvasElement, "webp", encode);

    expect(calls).toEqual([
      ["image/png", undefined],
      ["image/jpeg", 0.92],
      ["image/webp", 0.92],
    ]);
  });
});

describe("hasMetadata", () => {
  it("accepts clean PNG, JPEG and WebP files", () => {
    expect(
      hasMetadata(png(pngChunk("IHDR"), pngChunk("IDAT"), pngChunk("IEND"))),
    ).toBe(false);
    expect(hasMetadata(jpeg(jpegSegment(0xe0, [0x4a, 0x46, 0x49, 0x46])))).toBe(
      false,
    );
    expect(hasMetadata(webp(webpChunk("VP8 ")))).toBe(false);
  });

  it("finds EXIF and text metadata in PNG chunks", () => {
    expect(
      hasMetadata(
        png(pngChunk("IHDR"), pngChunk("tEXt", [1, 2]), pngChunk("IEND")),
      ),
    ).toBe(true);
    expect(hasMetadata(png(pngChunk("eXIf", [1]), pngChunk("IEND")))).toBe(
      true,
    );
  });

  it("finds EXIF, XMP and comment segments in JPEG", () => {
    expect(hasMetadata(jpeg(jpegSegment(0xe1, [0x45, 0x78, 0x69, 0x66])))).toBe(
      true,
    );
    expect(hasMetadata(jpeg(jpegSegment(0xed)))).toBe(true);
    expect(hasMetadata(jpeg(jpegSegment(0xfe)))).toBe(true);
  });

  it("finds EXIF and XMP chunks in WebP", () => {
    expect(hasMetadata(webp(webpChunk("VP8X"), webpChunk("EXIF", [1])))).toBe(
      true,
    );
    expect(hasMetadata(webp(webpChunk("XMP ", [1, 2])))).toBe(true);
  });

  it("ignores data that is not an image", () => {
    expect(hasMetadata(new Uint8Array([1, 2, 3, 4]))).toBe(false);
  });
});
