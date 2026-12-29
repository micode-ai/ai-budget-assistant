import { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { ExpenseDocumentMeta, ReadUtilityDocumentRequest, UtilityDocumentReading } from '@budget/shared-types';
import { api } from '@/services/api';
import { FormChip } from '@/components/shared/FormChip';
import { encodeDocument } from '@/features/receipt/encodeDocument';
import { documentErrorKey } from '@/features/receipt/expenseDocuments';
import { formatDay } from '@/features/utilities/billDates';
import { useExpenseStore } from '@/stores/expenseStore';
import { errorStatus } from '@/hooks/useExpenseLink';
import { useTheme, useStyles, type Theme } from '@/theme';

interface Props {
  /** The expense whose attached documents and scanned receipt can be read; null while it is being created. */
  expenseId: string | null;
  currencyCode: string;
  /** A bill (the default) or a supplier's table of future payments. */
  want?: 'bill' | 'payment_plan';
  onRead: (doc: UtilityDocumentReading) => void;
}

/**
 * "Fill in from the bill" (or from a table of payments): reads an attached document, or a file picked just for this, and hands the
 * numbers to the form. Nothing is sent before the tap and nothing is saved here.
 */
export function BillReader({ expenseId, currencyCode, want = 'bill', onRead }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [attached, setAttached] = useState<ExpenseDocumentMeta[] | null>(null);
  const [hasReceipt, setHasReceipt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; isError: boolean } | null>(null);

  const fail = (e: unknown) => {
    console.warn('[utility] document read failed:', e instanceof Error ? e.message : String(e));
    const key = documentErrorKey(e);
    const text =
      errorStatus(e) === 403
        ? t('utilities.bill.limit')
        : key === 'size' || key === 'type' || key === 'encrypted'
          ? t(`expenseDocuments.error.${key}`)
          : t('utilities.bill.failed');
    setNote({ text, isError: true });
  };

  const run = async (request: () => Promise<ReadUtilityDocumentRequest | null>) => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    try {
      const body = await request();
      if (!body) return;
      const doc = await api.readUtilityDocument(body);
      if (want === 'payment_plan') {
        const count = doc.payments.length;
        if (count > 0) onRead(doc);
        setNote({ text: count > 0 ? t('servicePlans.readDone', { count }) : t('servicePlans.readNothing'), isError: count === 0 });
        return;
      }
      if (doc.type !== 'bill' || doc.consumption === null) {
        setNote({ text: t(doc.type === 'payment_plan' ? 'utilities.bill.isPlan' : 'utilities.bill.nothing'), isError: true });
        return;
      }
      onRead(doc);
      const due = doc.bill.dueDate ? t('utilities.bill.due', { date: formatDay(doc.bill.dueDate) }) : null;
      const total =
        doc.bill.totalAmount !== null
          ? t('utilities.bill.total', { amount: formatCurrency(doc.bill.totalAmount, doc.bill.currencyCode ?? currencyCode) })
          : null;
      setNote({ text: [total, due, t('utilities.bill.check')].filter(Boolean).join(' '), isError: false });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const pickFile = () =>
    run(async () => {
      const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true });
      if (result.canceled) return null;
      const { uri, mimeType, name, size } = result.assets[0];
      return encodeDocument({ uri, mimeType: mimeType ?? '', name, size });
    });

  const start = async () => {
    if (!expenseId) return pickFile();
    setBusy(true);
    // A list that cannot be loaded still leaves the file picker.
    const [docs, receipt] = await Promise.all([
      api.listExpenseDocuments(expenseId).catch(() => []),
      useExpenseStore.getState().loadReceiptImage(expenseId),
    ]);
    setBusy(false);
    setHasReceipt(!!receipt);
    setAttached(docs);
    // A browser opens a file dialog only from a tap, so without documents the chips ask for one.
  };

  return (
    <View style={styles.block}>
      <View style={styles.chips}>
        {attached === null ? (
          <FormChip icon="scan-outline" label={t(want === 'bill' ? 'utilities.bill.read' : 'servicePlans.read')} disabled={busy} onPress={() => void start()} />
        ) : (
          <>
            {hasReceipt && (
              <FormChip
                icon="receipt-outline"
                label={t('utilities.bill.savedReceipt')}
                disabled={busy}
                onPress={() => void run(async () => ({ expenseId: expenseId as string, receipt: true }))}
              />
            )}
            {attached.map((d) => (
              <FormChip
                key={d.id}
                icon="document-text-outline"
                label={d.name}
                disabled={busy}
                onPress={() => void run(async () => ({ expenseId: expenseId as string, documentId: d.id }))}
              />
            ))}
            <FormChip icon="attach-outline" label={t('utilities.bill.pickFile')} disabled={busy} onPress={() => void pickFile()} />
          </>
        )}
        {busy && <ActivityIndicator size="small" color={theme.colors.primary} />}
      </View>
      <Text style={[styles.note, note?.isError && styles.error]} accessibilityLiveRegion="polite">
        {note?.text ?? t(want === 'bill' ? 'utilities.bill.hint' : 'servicePlans.readHint')}
      </Text>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  block: { gap: theme.spacing[1.5] },
  chips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'center' as const, gap: theme.spacing[2] },
  note: { ...theme.textStyles.caption, color: theme.colors.textSecondary },
  error: { color: theme.colors.danger },
});
