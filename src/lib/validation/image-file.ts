const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  return signature.every((value, index) => bytes[index] === value);
}

/** Verifies that an uploaded image's bytes match its declared MIME type. */
export async function hasValidImageSignature(file: Blob, mimeType: string): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());

  if (mimeType === 'image/jpeg') return startsWith(bytes, [0xff, 0xd8, 0xff]);
  if (mimeType === 'image/png') return startsWith(bytes, PNG_SIGNATURE);
  if (mimeType === 'image/webp') {
    return (
      startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }

  return false;
}

export type ImageDimensions = { width: number; height: number };
export const MAX_IMAGE_EDGE_PIXELS = 12_000;
export const MAX_IMAGE_TOTAL_PIXELS = 50_000_000;

export function hasSafeImageDimensions({ width, height }: ImageDimensions): boolean {
  return (
    width <= MAX_IMAGE_EDGE_PIXELS &&
    height <= MAX_IMAGE_EDGE_PIXELS &&
    width * height <= MAX_IMAGE_TOTAL_PIXELS
  );
}

function positiveDimensions(width: number, height: number): ImageDimensions | null {
  return Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0
    ? { width, height }
    : null;
}

/** Reads dimensions from the actual container structure, without decoding pixels. */
export async function readImageDimensions(
  file: Blob,
  mimeType: string,
): Promise<ImageDimensions | null> {
  const bytes = new Uint8Array(await file.arrayBuffer());

  if (mimeType === 'image/png') {
    if (
      bytes.length < 24 ||
      !startsWith(bytes, PNG_SIGNATURE) ||
      !startsWith(bytes.slice(12), [0x49, 0x48, 0x44, 0x52])
    ) {
      return null;
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return positiveDimensions(view.getUint32(16), view.getUint32(20));
  }

  if (mimeType === 'image/jpeg') {
    if (bytes.length < 12 || !startsWith(bytes, [0xff, 0xd8, 0xff])) return null;
    const sofMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
    let offset = 2;
    while (offset + 8 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
      const marker = bytes[offset];
      offset += 1;
      if (marker === 0xd8 || marker === 0xd9) continue;
      if (offset + 1 >= bytes.length) return null;
      const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];
      if (segmentLength < 2 || offset + segmentLength > bytes.length) return null;
      if (sofMarkers.has(marker) && segmentLength >= 7) {
        const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
        const width = (bytes[offset + 5] << 8) | bytes[offset + 6];
        return positiveDimensions(width, height);
      }
      offset += segmentLength;
    }
    return null;
  }

  if (mimeType === 'image/webp') {
    if (
      bytes.length < 30 ||
      !startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) ||
      !startsWith(bytes.slice(8), [0x57, 0x45, 0x42, 0x50])
    ) {
      return null;
    }
    const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
    if (chunk === 'VP8X') {
      const width = 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16);
      const height = 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16);
      return positiveDimensions(width, height);
    }
    if (chunk === 'VP8L' && bytes[20] === 0x2f) {
      const width = 1 + bytes[21] + ((bytes[22] & 0x3f) << 8);
      const height = 1 + ((bytes[22] & 0xc0) >> 6) + (bytes[23] << 2) + ((bytes[24] & 0x0f) << 10);
      return positiveDimensions(width, height);
    }
    if (
      chunk === 'VP8 ' &&
      bytes[23] === 0x9d &&
      bytes[24] === 0x01 &&
      bytes[25] === 0x2a
    ) {
      const width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
      const height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
      return positiveDimensions(width, height);
    }
  }

  return null;
}
