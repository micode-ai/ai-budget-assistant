import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/services/api';
import { materializeReceipt, releaseReceipt } from '@/features/receipt/receiptImageCache';
import { useTheme } from '@/theme';
import { usePdfPages } from '@/components/receipt/pdf/usePdfPages';
import { fontFamilies } from '@/theme/typography';

/**
 * A receipt thumbnail fetched on demand. Nothing is stored for it: the image is written to a
 * cache file (native) or kept as a data URL (web) only while the row is mounted, and the file
 * is released on unmount. The base64 string never reaches component state.
 *
 * A PDF receipt cannot be drawn by `<Image>`: its first page is rendered to an image by
 * pdf.js (`usePdfPages`), with a document tile while that runs or if it fails. PDF-ness is
 * known up front from the list's `isPdf`, or discovered from the fetched mime type.
 */
export function ReceiptThumb({
  expenseId,
  style,
  encrypted,
  isPdf,
}: {
  expenseId: string;
  style?: StyleProp<ViewStyle>;
  encrypted?: boolean;
  isPdf?: boolean;
}) {
  const theme = useTheme();
  const [uri, setUri] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed' | 'pdf'>(isPdf ? 'pdf' : 'loading');

  useEffect(() => {
    if (isPdf) {
      setState('pdf');
      return;
    }
    let cancelled = false;
    let made: string | null = null;
    setState('loading');
    (async () => {
      try {
        const res = await api.getReceiptImage(expenseId);
        if (!res?.imageBase64) throw new Error('empty');
        if (res.mimeType === 'application/pdf') {
          if (!cancelled) setState('pdf');
          return;
        }
        const m = await materializeReceipt(expenseId, res.imageBase64, res.mimeType || 'image/jpeg');
        if (cancelled) {
          await releaseReceipt(m.isFile ? m.uri : null);
          return;
        }
        made = m.isFile ? m.uri : null;
        setUri(m.uri);
        setState('ready');
      } catch {
        if (!cancelled) setState('failed');
      }
    })();
    return () => {
      cancelled = true;
      void releaseReceipt(made);
    };
  }, [expenseId, isPdf]);

  const pdf = usePdfPages({
    key: expenseId,
    enabled: state === 'pdf',
    load: async () => (await api.getReceiptImage(expenseId))?.imageBase64 ?? null,
    maxPages: 1,
    width: 480,
  });

  return (
    <View
      style={[{ backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, style]}
    >
      {pdf.renderer}
      {state === 'ready' && uri ? (
        <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
      ) : state === 'pdf' && pdf.state === 'ready' && pdf.uris[0] ? (
        <>
          <Image source={{ uri: pdf.uris[0] }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          <View style={{ position: 'absolute', top: 6, right: 6, backgroundColor: theme.colors.primary, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 }}>
            <Text style={{ color: theme.colors.textInverse, fontFamily: fontFamilies.bold, fontSize: 10 }}>PDF</Text>
          </View>
        </>
      ) : state === 'pdf' && pdf.state === 'rendering' ? (
        <ActivityIndicator color={theme.colors.textTertiary} />
      ) : state === 'pdf' ? (
        <View style={{ alignItems: 'center', gap: 4 }}>
          <Ionicons name="document-text-outline" size={36} color={theme.colors.primary} />
          <Text style={{ color: theme.colors.primary, fontFamily: fontFamilies.bold, fontSize: 13 }}>PDF</Text>
        </View>
      ) : state === 'loading' ? (
        <ActivityIndicator color={theme.colors.textTertiary} />
      ) : (
        <Ionicons name={encrypted ? 'lock-closed-outline' : 'image-outline'} size={28} color={theme.colors.textTertiary} />
      )}
    </View>
  );
}
