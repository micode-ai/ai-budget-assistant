import { Directory, File, Paths } from 'expo-file-system/next';

/**
 * Waiting receipt photos on the device (native). Kept under the document
 * directory: the OS may purge the cache, and the user may have thrown the paper
 * away. Keys are file names, resolved at read time because the iOS container
 * path changes on update.
 */
const DIR = 'receipt-queue';

const directory = () => new Directory(Paths.document, DIR);

export async function saveQueueFiles(id: string, uris: string[]): Promise<string[]> {
  const dir = directory();
  if (!dir.exists) dir.create();
  const keys: string[] = [];
  try {
    for (const [i, uri] of uris.entries()) {
      const key = `${id}-${i}.jpg`;
      new File(uri).copy(new File(dir, key));
      keys.push(key);
    }
  } catch (error) {
    await deleteQueueFiles(keys);
    throw error;
  }
  return keys;
}

export async function loadQueueUris(keys: string[]): Promise<string[] | null> {
  const files = keys.map((key) => new File(directory(), key));
  return files.every((f) => f.exists) ? files.map((f) => f.uri) : null;
}

export async function deleteQueueFiles(keys: string[]): Promise<void> {
  for (const key of keys) {
    try {
      const file = new File(directory(), key);
      if (file.exists) file.delete();
    } catch (e) {
      console.warn('[receiptQueue] photo not deleted:', e instanceof Error ? e.message : String(e));
    }
  }
}
