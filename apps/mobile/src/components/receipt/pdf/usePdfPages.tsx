import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { materializeReceipt, releaseReceipt } from '@/features/receipt/receiptImageCache';
import { PdfRasterizer } from './PdfRasterizer';

export type PdfPagesState = 'idle' | 'rendering' | 'ready' | 'failed';

/**
 * A PDF receipt as page images. Returns the page URIs (files on native, data URLs on web)
 * and an element the caller must mount while `state` is `rendering` — the hidden renderer.
 * Pages are released when `key` changes or the caller unmounts.
 *
 * `load` is read once per render and must return the PDF's base64 (or null). `key`
 * identifies the document: change it to re-render.
 */
export function usePdfPages({
  key,
  enabled,
  load,
  maxPages,
  width,
}: {
  key: string;
  enabled: boolean;
  load: () => Promise<string | null>;
  maxPages: number;
  width: number;
}): { uris: string[]; state: PdfPagesState; renderer: ReactNode } {
  const [uris, setUris] = useState<string[]>([]);
  const [state, setState] = useState<PdfPagesState>('idle');
  const made = useRef<string[]>([]);
  const loadRef = useRef(load);
  loadRef.current = load;
  const run = useRef(0);

  useEffect(() => {
    const mine = ++run.current;
    setUris([]);
    setState(enabled ? 'rendering' : 'idle');
    return () => {
      // Invalidate this run and free its files.
      if (run.current === mine) run.current++;
      const old = made.current;
      made.current = [];
      for (const u of old) void releaseReceipt(u);
    };
  }, [key, enabled]);

  const current = run.current;
  const onDone = useCallback(
    async (pages: string[]) => {
      if (run.current !== current) return;
      try {
        const out: string[] = [];
        for (let i = 0; i < pages.length; i++) {
          out.push((await materializeReceipt(`pdf-${key}-p${i}`, pages[i], 'image/jpeg')).uri);
        }
        if (run.current !== current) {
          for (const u of out) void releaseReceipt(u);
          return;
        }
        made.current = out;
        setUris(out);
        setState(out.length ? 'ready' : 'failed');
      } catch (e) {
        console.warn('[usePdfPages] could not store page images:', e);
        if (run.current === current) setState('failed');
      }
    },
    [current, key],
  );
  const onError = useCallback(
    (reason: string) => {
      console.warn('[usePdfPages] PDF preview unavailable:', reason);
      if (run.current === current) setState('failed');
    },
    [current],
  );

  const renderer =
    state === 'rendering' ? (
      <PdfRasterizer
        key={`${key}-${current}`}
        load={() => loadRef.current()}
        maxPages={maxPages}
        width={width}
        onDone={onDone}
        onError={onError}
      />
    ) : null;

  return { uris, state, renderer };
}
