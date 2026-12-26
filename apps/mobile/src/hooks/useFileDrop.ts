import { useCallback, useEffect, useRef, useState } from 'react';

interface Options {
  onFiles: (files: File[]) => void;
  /** False: no listeners at all. */
  enabled?: boolean;
  /** Refuse the drop. The listeners stay, so the browser does not open the file instead. */
  blocked?: boolean;
}

/**
 * Makes one DOM node a file drop target (desktop web). React Native Web's View does not forward
 * drag events, so the listeners sit on the node itself; a native view has no `addEventListener`
 * and is ignored. `dropRef` is a callback ref, so a remounted target is picked up.
 */
export function useFileDrop({ onFiles, enabled = true, blocked = false }: Options) {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const latest = useRef({ onFiles, blocked });
  latest.current = { onFiles, blocked };

  const dropRef = useCallback((target: unknown) => setNode((target as HTMLElement | null) ?? null), []);

  useEffect(() => {
    if (!enabled || !node || typeof node.addEventListener !== 'function') return undefined;
    const carriesFiles = (e: DragEvent) => !!e.dataTransfer?.types?.includes('Files');
    const over = (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      e.preventDefault();
      if (latest.current.blocked) {
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'none';
        return;
      }
      setDragOver(true);
    };
    const leave = (e: DragEvent) => {
      if (!node.contains(e.relatedTarget as Node | null)) setDragOver(false);
    };
    const drop = (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      e.preventDefault();
      setDragOver(false);
      const files = Array.from(e.dataTransfer?.files ?? []);
      if (!latest.current.blocked && files.length > 0) latest.current.onFiles(files);
    };
    node.addEventListener('dragover', over);
    node.addEventListener('dragleave', leave);
    node.addEventListener('drop', drop);
    return () => {
      node.removeEventListener('dragover', over);
      node.removeEventListener('dragleave', leave);
      node.removeEventListener('drop', drop);
      setDragOver(false);
    };
  }, [node, enabled]);

  return { dropRef, dragOver };
}
