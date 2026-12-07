import { boxesForRange } from "../ocr/boxes";
import { recognize } from "../ocr/recognize";
import type { OcrBox, OcrLanguage, OcrProgress, OcrResult } from "../ocr/types";
import { type Category, PERSONAL_CATEGORIES, type Toggle } from "./categories";
import { overlaps } from "./match";
import { detectPersonal } from "./personal";
import { detectSecrets } from "./secrets";

export interface Found {
  category: Category;
  box: OcrBox;
}

export interface FindOptions {
  languages: OcrLanguage[];
  enabled: readonly Toggle[];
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

interface Match {
  offset: number;
  length: number;
  category: Category;
}

// These fire on any long token or digit run, so a more specific match under them wins.
const GENERIC_RULES = new Set(["high-entropy", "card-number"]);

// Overlapping matches keep one: specific secret rules, then personal data, then the generic rules.
export function detect(text: string, enabled: readonly Toggle[]): Match[] {
  const secrets = enabled.includes("secrets") ? detectSecrets(text) : [];
  const personal = detectPersonal(
    text,
    PERSONAL_CATEGORIES.filter((category) => enabled.includes(category)),
  );
  const kept: Match[] = secrets.filter((m) => !GENERIC_RULES.has(m.ruleId));
  const later = [
    ...personal,
    ...secrets.filter((m) => GENERIC_RULES.has(m.ruleId)),
  ];
  for (const match of later) {
    if (!kept.some((other) => overlaps(other, match))) kept.push(match);
  }
  return kept.sort((a, b) => a.offset - b.offset);
}

export function foundInText(
  result: OcrResult,
  bounds: Bounds,
  enabled: readonly Toggle[],
): Found[] {
  return detect(result.text, enabled).flatMap((match) =>
    boxesForRange(result, match.offset, match.length).map((box) => ({
      category: match.category,
      box: pad(box, bounds),
    })),
  );
}

export async function findSecrets(
  bitmap: ImageBitmap,
  { languages, enabled, signal, onProgress }: FindOptions,
): Promise<Found[]> {
  const result = await recognize(bitmap, { languages, signal, onProgress });
  return foundInText(result, bitmap, enabled);
}
