import { useState } from 'react';
import { ActivityIndicator, Image, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ReceiptImageViewer } from '@/components/receipt/ReceiptImageViewer';
import { usePdfPages } from '@/components/receipt/pdf/usePdfPages';
import type { ManualAttachment } from '@/features/receipt/manualAttachment';
import { uriToBase64 } from '@/utils/fileBase64';
import { useStyles, useTheme, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

/**
 * The receipt file in the add-expense form, large enough to read the figures off;
 * a tap opens the full-screen zoom viewer.
 */
export function AttachedReceiptPreview({
  attachment,
  onRemove,
}: {
  attachment: ManualAttachment;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const isPdf = attachment.kind === 'pdf';

  const [unreadable, setUnreadable] = useState(false);
  const pdf = usePdfPages({
    key: attachment.uris[0] ?? 'gone',
    enabled: isPdf && attachment.uris.length > 0,
    load: () =>
      uriToBase64(attachment.uris[0]).catch(() => {
        setUnreadable(true);
        return null;
      }),
    maxPages: 5,
    width: 1000,
  });
  const pages = isPdf ? pdf.uris : attachment.uris;

  const [index, setIndex] = useState(0);
  const [viewing, setViewing] = useState(false);
  const [broken, setBroken] = useState<string | null>(null);
  const uri = pages[index] ?? pages[0] ?? null;
  const gone = attachment.uris.length === 0 || unreadable || (!isPdf && uri !== null && broken === uri);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Ionicons name={isPdf ? 'document-text-outline' : 'receipt-outline'} size={18} color={theme.colors.primary} />
        <Text style={styles.title}>{t('expenseNew.attachedFile')}</Text>
        <TouchableOpacity
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel={t('expenseNew.removeAttachment')}
          hitSlop={8}
        >
          <Ionicons name="close" size={20} color={theme.colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {uri && broken !== uri ? (
        <TouchableOpacity onPress={() => setViewing(true)} accessibilityRole="imagebutton">
          <Image source={{ uri }} style={styles.image} resizeMode="contain" onError={() => setBroken(uri)} />
        </TouchableOpacity>
      ) : pdf.state === 'rendering' ? (
        <ActivityIndicator style={styles.fallback} color={theme.colors.primary} />
      ) : (
        // A PDF that cannot be drawn (offline) is still attached; a missing file is not.
        <View style={styles.fallback}>
          <Ionicons name={gone ? 'alert-circle-outline' : 'document-text'} size={40} color={theme.colors.textSecondary} />
          {gone && <Text style={styles.fallbackText}>{t('expenseNew.attachmentUnavailable')}</Text>}
        </View>
      )}

      {pages.length > 1 && (
        <View style={styles.thumbs}>
          {pages.map((page, i) => (
            <TouchableOpacity key={page} onPress={() => setIndex(i)} accessibilityRole="button">
              <Image source={{ uri: page }} style={[styles.thumb, page === uri && styles.thumbSelected]} />
            </TouchableOpacity>
          ))}
        </View>
      )}

      {pdf.renderer}
      <ReceiptImageViewer visible={viewing} uri={uri} onClose={() => setViewing(false)} />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[3],
    gap: theme.spacing[2],
    marginBottom: theme.spacing[4],
  },
  header: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2] },
  title: { flex: 1, fontSize: 14, fontFamily: fontFamilies.semiBold, color: theme.colors.textPrimary },
  image: { width: '100%' as const, height: 260 },
  fallback: { height: 100, alignItems: 'center' as const, justifyContent: 'center' as const, gap: theme.spacing[2] },
  fallbackText: { fontSize: 13, fontFamily: fontFamilies.regular, color: theme.colors.textSecondary },
  thumbs: { flexDirection: 'row' as const, gap: theme.spacing[2] },
  thumb: { width: 48, height: 64, borderRadius: theme.borderRadius.md, borderWidth: 2, borderColor: theme.colors.border },
  thumbSelected: { borderColor: theme.colors.primary },
});
