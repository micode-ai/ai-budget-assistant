export type StoredImageType = 'image/jpeg' | 'image/png' | 'image/webp';

/**
 * The image type by its first bytes, or null. Never trust a declared type: these bytes are later
 * served to browsers, and an HTML or SVG file under an image name would run as a page.
 */
export function sniffImageType(data: Buffer): StoredImageType | null {
  if (data.length < 12) return null;
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg';
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
