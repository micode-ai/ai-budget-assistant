import { useEffect, useState } from 'react';
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from 'react-native';
import { api } from '@/services/api';
import { useTheme } from '@/theme';
import { ReceiptThumb } from './ReceiptThumb';

/**
 * Web: the PDF receipt embedded in the preview pane through the browser's own viewer. It goes
 * through a `blob:` URL, not a `data:` one — Chromium refuses to render a `data:` PDF in a
 * frame. The blob URL is revoked on unmount, so selecting another row frees it.
 */
export function ReceiptPdfPreview({ expenseId, style }: { expenseId: string; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let made: string | null = null;
    (async () => {
      try {
        const res = await api.getReceiptImage(expenseId);
        if (!res?.imageBase64) throw new Error('empty');
        const bin = atob(res.imageBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        made = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        if (cancelled) {
          URL.revokeObjectURL(made);
          return;
        }
        setUrl(made);
      } catch (e) {
        console.warn('[ReceiptPdfPreview] PDF unavailable:', e instanceof Error ? e.message : String(e));
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [expenseId]);

  if (failed) return <ReceiptThumb expenseId={expenseId} isPdf style={style} />;
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center' }, style]}>
      {url ? (
        <iframe title="PDF" src={url} style={{ width: '100%', height: '100%', border: 'none' }} />
      ) : (
        <ActivityIndicator color={theme.colors.textTertiary} />
      )}
    </View>
  );
}
