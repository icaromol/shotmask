const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const PNG_METADATA_CHUNKS = new Set(["tEXt", "zTXt", "iTXt", "eXIf", "tIME"]);
const WEBP_METADATA_CHUNKS = new Set(["EXIF", "XMP ", "ICCP"]);

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte);
}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.slice(offset, offset + length));
}

function pngHasMetadata(bytes: Uint8Array): boolean {
  let offset = PNG_SIGNATURE.length;
  while (offset + 8 <= bytes.length) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const length = view.getUint32(offset);
    const type = ascii(bytes, offset + 4, 4);
    if (PNG_METADATA_CHUNKS.has(type)) return true;
    if (type === "IEND") return false;
    offset += 12 + length;
  }
  return false;
}

function jpegHasMetadata(bytes: Uint8Array): boolean {
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1] ?? 0;
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if (
      marker === 0xd8 ||
      marker === 0x01 ||
      (marker >= 0xd0 && marker <= 0xd7)
    ) {
      offset += 2;
      continue;
    }
    if (marker === 0xda || marker === 0xd9) return false;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const length = view.getUint16(offset + 2);
    if (marker >= 0xe1 && marker <= 0xef) return true;
    if (marker === 0xfe) return true;
    offset += 2 + length;
  }
  return false;
}

function webpHasMetadata(bytes: Uint8Array): boolean {
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const type = ascii(bytes, offset, 4);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const length = view.getUint32(offset + 4, true);
    if (WEBP_METADATA_CHUNKS.has(type)) return true;
    offset += 8 + length + (length % 2);
  }
  return false;
}

export function hasMetadata(bytes: Uint8Array): boolean {
  if (startsWith(bytes, PNG_SIGNATURE)) return pngHasMetadata(bytes);
  if (startsWith(bytes, [0xff, 0xd8])) return jpegHasMetadata(bytes);
  if (
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    ascii(bytes, 8, 4) === "WEBP"
  ) {
    return webpHasMetadata(bytes);
  }
  return false;
}
