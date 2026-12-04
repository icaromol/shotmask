import type { Operation, Region } from "../ui/operations";

export interface PixelBuffer {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export type Rgb = [number, number, number];

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function parseColor(color: string): Rgb {
  const match = HEX.exec(color);
  if (!match) throw new Error(`Unsupported cover colour: ${color}`);
  const hex = match[1] ?? "";
  if (hex.length === 3) {
    const red = hex.slice(0, 1);
    const green = hex.slice(1, 2);
    const blue = hex.slice(2, 3);
    return [
      Number.parseInt(red + red, 16),
      Number.parseInt(green + green, 16),
      Number.parseInt(blue + blue, 16),
    ];
  }
  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
  ];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function clipped(region: Region, width: number, height: number): Region {
  const x = clamp(Math.round(region.x), 0, width);
  const y = clamp(Math.round(region.y), 0, height);
  return {
    x,
    y,
    width: clamp(Math.round(region.width), 0, width - x),
    height: clamp(Math.round(region.height), 0, height - y),
  };
}

export function coverPixels(
  pixels: PixelBuffer,
  operations: Operation[],
): PixelBuffer {
  const { data, width, height } = pixels;
  for (const operation of operations) {
    const [red, green, blue] = parseColor(operation.cover.color);
    const region = clipped(operation.region, width, height);
    const right = region.x + region.width;
    const bottom = region.y + region.height;
    for (let y = region.y; y < bottom; y += 1) {
      for (let x = region.x; x < right; x += 1) {
        const index = (y * width + x) * 4;
        data[index] = red;
        data[index + 1] = green;
        data[index + 2] = blue;
        data[index + 3] = 255;
      }
    }
  }
  return pixels;
}

export function renderToCanvas(
  canvas: HTMLCanvasElement,
  bitmap: ImageBitmap,
  operations: Operation[],
): CanvasRenderingContext2D {
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The 2D canvas is not available");
  context.drawImage(bitmap, 0, 0);
  if (operations.length > 0) {
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    coverPixels(image, operations);
    context.putImageData(image, 0, 0);
  }
  return context;
}
