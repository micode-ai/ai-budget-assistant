import { useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Platform, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import type { ExpenseDocumentMeta } from '@budget/shared-types';
import { showAlert } from '@/utils/alert';
import { uriToBase64 } from '@/utils/fileBase64';
import { compressAndEncodeImage } from '@/features/receipt/receiptImage';
import { materializeNamedDocument, releaseReceipt } from '@/features/receipt/receiptImageCache';
import {
  EXPENSE_DOCUMENT_MAX_BYTES,
  base64ByteLength,
  documentErrorKey,
  formatDocumentSize,
} from '@/features/receipt/expenseDocuments';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

export interface DocumentsSource {
  add: (doc: { name: string; mimeType: string; dataBase64: string }) => Promise<ExpenseDocumentMeta>;
  get: (docId: string) => Promise<ExpenseDocumentMeta & { dataBase64: string }>;
  remove: (docId: string) => Promise<unknown>;
}

interface Props {
  title: string;
  docs: ExpenseDocumentMeta[];
  onChange: (update: (docs: ExpenseDocumentMeta[]) => ExpenseDocumentMeta[]) => void;
  source: DocumentsSource;
  max: number;
  canEdit: boolean;
  /** False when the server would refuse a new file (encrypted); existing ones stay. */
  canAdd: boolean;
  limitMessage: string;
  encryptedMessage: string;
  style?: StyleProp<ViewStyle>;
}

/** A card of attached files: list, add, open/share, delete. Used by expenses and insurance policies. */
export function DocumentsCard({
  title,
  docs,
  onChange,
  source,
  max,
  canEdit,
  canAdd,
  limitMessage,
  encryptedMessage,
  style,
}: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [busy, setBusy] = useState(false);

  const fail = (err: unknown) => {
    const key = documentErrorKey(err);
    showAlert(
      t('common.error'),
      key === 'limit' ? limitMessage : key === 'encrypted' ? encryptedMessage : t(`expenseDocuments.error.${key}`),
    );
  };

  const handleAdd = async () => {
    if (busy) return;
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    setBusy(true);
    try {
      const isImage = (asset.mimeType ?? '').startsWith('image/');
      if (!isImage && asset.size && asset.size > EXPENSE_DOCUMENT_MAX_BYTES) {
        fail(new Error('document_size'));
        return;
      }
      // Photos are downscaled like receipts; a PDF is sent as picked.
      const dataBase64 = isImage ? await compressAndEncodeImage(asset.uri) : await uriToBase64(asset.uri);
      if (base64ByteLength(dataBase64) > EXPENSE_DOCUMENT_MAX_BYTES) {
        fail(new Error('document_size'));
        return;
      }
      const name = isImage && !/\.(jpe?g|png|webp)$/i.test(asset.name) ? `${asset.name}.jpg` : asset.name;
      const mimeType = isImage ? 'image/jpeg' : 'application/pdf';
      const meta = await source.add({ name, mimeType, dataBase64 });
      onChange((d) => [...d, meta]);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const handleOpen = async (doc: ExpenseDocumentMeta) => {
    if (busy) return;
    setBusy(true);
    try {
      const full = await source.get(doc.id);
      const { uri, isFile } = await materializeNamedDocument(doc.name, full.dataBase64, full.mimeType);
      if (Platform.OS === 'web') {
        const a = document.createElement('a');
        a.href = uri;
        a.download = doc.name;
        a.target = '_blank';
        a.click();
      } else if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: full.mimeType });
      }
      if (isFile) void releaseReceipt(uri);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = (doc: ExpenseDocumentMeta) => {
    showAlert(t('expenseDocuments.deleteTitle'), t('expenseDocuments.deleteConfirm', { name: doc.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await source.remove(doc.id);
            onChange((d) => d.filter((x) => x.id !== doc.id));
          } catch (e) {
            fail(e);
          }
        },
      },
    ]);
  };

  // Nothing to show and nothing to add: keep the screen unchanged.
  if (docs.length === 0 && (!canEdit || !canAdd)) return null;

  return (
    <View style={[styles.card, style]}>
      <Text style={styles.title}>{title}</Text>
      {docs.map((doc) => (
        <View key={doc.id} style={styles.row}>
          <TouchableOpacity style={styles.rowMain} onPress={() => handleOpen(doc)} accessibilityRole="button">
            <Ionicons
              name={doc.mimeType === 'application/pdf' ? 'document-text-outline' : 'image-outline'}
              size={22}
              color={theme.colors.primary}
            />
            <View style={styles.rowText}>
              <Text style={styles.name} numberOfLines={1}>{doc.name}</Text>
              <Text style={styles.size}>{formatDocumentSize(doc.sizeBytes)}</Text>
            </View>
          </TouchableOpacity>
          {canEdit && (
            <TouchableOpacity onPress={() => handleDelete(doc)} accessibilityLabel={t('common.delete')} hitSlop={8}>
              <Ionicons name="trash-outline" size={20} color={theme.colors.danger} />
            </TouchableOpacity>
          )}
        </View>
      ))}
      {canEdit && canAdd && docs.length < max && (
        <TouchableOpacity style={styles.addButton} onPress={handleAdd} disabled={busy}>
          {busy ? (
            <ActivityIndicator size="small" color={theme.colors.primary} />
          ) : (
            <Ionicons name="attach-outline" size={20} color={theme.colors.primary} />
          )}
          <Text style={styles.addText}>{t('expenseDocuments.add')}</Text>
        </TouchableOpacity>
      )}
      {canEdit && canAdd && (
        <Text style={styles.hint}>
          {t('expenseDocuments.hint', { count: max, size: formatDocumentSize(EXPENSE_DOCUMENT_MAX_BYTES) })}
        </Text>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[5],
    marginBottom: theme.spacing[4],
    ...theme.shadows.md,
  },
  title: {
    fontSize: 16,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[3],
  },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, paddingVertical: theme.spacing[2] },
  rowMain: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[3] },
  rowText: { flex: 1 },
  name: { fontSize: 14, fontFamily: fontFamilies.medium, color: theme.colors.textPrimary },
  size: { fontSize: 12, fontFamily: fontFamilies.regular, color: theme.colors.textSecondary },
  addButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[2],
  },
  addText: { fontSize: 14, fontFamily: fontFamilies.medium, color: theme.colors.primary },
  hint: { fontSize: 12, fontFamily: fontFamilies.regular, color: theme.colors.textSecondary, marginTop: theme.spacing[1] },
});
