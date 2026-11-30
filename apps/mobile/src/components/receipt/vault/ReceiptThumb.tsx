import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/services/api';
import { materializeReceipt, releaseReceipt } from '@/features/receipt/receiptImageCache';
import { useTheme } from '@/theme';

/**
 * A receipt thumbnail fetched on demand. Nothing is stored for it: the image is written to a
 * cache file (native) or kept as a data URL (web) only while the row is mounted, and the file
 * is released on unmount. The base64 string never reaches component state.
 */
export function ReceiptThumb({
  expenseId,
  style,
  encrypted,
}: {
  expenseId: string;
  style?: StyleProp<ViewStyle>;
  encrypted?: boolean;
}) {
  const theme = useTheme();
  const [uri, setUri] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    let cancelled = false;
    let made: string | null = null;
    setState('loading');
    (async () => {
      try {
        const res = await api.getReceiptImage(expenseId);
        if (!res?.imageBase64) throw new Error('empty');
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
  }, [expenseId]);

  return (
    <View
      style={[{ backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, style]}
    >
      {state === 'ready' && uri ? (
        <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
      ) : state === 'loading' ? (
        <ActivityIndicator color={theme.colors.textTertiary} />
      ) : (
        <Ionicons name={encrypted ? 'lock-closed-outline' : 'image-outline'} size={28} color={theme.colors.textTertiary} />
      )}
    </View>
  );
}
