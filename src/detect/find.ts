import { boxesForRange } from "../ocr/boxes";
import { recognize } from "../ocr/recognize";
import type { OcrBox, OcrLanguage, OcrProgress, OcrResult } from "../ocr/types";
import { detectSecrets, type SecretCategory } from "./secrets";

export interface Found {
  category: SecretCategory;
  box: OcrBox;
}

export interface FindOptions {
  languages: OcrLanguage[];
  signal?: AbortSignal;
  onProgress?: (progress: OcrProgress) => void;
}

interface Bounds {
  width: number;
  height: number;
}

// Tesseract's boxes hug the glyphs; a margin keeps ascenders and descenders under the cover.
function pad(box: OcrBox, bounds: Bounds): OcrBox {
  const margin = Math.max(2, Math.round(box.height * 0.15));
  const x = Math.max(0, Math.floor(box.x - margin));
  const y = Math.max(0, Math.floor(box.y - margin));
  const right = Math.min(bounds.width, Math.ceil(box.x + box.width + margin));
  const bottom = Math.min(
    bounds.height,
    Math.ceil(box.y + box.height + margin),
  );
  return { x, y, width: right - x, height: bottom - y };
}

export function foundInText(result: OcrResult, bounds: Bounds): Found[] {
  return detectSecrets(result.text).flatMap((match) =>
    boxesForRange(result, match.offset, match.length).map((box) => ({
      category: match.category,
      box: pad(box, bounds),
    })),
  );
}

export async function findSecrets(
  bitmap: ImageBitmap,
  { languages, signal, onProgress }: FindOptions,
): Promise<Found[]> {
  const result = await recognize(bitmap, { languages, signal, onProgress });
  return foundInText(result, bitmap);
}
