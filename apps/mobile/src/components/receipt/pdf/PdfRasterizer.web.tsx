import { useEffect } from 'react';
import { rasterizePdfInPage } from '@/features/receipt/pdfRaster';
import type { PdfRasterizerProps } from './PdfRasterizer';

/** Web: pdf.js runs in the page itself — no WebView exists here. Renders nothing. */
export function PdfRasterizer({ load, maxPages, width, onDone, onError }: PdfRasterizerProps) {
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const b64 = await load();
        if (!b64) throw new Error('no pdf');
        const pages = await rasterizePdfInPage(b64, { maxPages, width });
        if (!cancelled) onDone(pages);
      } catch (e) {
        if (!cancelled) onError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
    // One render per mount: the parent remounts (by key) to render something else.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
