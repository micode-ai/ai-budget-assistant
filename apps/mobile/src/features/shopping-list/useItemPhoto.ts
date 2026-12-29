import { useEffect, useState } from 'react';
import { api } from '@/services/api';
import { localItemPhotoUri, saveItemPhoto } from './itemPhotoFiles';

/** A long list asks for many photos at once; more in parallel would trip the proxy rate limit. */
const MAX_PARALLEL = 3;
let running = 0;
const waiting: Array<() => void> = [];
const inflight = new Map<string, Promise<string | null>>();

async function download(itemId: string, photoKey: string): Promise<string | null> {
  if (running >= MAX_PARALLEL) await new Promise<void>((go) => waiting.push(go));
  else running += 1;
  try {
    const photo = await api.getItemPhoto(itemId);
    // Replaced meanwhile: the next pull brings the new key and asks again.
    return photo.photoKey === photoKey ? saveItemPhoto(photoKey, photo.imageBase64, photo.mimeType) : null;
  } catch (e) {
    console.warn('Shopping item photo not loaded (offline?):', e);
    return null;
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running -= 1;
  }
}

/** URI of an item's photo: the local copy, else downloaded once. null while loading or offline. */
export function useItemPhoto(itemId: string | null, photoKey: string | null): string | null {
  const [loaded, setLoaded] = useState<{ key: string; uri: string } | null>(null);

  useEffect(() => {
    if (!itemId || !photoKey) return;
    const local = localItemPhotoUri(photoKey);
    if (local) {
      setLoaded({ key: photoKey, uri: local });
      return;
    }
    let cancelled = false;
    let request = inflight.get(photoKey);
    if (!request) {
      request = download(itemId, photoKey).finally(() => inflight.delete(photoKey));
      inflight.set(photoKey, request);
    }
    void request.then((uri) => {
      if (!cancelled && uri) setLoaded({ key: photoKey, uri });
    });
    return () => {
      cancelled = true;
    };
  }, [itemId, photoKey]);

  return photoKey && loaded?.key === photoKey ? loaded.uri : null;
}
