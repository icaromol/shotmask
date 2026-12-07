import { describe, expect, it } from "vitest";
import type { Operation } from "../ui/operations";
import { coverPixels, type PixelBuffer, parseColor } from "./render";

function buffer(width: number, height: number, value: number): PixelBuffer {
  return {
    width,
    height,
    data: new Uint8ClampedArray(width * height * 4).fill(value),
  };
}

function operation(region: Operation["region"], color: string): Operation {
  return { id: 1, region, cover: { type: "solid", color } };
}

function pixelAt(pixels: PixelBuffer, x: number, y: number): number[] {
  const index = (y * pixels.width + x) * 4;
  return Array.from(pixels.data.slice(index, index + 4));
}

describe("parseColor", () => {
  it("reads black, white and six-digit colours", () => {
    expect(parseColor("#000000")).toEqual([0, 0, 0]);
    expect(parseColor("#ffffff")).toEqual([255, 255, 255]);
    expect(parseColor("#1a2b3c")).toEqual([26, 43, 60]);
  });

  it("expands three-digit colours", () => {
    expect(parseColor("#f0a")).toEqual([255, 0, 170]);
  });
});

describe("coverPixels", () => {
  it("overwrites every pixel of the region with the cover colour", () => {
    const pixels = buffer(8, 6, 17);
    coverPixels(pixels, [
      operation({ x: 2, y: 1, width: 3, height: 2 }, "#ff0000"),
    ]);

    for (let y = 0; y < pixels.height; y += 1) {
      for (let x = 0; x < pixels.width; x += 1) {
        const inside = x >= 2 && x < 5 && y >= 1 && y < 3;
        expect(pixelAt(pixels, x, y)).toEqual(
          inside ? [255, 0, 0, 255] : [17, 17, 17, 17],
        );
      }
    }
  });

  it("writes an opaque black default with no trace of the original", () => {
    const pixels = buffer(4, 4, 200);
    coverPixels(pixels, [
      operation({ x: 0, y: 0, width: 4, height: 4 }, "#000000"),
    ]);

    for (let index = 0; index < pixels.data.length; index += 4) {
      expect(Array.from(pixels.data.slice(index, index + 4))).toEqual([
        0, 0, 0, 255,
      ]);
    }
  });

  it("clips a region that reaches past the image edges", () => {
    const pixels = buffer(3, 3, 9);
    coverPixels(pixels, [
      operation({ x: 2, y: 2, width: 10, height: 10 }, "#ffffff"),
    ]);

    expect(pixelAt(pixels, 2, 2)).toEqual([255, 255, 255, 255]);
    expect(pixelAt(pixels, 1, 1)).toEqual([9, 9, 9, 9]);
  });

  it("applies operations in order", () => {
    const pixels = buffer(2, 1, 0);
    coverPixels(pixels, [
      operation({ x: 0, y: 0, width: 2, height: 1 }, "#000000"),
      operation({ x: 1, y: 0, width: 1, height: 1 }, "#ffffff"),
    ]);

    expect(pixelAt(pixels, 0, 0)).toEqual([0, 0, 0, 255]);
    expect(pixelAt(pixels, 1, 0)).toEqual([255, 255, 255, 255]);
  });

  it("covers each region in its own colour, fully opaque", () => {
    const pixels = buffer(6, 2, 50);
    coverPixels(pixels, [
      { ...operation({ x: 0, y: 0, width: 2, height: 2 }, "#ffffff"), id: 1 },
      { ...operation({ x: 3, y: 0, width: 2, height: 2 }, "#12ab9f"), id: 2 },
    ]);

    for (let y = 0; y < 2; y += 1) {
      for (const x of [0, 1]) {
        expect(pixelAt(pixels, x, y)).toEqual([255, 255, 255, 255]);
      }
      for (const x of [3, 4]) {
        expect(pixelAt(pixels, x, y)).toEqual([18, 171, 159, 255]);
      }
      expect(pixelAt(pixels, 2, y)).toEqual([50, 50, 50, 50]);
      expect(pixelAt(pixels, 5, y)).toEqual([50, 50, 50, 50]);
    }
  });
});
