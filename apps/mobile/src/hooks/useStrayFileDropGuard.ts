import { useEffect } from 'react';
import { Platform } from 'react-native';

/**
 * Web: a file dropped outside a drop target must not replace the app with the file (the browser's
 * default), which would lose an unsaved scan or form. Runs on `window`, so it sees a drag after
 * every target has had its say: one that called `preventDefault` is left alone.
 */
export function useStrayFileDropGuard() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const refuse = (e: DragEvent) => {
      if (e.defaultPrevented || !e.dataTransfer?.types?.includes('Files')) return;
      // A file input takes a dropped file natively.
      if ((e.target as HTMLInputElement | null)?.type === 'file') return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'none';
    };
    window.addEventListener('dragover', refuse);
    window.addEventListener('drop', refuse);
    return () => {
      window.removeEventListener('dragover', refuse);
      window.removeEventListener('drop', refuse);
    };
  }, []);
}
