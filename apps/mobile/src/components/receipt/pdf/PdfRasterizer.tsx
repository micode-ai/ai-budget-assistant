import { useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { buildPdfRasterHtml, clampRasterOptions, parseRasterMessage } from '@/features/receipt/pdfRaster';

export interface PdfRasterizerProps {
  /** Reads the PDF's base64 at render time; it is handed to the renderer and not kept. */
  load: () => Promise<string | null>;
  maxPages: number;
  width: number;
  onDone: (pagesBase64: string[]) => void;
  onError: (reason: string) => void;
}

/**
 * Native: a hidden WebView running pdf.js (`pdfRaster.ts`). Mount it to render once; the
 * parent unmounts it when `onDone`/`onError` has fired, so no WebView outlives the render.
 */
export function PdfRasterizer({ load, maxPages, width, onDone, onError }: PdfRasterizerProps) {
  const ref = useRef<WebView>(null);
  const pages = useRef<string[]>([]);
  const finished = useRef(false);
  const html = useMemo(() => buildPdfRasterHtml(), []);
  const opts = clampRasterOptions({ maxPages, width });

  const fail = (reason: string) => {
    if (finished.current) return;
    finished.current = true;
    onError(reason);
  };

  const onMessage = async (e: WebViewMessageEvent) => {
    const m = parseRasterMessage(e.nativeEvent.data);
    if (!m || finished.current) return;
    if (m.type === 'ready') {
      if (!m.loaded) return fail('pdf.js not loaded');
      try {
        const b64 = await load();
        if (!b64) return fail('no pdf');
        ref.current?.injectJavaScript(`window.renderPdf(${JSON.stringify(b64)}, ${opts.maxPages}, ${opts.width}); true;`);
      } catch (err) {
        fail(err instanceof Error ? err.message : String(err));
      }
    } else if (m.type === 'page') {
      pages.current[m.index] = m.data;
    } else if (m.type === 'done') {
      finished.current = true;
      onDone(pages.current.filter(Boolean));
      pages.current = [];
    } else if (m.type === 'error') {
      fail(m.message);
    }
  };

  return (
    <View style={styles.hidden} pointerEvents="none">
      <WebView
        ref={ref}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://localhost/' }}
        onMessage={onMessage}
        onError={() => fail('webview error')}
        javaScriptEnabled
        setSupportMultipleWindows={false}
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Off-screen but mounted and executing, as in ShareImageCard.
  hidden: { position: 'absolute', top: -2000, left: -2000, width: 4, height: 4, opacity: 0 },
  webview: { width: 4, height: 4 },
});
