export type Decode = (blob: Blob) => Promise<ImageBitmap>;

export interface LoadedImage {
  bitmap: ImageBitmap;
  name: string;
  maxTextureSize: number;
  tooLarge: boolean;
}

export interface LoadOptions {
  decode?: Decode;
  max?: number;
}

export class ImageLoadError extends Error {
  constructor() {
    super("The image could not be decoded");
    this.name = "ImageLoadError";
  }
}

const decodeBlob: Decode = (blob) => createImageBitmap(blob);

let cachedMax: number | undefined;

export function getMaxTextureSize(): number {
  if (cachedMax !== undefined) return cachedMax;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
  const max: number = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 0;
  cachedMax = max;
  return max;
}

export async function loadImage(
  blob: Blob,
  name: string,
  { decode = decodeBlob, max = getMaxTextureSize() }: LoadOptions = {},
): Promise<LoadedImage> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await decode(blob);
  } catch {
    throw new ImageLoadError();
  }
  return {
    bitmap,
    name: name.trim() || "image",
    maxTextureSize: max,
    tooLarge: max > 0 && (bitmap.width > max || bitmap.height > max),
  };
}

function* files(data: DataTransfer | null): Generator<File> {
  if (!data) return;
  for (const file of Array.from(data.files ?? [])) yield file;
  for (const item of Array.from(data.items ?? [])) {
    if (item.kind !== "file") continue;
    const file = item.getAsFile();
    if (file) yield file;
  }
}

export function firstFile(data: DataTransfer | null): File | null {
  for (const file of files(data)) return file;
  return null;
}

export function firstImageFile(data: DataTransfer | null): File | null {
  for (const file of files(data)) {
    if (file.type.startsWith("image/")) return file;
  }
  return null;
}
