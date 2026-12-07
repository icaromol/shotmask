import type { LabelCover, Operation, Region } from "../ui/operations";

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

export interface TextRenderer {
  measure(text: string, size: number): number;
  // RGBA of a width x height box with the text centred in it; the alpha is the coverage.
  mask(
    text: string,
    size: number,
    width: number,
    height: number,
  ): Uint8ClampedArray;
}

const FONT_FAMILY = "system-ui, sans-serif";
const LINE_HEIGHT = 1.15;
const REFERENCE_SIZE = 100;

// Below this a label cannot be read, so the bar is drawn without it.
export const MIN_LABEL_FONT_SIZE = 8;

function font(size: number): string {
  return `bold ${size}px ${FONT_FAMILY}`;
}

let scratch: CanvasRenderingContext2D | undefined;

function scratchContext(): CanvasRenderingContext2D {
  if (!scratch) {
    const context = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("The 2D canvas is not available");
    scratch = context;
  }
  return scratch;
}

export const canvasText: TextRenderer = {
  measure(text, size) {
    const context = scratchContext();
    context.font = font(size);
    return context.measureText(text).width;
  },
  mask(text, size, width, height) {
    const context = scratchContext();
    context.canvas.width = width;
    context.canvas.height = height;
    context.font = font(size);
    context.fillStyle = "#ffffff";
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    const metrics = context.measureText(text);
    const baseline =
      height / 2 +
      (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
    context.fillText(text, width / 2, baseline);
    return context.getImageData(0, 0, width, height).data;
  },
};

// Black or white, whichever contrasts more with the bar (WCAG relative luminance).
export function textColorFor(color: string): string {
  const [red, green, blue] = parseColor(color).map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance > 0.179 ? "#000000" : "#ffffff";
}

// One line that fits the box with a margin; 0 when the text would be too small to read.
export function labelFontSize(
  text: string,
  box: { width: number; height: number },
  measure: TextRenderer["measure"],
): number {
  if (text === "") return 0;
  const margin = Math.round(box.height * 0.1);
  const width = box.width - 2 * margin;
  const height = box.height - 2 * margin;
  if (width <= 0 || height <= 0) return 0;
  const perPixel = measure(text, REFERENCE_SIZE) / REFERENCE_SIZE;
  const size = Math.floor(Math.min(height / LINE_HEIGHT, width / perPixel));
  return size >= MIN_LABEL_FONT_SIZE ? size : 0;
}

function labelMask(
  cover: LabelCover,
  region: Region,
  text: TextRenderer,
): Uint8ClampedArray | undefined {
  const label = cover.text.trim();
  const size = labelFontSize(label, region, text.measure);
  if (size === 0) return undefined;
  return text.mask(label, size, region.width, region.height);
}

function mix(bar: number, ink: number, coverage: number): number {
  return Math.round(bar + ((ink - bar) * coverage) / 255);
}

export function coverPixels(
  pixels: PixelBuffer,
  operations: Operation[],
  text: TextRenderer = canvasText,
): PixelBuffer {
  const { data, width, height } = pixels;
  for (const operation of operations) {
    const { cover } = operation;
    const [red, green, blue] = parseColor(cover.color);
    const region = clipped(operation.region, width, height);
    const mask =
      cover.type === "label" ? labelMask(cover, region, text) : undefined;
    const [inkRed, inkGreen, inkBlue] = mask
      ? parseColor(textColorFor(cover.color))
      : [red, green, blue];
    const right = region.x + region.width;
    const bottom = region.y + region.height;
    for (let y = region.y; y < bottom; y += 1) {
      for (let x = region.x; x < right; x += 1) {
        const index = (y * width + x) * 4;
        const coverage =
          mask?.[((y - region.y) * region.width + (x - region.x)) * 4 + 3] ?? 0;
        data[index] = mix(red, inkRed, coverage);
        data[index + 1] = mix(green, inkGreen, coverage);
        data[index + 2] = mix(blue, inkBlue, coverage);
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
