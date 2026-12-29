/** Web: no file system and no offline queue, so photos live in memory for the page's lifetime. */
const photos = new Map<string, { base64: string; mimeType: string }>();

export function saveItemPhoto(key: string, base64: string, mimeType: string): string | null {
  photos.set(key, { base64, mimeType });
  return localItemPhotoUri(key);
}

export function localItemPhotoUri(key: string): string | null {
  const p = photos.get(key);
  return p ? `data:${p.mimeType};base64,${p.base64}` : null;
}

export async function readItemPhoto(key: string): Promise<string | null> {
  return photos.get(key)?.base64 ?? null;
}

/** Nothing on disk to clean. */
export function pruneItemPhotos(_keep: ReadonlySet<string>): void {}
