import { Directory, File, Paths } from 'expo-file-system/next';

/**
 * Local copies of shopping-item photos, one file per `photoKey`. In the document folder, not the
 * cache: a photo taken offline lives only here until it is sent. The web twin keeps them in memory.
 */
const DIR = 'shopping-photos';
/** Keys come from the server too; only a uuid may become a file name. */
const KEY = /^[0-9a-f-]{36}$/i;

/** Written since launch: never pruned, as a row may not point at a just-taken photo yet. */
const fresh = new Set<string>();

const dir = () => new Directory(Paths.document, DIR);
const file = (key: string) => new File(dir(), `${key}.jpg`);

export function saveItemPhoto(key: string, base64: string, _mimeType: string): string | null {
  if (!KEY.test(key)) return null;
  const d = dir();
  if (!d.exists) d.create({ idempotent: true, intermediates: true });
  const f = file(key);
  fresh.add(key);
  f.write(base64, { encoding: 'base64' });
  return f.uri;
}

export function localItemPhotoUri(key: string): string | null {
  if (!KEY.test(key)) return null;
  const f = file(key);
  return f.exists ? f.uri : null;
}

export async function readItemPhoto(key: string): Promise<string | null> {
  if (!localItemPhotoUri(key)) return null;
  return file(key).base64();
}

/** Deletes the files no list item points to any more. Never throws. */
export function pruneItemPhotos(keep: ReadonlySet<string>): void {
  try {
    const d = dir();
    if (!d.exists) return;
    for (const entry of d.list()) {
      const key = (entry.uri.split('/').pop() ?? '').replace(/\.jpg$/, '');
      if (entry instanceof File && !keep.has(key) && !fresh.has(key)) entry.delete();
    }
  } catch (e) {
    console.warn('Failed to clean up shopping item photos:', e);
  }
}
