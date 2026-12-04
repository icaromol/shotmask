import { describe, expect, it } from "vitest";
import { hasMetadata } from "../testing/metadata-inspector";
import {
  type Encode,
  EXPORT_FORMATS,
  encodeCanvas,
  exportFileName,
  stripMetadata,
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

function png(...chunks: number[][]): Uint8Array<ArrayBuffer> {
  return new Uint8Array([...PNG_SIGNATURE, ...chunks.flat()]);
}

function jpegSegment(marker: number, data: number[] = []): number[] {
  const length = data.length + 2;
  return [0xff, marker, (length >>> 8) & 0xff, length & 0xff, ...data];
}

function jpeg(...segments: number[][]): Uint8Array<ArrayBuffer> {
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

function webp(...chunks: number[][]): Uint8Array<ArrayBuffer> {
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

  it("finds EXIF, ICC, XMP and comment segments in JPEG", () => {
    expect(hasMetadata(jpeg(jpegSegment(0xe1, [0x45, 0x78, 0x69, 0x66])))).toBe(
      true,
    );
    expect(hasMetadata(jpeg(jpegSegment(0xe2)))).toBe(true);
    expect(hasMetadata(jpeg(jpegSegment(0xed)))).toBe(true);
    expect(hasMetadata(jpeg(jpegSegment(0xfe)))).toBe(true);
  });

  it("finds EXIF, XMP and ICC chunks in WebP", () => {
    expect(hasMetadata(webp(webpChunk("VP8X"), webpChunk("EXIF", [1])))).toBe(
      true,
    );
    expect(hasMetadata(webp(webpChunk("XMP ", [1, 2])))).toBe(true);
    expect(hasMetadata(webp(webpChunk("VP8X"), webpChunk("ICCP", [1])))).toBe(
      true,
    );
  });

  it("ignores data that is not an image", () => {
    expect(hasMetadata(new Uint8Array([1, 2, 3, 4]))).toBe(false);
  });
});

describe("stripMetadata", () => {
  it("removes JPEG APP2 and comment segments and keeps APP0", async () => {
    const input = jpeg(
      jpegSegment(0xe0, [0x4a, 0x46, 0x49, 0x46]),
      jpegSegment(0xe2, [0x49, 0x43, 0x43]),
      jpegSegment(0xfe, [1, 2, 3]),
    );
    const output = new Uint8Array(
      await (await stripMetadata(new Blob([input]), "jpeg")).arrayBuffer(),
    );
    expect(hasMetadata(output)).toBe(false);
    expect(Array.from(output.slice(0, 4))).toEqual([0xff, 0xd8, 0xff, 0xe0]);
  });

  it("removes the WebP ICCP chunk and clears the VP8X ICC flag", async () => {
    const input = webp(
      webpChunk("VP8X", [0x2c, 0, 0, 0]),
      webpChunk("ICCP", [1, 2]),
      webpChunk("VP8 "),
    );
    const output = new Uint8Array(
      await (await stripMetadata(new Blob([input]), "webp")).arrayBuffer(),
    );
    expect(hasMetadata(output)).toBe(false);
    expect(String.fromCharCode(...output.slice(0, 4))).toBe("RIFF");
    expect(output[20]).toBe(0);
  });

  it("returns PNG blobs unchanged", async () => {
    const input = new Blob([
      png(pngChunk("IHDR"), pngChunk("IDAT"), pngChunk("IEND")),
    ]);
    await expect(stripMetadata(input, "png")).resolves.toBe(input);
  });
});
