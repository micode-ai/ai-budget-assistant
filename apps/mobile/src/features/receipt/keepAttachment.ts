import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system/next';
import { deleteSharedFile } from '@/services/shareIntake';
import type { ManualAttachment } from './manualAttachment';

const SHARED_DIR = '/shared-intake/';
const QUEUE_DIR = '/receipt-queue/';
const KEPT_DIR = 'manual-attachments';

/**
 * Moves a shared file out of the share cache, which is purged after a day while
 * an expense draft lives for a week. A file that cannot be copied keeps its old
 * uri, so the caller must not delete that one.
 */
export function keepAttachment(a: ManualAttachment): ManualAttachment {
  if (Platform.OS === 'web') return a;
  return {
    ...a,
    uris: a.uris.map((uri, i) => {
      // A waiting receipt is deleted when it leaves the queue, so it is copied too.
      if (!uri.includes(SHARED_DIR) && !uri.includes(QUEUE_DIR)) return uri;
      try {
        const dir = new Directory(Paths.cache, KEPT_DIR);
        if (!dir.exists) dir.create();
        const copy = new File(dir, `${Date.now()}-${i}.${a.kind === 'pdf' ? 'pdf' : 'jpg'}`);
        new File(uri).copy(copy);
        return copy.uri;
      } catch (e) {
        console.warn('[keepAttachment] shared file not copied:', e instanceof Error ? e.message : String(e));
        return uri;
      }
    }),
  };
}

/** Deletes the copies an attachment owns, once the expense holds the file. */
export function releaseAttachment(a: ManualAttachment): void {
  for (const uri of a.uris) {
    if (uri.includes(`/${KEPT_DIR}/`)) {
      try {
        new File(uri).delete();
      } catch (e) {
        console.warn('[keepAttachment] copy not deleted:', e instanceof Error ? e.message : String(e));
      }
    } else {
      // Native ignores anything outside its own share folder.
      void deleteSharedFile(uri);
    }
  }
}
