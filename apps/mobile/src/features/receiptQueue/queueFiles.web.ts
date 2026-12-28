/**
 * Waiting receipt photos in the browser: blobs in IndexedDB, so a reload does not
 * lose them. Loaded URIs are object URLs.
 */
const DB = 'receipt-queue';
const STORE = 'photos';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Runs one transaction and resolves when it has committed. */
async function transact<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>[],
): Promise<T[]> {
  const db = await open();
  try {
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const requests = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(requests.map((r) => r.result));
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function saveQueueFiles(id: string, uris: string[]): Promise<string[]> {
  // Read every blob first: an IndexedDB transaction closes across an await.
  const blobs = await Promise.all(uris.map(async (uri) => (await fetch(uri)).blob()));
  const keys = blobs.map((_, i) => `${id}-${i}`);
  await transact('readwrite', (store) => blobs.map((blob, i) => store.put(blob, keys[i])));
  return keys;
}

export async function loadQueueUris(keys: string[]): Promise<string[] | null> {
  const blobs = await transact<Blob | undefined>('readonly', (store) => keys.map((k) => store.get(k)));
  if (blobs.some((b) => !b)) return null;
  return blobs.map((b) => URL.createObjectURL(b as Blob));
}

export async function deleteQueueFiles(keys: string[]): Promise<void> {
  try {
    await transact('readwrite', (store) => keys.map((k) => store.delete(k)));
  } catch (e) {
    console.warn('[receiptQueue] photo not deleted:', e instanceof Error ? e.message : String(e));
  }
}
