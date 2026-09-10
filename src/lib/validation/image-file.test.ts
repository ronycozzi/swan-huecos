import { describe, expect, it } from 'vitest';

import {
  hasSafeImageDimensions,
  hasValidImageSignature,
  readImageDimensions,
} from './image-file';

describe('hasValidImageSignature', () => {
  it.each([
    ['image/jpeg', [0xff, 0xd8, 0xff, 0xe0]],
    ['image/png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
    ['image/webp', [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]],
  ])('accepts a real %s signature', async (mimeType, signature) => {
    expect(await hasValidImageSignature(new Blob([new Uint8Array(signature)]), mimeType)).toBe(true);
  });

  it('rejects renamed text files and MIME/signature mismatches', async () => {
    const text = new Blob([new TextEncoder().encode('not an image')]);
    expect(await hasValidImageSignature(text, 'image/jpeg')).toBe(false);

    const png = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])]);
    expect(await hasValidImageSignature(png, 'image/webp')).toBe(false);
    expect(await hasValidImageSignature(png, 'image/gif')).toBe(false);
  });
});

describe('readImageDimensions', () => {
  it('reads PNG dimensions from a valid IHDR header', async () => {
    const bytes = new Uint8Array(24);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    bytes.set([0x49, 0x48, 0x44, 0x52], 12);
    new DataView(bytes.buffer).setUint32(16, 1600);
    new DataView(bytes.buffer).setUint32(20, 900);

    await expect(readImageDimensions(new Blob([bytes]), 'image/png')).resolves.toEqual({
      width: 1600,
      height: 900,
    });
  });

  it('rejects signature-only and zero-dimension files as incomplete', async () => {
    const pngSignature = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    await expect(readImageDimensions(new Blob([pngSignature]), 'image/png')).resolves.toBeNull();

    const webp = new Uint8Array(30);
    webp.set(new TextEncoder().encode('RIFF'), 0);
    webp.set(new TextEncoder().encode('WEBP'), 8);
    webp.set(new TextEncoder().encode('VP8 '), 12);
    webp.set([0x9d, 0x01, 0x2a], 23);
    await expect(readImageDimensions(new Blob([webp]), 'image/webp')).resolves.toBeNull();
  });
});

describe('hasSafeImageDimensions', () => {
  it('allows normal editorial images and rejects decompression-bomb dimensions', () => {
    expect(hasSafeImageDimensions({ width: 2400, height: 1600 })).toBe(true);
    expect(hasSafeImageDimensions({ width: 12_001, height: 100 })).toBe(false);
    expect(hasSafeImageDimensions({ width: 10_000, height: 10_000 })).toBe(false);
  });
});
