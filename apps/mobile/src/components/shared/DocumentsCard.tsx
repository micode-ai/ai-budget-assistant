import { useImperativeHandle, useState, type Ref } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import * as DocumentPicker from 'expo-document-picker';
import type { ExpenseDocumentMeta } from '@budget/shared-types';
import { showAlert } from '@/utils/alert';
import { encodeDocument } from '@/features/receipt/encodeDocument';
import { openDocument } from '@/features/receipt/openDocument';
import { droppedKind } from '@/features/fileDrop/fileDropRouting';
import {
  EXPENSE_DOCUMENT_MAX_BYTES,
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

export interface DocumentsHandle {
  /** Files dropped on the surface that hosts the card: attaches what fits, reports the rest. */
  addFiles: (files: File[]) => Promise<void>;
}

interface Props {
  ref?: Ref<DocumentsHandle>;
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
  ref,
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

  const errorText = (err: unknown) => {
    const key = documentErrorKey(err);
    return key === 'limit' ? limitMessage : key === 'encrypted' ? encryptedMessage : t(`expenseDocuments.error.${key}`);
  };

  const fail = (err: unknown) => showAlert(t('common.error'), errorText(err));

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
      await upload({ uri: asset.uri, mimeType: asset.mimeType ?? '', name: asset.name, size: asset.size });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const upload = async (file: Parameters<typeof encodeDocument>[0]) => {
    const meta = await source.add(await encodeDocument(file));
    onChange((d) => [...d, meta]);
  };

  useImperativeHandle(ref, () => ({
    addFiles: async (files) => {
      if (!canEdit) return;
      if (busy) return showAlert(t('common.error'), t('fileDrop.busy'));
      if (!canAdd) return showAlert(t('common.error'), encryptedMessage);
      const usable = files.filter((f) => {
        const kind = droppedKind(f);
        return kind === 'pdf' || kind === 'image';
      });
      if (usable.length === 0) return showAlert(t('common.error'), t('expenseDocuments.error.type'));
      const fits = usable.slice(0, Math.max(0, max - docs.length));
      if (fits.length === 0) return showAlert(t('common.error'), limitMessage);
      setBusy(true);
      let failure: unknown = null;
      // One by one; a file over the size cap must not block the ones behind it.
      for (const file of fits) {
        const uri = URL.createObjectURL(file);
        const mimeType = droppedKind(file) === 'pdf' ? 'application/pdf' : file.type || 'image/jpeg';
        try {
          await upload({ uri, mimeType, name: file.name, size: file.size });
        } catch (e) {
          failure = e;
        } finally {
          URL.revokeObjectURL(uri);
        }
      }
      setBusy(false);
      // One message: the web dialog holds a single alert, so a second one would replace the first.
      const notes: string[] = [];
      if (failure) notes.push(errorText(failure));
      if (usable.length > fits.length) {
        notes.push(t('attachShared.skipped', { count: usable.length - fits.length, max }));
      }
      if (files.length > usable.length) notes.push(t('expenseDocuments.error.type'));
      if (notes.length > 0) {
        showAlert(t(failure ? 'common.error' : 'shareIntake.droppedTitle'), notes.join('\n\n'));
      }
    },
  }));

  const handleOpen = async (doc: ExpenseDocumentMeta) => {
    if (busy) return;
    setBusy(true);
    try {
      const full = await source.get(doc.id);
      await openDocument(doc.name, full.dataBase64, full.mimeType);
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
